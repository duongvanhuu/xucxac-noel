import assert from "node:assert/strict";
import { test } from "node:test";
import { flipKeyFor, mod } from "./wheel.js";

test("mod luôn trả về số không âm", () => {
  assert.equal(mod(-30, 360), 330);
  assert.equal(mod(725, 360), 5);
});

test("6 ô, đứng yên ở góc 0: ô 3, 4, 5 (120°, 180°, 240°) nằm nửa trái nên lật chữ", () => {
  assert.equal(flipKeyFor(6, 0), "001110");
});

test("ô đang ở chỗ kim chỉ (bên phải) không bao giờ bị lật", () => {
  for (const n of [2, 5, 6, 9, 12]) {
    for (let w = 0; w < n; w++) {
      // vòng quay dừng sao cho ô w nằm đúng kim chỉ (góc 0), lệch ngẫu nhiên trong ô
      const rot = -w * (360 / n) + (Math.random() - 0.5) * (360 / n) * 0.7;
      assert.equal(flipKeyFor(n, rot)[w], "0");
    }
  }
});

test("ô thẳng đứng (đúng 90° / 270°) giữ nguyên, không lật qua lật lại", () => {
  assert.equal(flipKeyFor(4, 0), "0010");
});
