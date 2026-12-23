import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import config from "../config.js";

// Trình duyệt giả: AudioContext ghi lại các nguồn phát, document ghi lại thao tác người dùng, fetch trả về file rỗng
let ctxs;
let fetched;
let failFetch;
let listeners;

class FakeParam {
  constructor() { this.value = 1; this.calls = []; }
  setValueAtTime(v, t) { this.value = v; this.calls.push(["set", v, t]); }
  linearRampToValueAtTime(v, t) { this.calls.push(["ramp", v, t]); }
  exponentialRampToValueAtTime(v, t) { this.calls.push(["exp", v, t]); }
  cancelScheduledValues() {}
}
const node = (extra) => ({ connect(to) { this.to = to; return to; }, ...extra });

class FakeContext {
  constructor() {
    this.state = "suspended";
    this.currentTime = 0;
    this.sampleRate = 100;
    this.destination = node({});
    this.sources = [];
    ctxs.push(this);
  }
  resume() { this.resumed = true; return Promise.resolve(); }
  addEventListener(type, fn) { if (type === "statechange") this.onRun = fn; }
  run() { this.state = "running"; this.onRun?.(); } // trình duyệt cho phép phát tiếng
  createGain() { return node({ gain: new FakeParam() }); }
  createBiquadFilter() { return node({ frequency: {}, Q: {} }); }
  createOscillator() { return node({ frequency: {}, start() {}, stop() {} }); }
  createBuffer(_, len) { return { getChannelData: () => new Float32Array(len) }; }
  decodeAudioData() { return Promise.resolve({ decoded: true }); }
  createBufferSource() {
    const src = node({ loop: false, start(when, offset) { src.started = [when, offset]; }, stop(when) { src.stopped = when; } });
    this.sources.push(src);
    return src;
  }
}

const TRACK = { src: "/nhac.mp3", volume: 0.5, loop: [0.25, 8.25] };
const settle = () => new Promise((r) => setTimeout(r, 0));
const music = () => ctxs.flatMap((c) => c.sources).filter((s) => s.buffer?.decoded);
const playing = () => music().filter((s) => s.started && s.stopped === undefined);
const gesture = (type = "click") => (listeners[type] || []).forEach((fn) => fn());

let n = 0;
let sound;
beforeEach(async () => {
  ctxs = [];
  fetched = [];
  failFetch = false;
  listeners = {};
  globalThis.window = { AudioContext: FakeContext };
  globalThis.document = { addEventListener: (type, fn) => (listeners[type] ||= []).push(fn) };
  globalThis.fetch = async (url) => {
    fetched.push(url);
    if (failFetch) throw new Error("mất mạng");
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  };
  sound = await import(`./sound.js?${n++}`); // mỗi test một bản mới, không dính trạng thái
});

test("nhạc nền lặp liên tục, đúng điểm lặp, phát từ đầu", async () => {
  sound.warmUpAudio();
  sound.playMusic(TRACK);
  await settle();
  assert.equal(playing().length, 1);
  const [src] = playing();
  assert.equal(src.loop, true);
  assert.deepEqual([src.loopStart, src.loopEnd], [0.25, 8.25]);
  assert.equal(src.started[1], 0.25, "bắt đầu ở đầu vòng lặp");
});

test("bấm quay thì nhạc dừng; về màn hình chờ thì phát lại từ đầu, không tải lại file", async () => {
  sound.warmUpAudio();
  sound.playMusic(TRACK);
  await settle();
  ctxs[0].state = "running";
  ctxs[0].currentTime = 5;
  sound.stopMusic();
  assert.equal(playing().length, 0);
  const stopped = music()[0].stopped;
  assert.ok(stopped >= 5 && stopped <= 5.5, `dừng gần như ngay (${stopped})`);
  ctxs[0].currentTime = 20;
  sound.playMusic(TRACK);
  await settle();
  assert.equal(playing().length, 1);
  assert.equal(playing()[0].started[1], 0.25);
  assert.equal(fetched.length, 1);
});

test("bấm quay lúc nhạc còn đang tải thì tải xong cũng không phát", async () => {
  sound.warmUpAudio();
  sound.playMusic(TRACK);
  sound.stopMusic();
  await settle();
  assert.equal(playing().length, 0);
});

test("gọi phát nhiều lần liền (kể cả lúc đang tải) vẫn chỉ có một bản nhạc", async () => {
  sound.warmUpAudio();
  sound.playMusic(TRACK);
  sound.stopMusic();
  sound.playMusic(TRACK);
  sound.playMusic(TRACK);
  await settle();
  sound.playMusic(TRACK);
  await settle();
  assert.equal(playing().length, 1);
});

