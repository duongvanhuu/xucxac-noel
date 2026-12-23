// Âm thanh bằng WebAudio: tiếng quay và chuông kết quả tổng hợp bằng code, nhạc nền là file mp3 (config.music).
let muted = false;
let actx = null;
let warm = false; // đã được phép tạo AudioContext, tải và phát nhạc (warmUpAudio / openAudio đã chạy)

export function setMuted(value) {
  muted = value;
}

function audio() {
  if (muted) return null;
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
  }
  if (actx.state === "suspended") actx.resume();
  return actx;
}

// Tạo AudioContext sẵn lúc trang đang rảnh: lần tạo đầu tiên chặn trang ~250 ms,
// nếu để tới lúc bấm QUAY thì vòng quay bị khựng. Context tạo sẵn ở trạng thái "suspended",
// audio() sẽ resume() nó trong lần bấm QUAY (có thao tác người dùng nên trình duyệt cho phép).
// Từ lúc này nhạc nền cũng được phép tải và phát (trước đó thì chờ, để màn mở đầu không bị khựng).
export function warmUpAudio() {
  if (!warm) {
    warm = true;
    // trình duyệt chặn tự phát nhạc: thao tác đầu tiên trên trang mở khoá âm thanh, nhạc đang chờ sẵn sẽ vang lên
    for (const type of ["click", "keydown"]) document.addEventListener(type, unlock);
  }
  if (!actx && !muted) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) actx = new AC();
  }
  startMusic();
}

function unlock() {
  if (actx && actx.state !== "running") actx.resume();
}

// Gọi ngay lúc mở trang, trước khi dựng trang chính (xem main.jsx): tạo AudioContext và tải sẵn nhạc nền để vào trang
// là có nhạc ngay. Promise xong khi trình duyệt cho phát tiếng: ngay lập tức nếu trang được phép tự phát, không thì
// sau lần bấm đầu tiên.
export function openAudio(track) {
  warmUpAudio();
  const ctx = actx;
  if (!ctx) return Promise.resolve();
  loadMusic(ctx, track.src).catch(() => (loading = null)); // lỗi thì startMusic tải lại và báo
  return new Promise((resolve) => {
    const check = () => ctx.state === "running" && resolve();
    ctx.addEventListener("statechange", check);
    check();
  });
}

// tiếng "tách" khi kim gạt qua vách ngăn
export function playTick() {
  const ctx = audio();
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * 0.03);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 2400;
  bp.Q.value = 1.6;
  const g = ctx.createGain();
  g.gain.value = 0.55;
  src.connect(bp).connect(g).connect(ctx.destination);
  src.start();
}

// tiếng chuông xe tuần lộc
function jingle(ctx, when, vol) {
  [3150, 4270, 5480, 6900].forEach((f) => {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f * (0.97 + Math.random() * 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol * 0.22, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    o.connect(g).connect(ctx.destination);
    o.start(when);
    o.stop(when + 0.18);
  });
}

export function playSleighBells() {
  const ctx = audio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  for (let j = 0; j < 8; j++) jingle(ctx, t0 + j * 0.14, 0.55 - j * 0.05);
}

function bell(ctx, freq, when, dur) {
  [[1, 0.2, "triangle"], [2, 0.07, "sine"], [3.01, 0.03, "sine"]].forEach(([mult, peak, type]) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq * mult;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g).connect(ctx.destination);
    o.start(when);
    o.stop(when + dur + 0.05);
  });
}

let chimeEnd = 0; // lúc đoạn chuông gần nhất kêu xong (giờ của AudioContext) — nhạc nền chờ tới đây mới phát

// "Jingle Bells" (1857, public domain): E E E | E E E | E G C D | E
export function playChime() {
  const ctx = audio();
  if (!ctx) return;
  const E = 659.25, G = 783.99, C = 523.25, D = 587.33;
  const beat = 0.19;
  const tune = [[E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4]];
  let t = ctx.currentTime + 0.05;
  tune.forEach(([f, len]) => {
    bell(ctx, f, t, Math.max(0.5, len * beat * 1.6));
    jingle(ctx, t, 0.35);
    t += len * beat;
  });
  chimeEnd = t;
}

/*
 * Nhạc nền: lặp liên tục, mỗi lần phát lại đều từ đầu. Chuông kết quả đang kêu thì chờ chuông xong mới phát.
 * Dùng WebAudio thay cho thẻ <audio loop>: file mp3 có khoảng lặng ở hai đầu, <audio> lặp sẽ khựng mỗi vòng;
 * ở đây lặp đúng giữa 2 điểm track.loop nên liền mạch.
 * track = { src, volume, loop: [từ giây, tới giây] } (config.music); không có loop thì lặp cả file.
 */
let wanted = null; // bài app đang muốn phát; null = không phát
let playing = null; // { src, gain } đang phát
let loading = null; // { src, promise } — file đã / đang tải và giải mã, dùng lại cho các lần sau

export function playMusic(track) {
  wanted = track;
  if (warm) startMusic();
}

export function stopMusic() {
  wanted = null;
  if (!playing) return;
  const { src, gain } = playing;
  playing = null;
  const t = actx.currentTime;
  if (actx.state !== "running") {
    src.stop(0); // chưa phát ra tiếng nào: bỏ luôn, để lúc âm thanh mở khoá không lọt ra một đoạn
    return;
  }
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.linearRampToValueAtTime(0, t + 0.25);
  src.stop(t + 0.3); // nhạc còn đang chờ chuông mà dừng trước giờ phát thì không phát nữa
}

function loadMusic(ctx, src) {
  if (loading?.src !== src) {
    const promise = fetch(src)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => ctx.decodeAudioData(data));
    loading = { src, promise };
  }
  return loading.promise;
}

async function startMusic() {
  const track = wanted;
  if (!track || playing) return;
  const ctx = audio();
  if (!ctx) return;
  let buffer;
  try {
    buffer = await loadMusic(ctx, track.src);
  } catch (e) {
    loading = null; // lần sau thử tải lại
    console.warn("Không tải được nhạc nền:", track.src, e);
    return;
  }
  // trong lúc tải: đã bấm quay / tắt âm thanh, hoặc một lần gọi khác đã phát rồi
  if (wanted !== track || playing || muted) return;
  const src = ctx.createBufferSource();
  const [from, to] = track.loop || [0, 0]; // 0, 0 = lặp cả file
  src.buffer = buffer;
  src.loop = true;
  src.loopStart = from;
  src.loopEnd = to;
  const gain = ctx.createGain();
  gain.gain.value = track.volume ?? 1;
  src.connect(gain).connect(ctx.destination);
  src.start(Math.max(ctx.currentTime, chimeEnd), from);
  playing = { src, gain };
}
