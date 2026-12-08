// Âm thanh tổng hợp bằng WebAudio — không cần file nhạc.
let muted = false;
let actx = null;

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
export function warmUpAudio() {
  if (actx || muted) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) actx = new AC();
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
}
