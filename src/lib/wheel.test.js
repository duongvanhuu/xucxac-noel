import assert from "node:assert/strict";
import { test } from "node:test";
import { flipKeyFor, labelLayout, mod, splitTitle } from "./wheel.js";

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

// cùng hình học như Wheel.jsx: chữ nằm từ bán kính 26 tới 85, bề ngang đo ở bán kính 26
const geo = (n) => [85 - 26, 26 * Math.tan((Math.min(360 / n, 120) / 2) * (Math.PI / 180))];

test("splitTitle chia 2 dòng cân nhất, tên ngắn giữ 1 dòng", () => {
  assert.deepEqual(splitTitle("Chỉ định người mở quà"), ["Chỉ định", "người mở quà"]);
  assert.deepEqual(splitTitle("Truyền quà"), ["Truyền", "quà"]);
  assert.deepEqual(splitTitle("Quà Noel"), ["Quà Noel"]);
});

test("9 ô: tên dài xuống 2 dòng cho chữ to hơn, tên ngắn giữ 1 dòng", () => {
  const long = labelLayout("Chỉ định người mở quà", ...geo(9));
  assert.equal(long.lines.length, 2);
  assert.ok(long.fs > 7, `cỡ chữ ${long.fs}`); // 1 dòng chỉ được ~5.1
  const short = labelLayout("Truyền quà", ...geo(9));
  assert.deepEqual(short.lines, ["Truyền quà"]);
  assert.ok(short.fs > 10);
});

test("6 ô: tên dài vẫn 2 dòng như trước", () => {
  assert.equal(labelLayout("Đổi quà cùng tháng sinh", ...geo(6)).lines.length, 2);
  assert.equal(labelLayout("Chọn quà mình thích", ...geo(6)).lines.length, 2);
});

test("cỡ chữ không bao giờ nhỏ hơn 4.2 hay to hơn 11", () => {
  for (const n of [2, 6, 9, 12]) {
    for (const t of ["A", "Truyền quà", "Một tên thử thách rất rất dài ơi là dài"]) {
      const { fs } = labelLayout(t, ...geo(n));
      assert.ok(fs >= 4.2 && fs <= 11, `${n} ô, "${t}": ${fs}`);
    }
  }
});
