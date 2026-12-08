import { test } from "node:test";
import assert from "node:assert/strict";
import { isSlow, looksWeak, validQuality } from "./quality.js";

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

test("isSlow: bỏ qua khoảng nghỉ dài (tab bị ẩn) và cần đủ mẫu", () => {
  assert.equal(isSlow([...frames(16.7, 40), ...frames(1000, 40)]), false);
  assert.equal(isSlow(frames(40, 10)), false); // quá ít mẫu để kết luận
});

test("looksWeak: ít nhân CPU / ít RAM / tiết kiệm dữ liệu", () => {
  assert.equal(looksWeak({ hardwareConcurrency: 8, deviceMemory: 8 }), false);
  assert.equal(looksWeak({}), false);
  assert.equal(looksWeak({ hardwareConcurrency: 2 }), true);
  assert.equal(looksWeak({ hardwareConcurrency: 8, deviceMemory: 2 }), true);
  assert.equal(looksWeak({ connection: { saveData: true } }), true);
});

test("validQuality chỉ nhận auto / high / low", () => {
  assert.equal(validQuality("low"), "low");
  assert.equal(validQuality("auto"), "auto");
  assert.equal(validQuality("ultra"), undefined);
  assert.equal(validQuality(null), undefined);
});