test("màn mở đầu: chưa tạo AudioContext, chưa tải nhạc cho tới khi warmUpAudio", async () => {
  sound.playMusic(TRACK);
  await settle();
  assert.equal(ctxs.length, 0);
  assert.equal(fetched.length, 0);
  sound.warmUpAudio();
  await settle();
  assert.equal(playing().length, 1);
});

test("đang tắt âm thanh lúc mở trang: bật lại thì có nhạc", async () => {
  sound.setMuted(true);
  sound.warmUpAudio();
  await settle();
  assert.equal(ctxs.length, 0);
  sound.setMuted(false);
  sound.playMusic(TRACK);
  await settle();
  assert.equal(playing().length, 1);
});

test("trình duyệt chặn tự phát: thao tác đầu tiên (bấm hoặc gõ phím) mở khoá âm thanh", async () => {
  sound.warmUpAudio();
  sound.playMusic(TRACK);
  await settle();
  for (const type of ["click", "keydown"]) {
    ctxs[0].resumed = false;
    gesture(type);
    assert.equal(ctxs[0].resumed, true, type);
  }
});

test("thao tác đầu tiên là bấm quay: âm thanh vừa mở khoá thì nhạc nền dừng hẳn, không lọt ra một đoạn", async () => {
  sound.warmUpAudio();
  sound.playMusic(TRACK);
  await settle();
  sound.stopMusic(); // context vẫn "suspended"
  assert.equal(music()[0].stopped, 0);
});

test("có kết quả: chuông kêu xong (khoảng 3 giây) thì nhạc nền mới phát", async () => {
  sound.warmUpAudio();
  ctxs[0].state = "running";
  ctxs[0].currentTime = 10;
  sound.playChime();
  sound.playMusic(TRACK);
  await settle();
  assert.equal(playing().length, 1);
  const [when, offset] = playing()[0].started;
  assert.ok(when > 13 && when < 13.6, `nhạc bắt đầu ở giây ${when}`);
  assert.equal(offset, 0.25);
});

test("quay tiếp lúc chuông chưa hết: nhạc đang chờ bị huỷ, không vang lên giữa lượt quay", async () => {
  sound.warmUpAudio();
  ctxs[0].state = "running";
  ctxs[0].currentTime = 10;
  sound.playChime();
  sound.playMusic(TRACK);
  await settle();
  ctxs[0].currentTime = 11;
  sound.stopMusic();
  const [src] = music();
  assert.ok(src.stopped < src.started[0], "dừng trước giờ phát thì WebAudio không phát nữa");
});

test("chuông đã hết từ lâu thì nhạc phát ngay", async () => {
  sound.warmUpAudio();
  ctxs[0].state = "running";
  sound.playChime();
  ctxs[0].currentTime = 30;
  sound.playMusic(TRACK);
  await settle();
  assert.equal(playing()[0].started[0], 30);
});

test("tải nhạc lỗi: không làm hỏng trang, lần về màn hình chờ sau thử lại", async (t) => {
  t.mock.method(console, "warn", () => {});
  failFetch = true;
  sound.warmUpAudio();
  sound.playMusic(TRACK);
  await settle();
  assert.equal(playing().length, 0);
  failFetch = false;
  sound.stopMusic();
  sound.playMusic(TRACK);
  await settle();
  assert.equal(playing().length, 1);
});

test("nhạc nền trong config: file có thật, điểm lặp dài đúng 32 phách ở nhịp 130", () => {
  assert.ok(existsSync(new URL(`../../public${config.music.src}`, import.meta.url)), config.music.src);
  const [from, to] = config.music.loop;
  assert.ok(Math.abs(to - from - (32 * 60) / 130) < 0.001);
  assert.ok(from >= 0 && to <= 14.811, "nằm trong độ dài file");
  assert.ok(config.music.volume > 0 && config.music.volume <= 1);
});

test("mở trang: openAudio tải sẵn nhạc ngay; trang vừa hiện là phát, không chờ màn mở đầu", async () => {
  sound.openAudio(TRACK);
  await settle();
  assert.equal(fetched.length, 1);
  assert.equal(playing().length, 0, "chưa vào trang thì chưa phát");
  sound.playMusic(TRACK);
  await settle();
  assert.equal(playing().length, 1);
  assert.equal(fetched.length, 1);
});

test("openAudio chỉ xong khi trình duyệt cho phát tiếng: bị chặn thì chờ tới thao tác đầu tiên", async () => {
  let ok = false;
  sound.openAudio(TRACK).then(() => (ok = true));
  await settle();
  assert.equal(ok, false, "đang bị chặn");
  ctxs[0].resumed = false;
  gesture("click");
  assert.equal(ctxs[0].resumed, true);
  ctxs[0].run();
  await settle();
  assert.equal(ok, true);
});

test("openAudio: trình duyệt không có AudioContext thì xong luôn, không giữ người dùng ở màn Bắt đầu", async () => {
  globalThis.window = {};
  await sound.openAudio(TRACK);
});
