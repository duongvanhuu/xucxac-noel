import { test } from "node:test";
import assert from "node:assert/strict";
import { isSlow, lighter, looksWeak, validQuality } from "./quality.js";

const frames = (ms, n = 60) => Array.from({ length: n }, () => ms);

test("isSlow: máy chạy đều 60 hình/giây (16,7 ms) không bị coi là chậm", () => {
  assert.equal(isSlow(frames(16.7)), false);
});

test("isSlow: màn hình 120 Hz (8,3 ms) không bị coi là chậm", () => {
  assert.equal(isSlow(frames(8.3)), false);
});

test("isSlow: quá nửa số khung hình trễ (~30 hình/giây) thì là chậm", () => {
  assert.equal(isSlow([...frames(33.4, 40), ...frames(16.7, 20)]), true);
});

test("isSlow: vài khung hình trễ lẻ tẻ không đủ để coi là chậm", () => {
  assert.equal(isSlow([...frames(16.7, 50), ...frames(50, 10)]), false);
});

test("isSlow: bỏ qua khoảng nghỉ rất dài (máy ngủ) và cần đủ mẫu", () => {
  assert.equal(isSlow([...frames(16.7, 40), ...frames(1500, 40)]), false);
  assert.equal(isSlow(frames(40, 3)), false); // quá ít mẫu để kết luận
});

test("isSlow: máy rất yếu (~2 hình/giây, khung hình 500 ms) vẫn bị coi là chậm", () => {
  assert.equal(isSlow(frames(500, 6)), true);
});

test("looksWeak: ít nhân CPU / ít RAM / tiết kiệm dữ liệu", () => {
  assert.equal(looksWeak({ hardwareConcurrency: 8, deviceMemory: 8 }), false);
  assert.equal(looksWeak({}), false);
  assert.equal(looksWeak({ hardwareConcurrency: 2 }), true);
  assert.equal(looksWeak({ hardwareConcurrency: 8, deviceMemory: 2 }), true);
  assert.equal(looksWeak({ connection: { saveData: true } }), true);
});

test("validQuality chỉ nhận auto / high / low / min", () => {
  assert.equal(validQuality("low"), "low");
  assert.equal(validQuality("min"), "min");
  assert.equal(validQuality("auto"), "auto");
  assert.equal(validQuality("ultra"), undefined);
  assert.equal(validQuality(null), undefined);
});

test("lighter: tự động hạ dần Đẹp nhất → Nhẹ → Siêu nhẹ, không hạ quá Siêu nhẹ", () => {
  assert.equal(lighter("high"), "low");
  assert.equal(lighter("low"), "min");
  assert.equal(lighter("min"), "min");
});
