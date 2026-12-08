import assert from "node:assert/strict";
import { test } from "node:test";
import { BRIGHT_STRIDE, STAR_TINTS, orionStars, renderNightSky, sameView, skyDpr, skyLayout } from "./galaxy.js";

// alpha trung bình trong một ô (toạ độ CSS px) của lớp trời
function meanAlpha(sky, dpr, x0, y0, x1, y1) {
  let sum = 0;
  let n = 0;
  for (let y = Math.round(y0 * dpr); y < Math.round(y1 * dpr); y++) {
    for (let x = Math.round(x0 * dpr); x < Math.round(x1 * dpr); x++) {
      sum += sky.data[(y * sky.width + x) * 4 + 3];
      n++;
    }
  }
  return sum / n;
}

test("cùng kích thước thì vẽ ra y hệt nhau (tất định theo hạt giống)", () => {
  const a = renderNightSky(240, 150);
  const b = renderNightSky(240, 150);
  assert.deepEqual(a.sky.data, b.sky.data);
  assert.deepEqual(a.land.data, b.land.data);
});

test("kích thước ảnh theo pixel thiết bị; lớp núi nằm sát đáy", () => {
  const r = renderNightSky(200, 120, { dpr: 2 });
  assert.equal(r.sky.width, 400);
  assert.equal(r.sky.height, 240);
  assert.equal(r.sky.data.length, 400 * 240 * 4);
  assert.equal(r.land.width, 400);
  assert.ok(r.land.y0 > 0);
  assert.equal(r.land.y0 + r.land.height, 240);
  assert.equal(r.land.data.length, r.land.width * r.land.height * 4);
  assert.equal(r.ridge.length, 200);
});

test("sao sáng không bao giờ nằm dưới đỉnh núi", () => {
  const W = 800;
  const H = 450;
  const r = renderNightSky(W, H);
  assert.ok(r.bright.length >= BRIGHT_STRIDE * 20);
  for (let i = 0; i < r.bright.length; i += BRIGHT_STRIDE) {
    const x = r.bright[i];
    const y = r.bright[i + 1];
    assert.ok(x >= 0 && x < W, `x=${x}`);
    assert.ok(y < r.ridge[Math.floor(x)], `sao (${x}, ${y}) dưới núi ${r.ridge[Math.floor(x)]}`);
  }
});

test("Ngân Hà sáng ở quanh lõi, tối ở góc trời trên bên trái", () => {
  const W = 800;
  const H = 450;
  const r = renderNightSky(W, H);
  const { core } = skyLayout(W, H);
  const top = Math.min(core.y, r.ridge[Math.round(core.x)] - 4);
  const nearCore = meanAlpha(r.sky, 1, core.x - 40, top - 45, core.x + 40, top);
  const corner = meanAlpha(r.sky, 1, 0, 0, 80, 45);
  assert.ok(nearCore > corner * 3, `lõi ${nearCore.toFixed(1)} / góc ${corner.toFixed(1)}`);
});

test("khoảng 200 sao sáng lấp lánh ở màn hình 1600×900", () => {
  const n = renderNightSky(1600, 900).bright.length / BRIGHT_STRIDE;
  assert.ok(n >= 160 && n <= 260, `${n} sao sáng`);
});

test("chế độ nhẹ vẽ ít sao hơn", () => {
  const full = renderNightSky(400, 240);
  const lite = renderNightSky(400, 240, { lite: true });
  assert.ok(lite.stats.stars < full.stats.stars * 0.7, `${lite.stats.stars} / ${full.stats.stars}`);
});

test("chòm Orion có Betelgeuse màu cam đúng chỗ chiếu ra", () => {
  const W = 1600;
  const H = 900;
  const r = renderNightSky(W, H);
  const betel = orionStars(W, H).find((s) => s.name === "Betelgeuse");
  assert.ok(betel, "thiếu Betelgeuse");
  assert.equal(STAR_TINTS[betel.tint], "255,178,112", "Betelgeuse phải màu cam");
  let found = false;
  for (let i = 0; i < r.bright.length; i += BRIGHT_STRIDE) {
    const d = Math.hypot(r.bright[i] - betel.x, r.bright[i + 1] - betel.y);
    if (d < 2 && r.bright[i + 4] === betel.tint) found = true;
  }
  assert.ok(found, "không thấy Betelgeuse cam trong danh sách sao sáng");
});

// khung "Kết quả đã quay" khi đã đầy lượt quay, màn hình rộng (> 1100px): theo styles.css (.results, .results-list)
function resultsPanelMax(W, H) {
  const clamp = (a, v, b) => Math.max(a, Math.min(v, b));
  const right = W - clamp(16, 0.03 * W, 56);
  const top = clamp(210, 0.25 * H, 280);
  const list = clamp(200, H - 0.25 * H - clamp(54, 0.1 * H, 110) - 260, 420);
  return { x0: right - clamp(240, 0.19 * W, 320), x1: right, y0: top, y1: top + list + 90 };
}

test("lõi Ngân Hà không nằm sau khung kết quả kể cả khi khung đã đầy", () => {
  for (const [W, H] of [[1280, 800], [1440, 900], [1600, 900], [1920, 1080]]) {
    const { core, sigma } = skyLayout(W, H);
    const p = resultsPanelMax(W, H);
    const m = sigma * 0.6;
    const hidden = core.x > p.x0 - m && core.x < p.x1 + m && core.y > p.y0 - m && core.y < p.y1 + m;
    assert.ok(!hidden, `${W}×${H}: lõi (${core.x.toFixed(0)}, ${core.y.toFixed(0)}) sau khung [${p.x0.toFixed(0)}–${p.x1.toFixed(0)}, ${p.y0.toFixed(0)}–${p.y1.toFixed(0)}]`);
  }
});

test("không có sao sáng nào nằm trên đĩa trăng", () => {
  for (const [W, H] of [[1536, 864], [1600, 900], [1728, 1117], [1920, 1080]]) {
    const { moon } = skyLayout(W, H);
    assert.ok(moon, `${W}×${H}: thiếu vị trí trăng`);
    const r = renderNightSky(W, H);
    for (let i = 0; i < r.bright.length; i += BRIGHT_STRIDE) {
      const d = Math.hypot(r.bright[i] - moon.x, r.bright[i + 1] - moon.y);
      assert.ok(d > moon.r * 1.1, `${W}×${H}: sao sáng cách tâm trăng ${d.toFixed(1)}px (bán kính ${moon.r})`);
    }
  }
});

test("màn hình ≤ 860px không có trăng nên không cần chừa chỗ", () => {
  assert.equal(skyLayout(800, 600).moon, null);
});

test("kéo cửa sổ sang màn hình khác (cùng cỡ, khác độ nét) thì phải vẽ lại", () => {
  assert.equal(sameView({ W: 1600, H: 900, dpr: 2 }, { W: 1600, H: 900, dpr: 2 }), true);
  assert.equal(sameView({ W: 1600, H: 900, dpr: 2 }, { W: 1600, H: 900, dpr: 1 }), false);
  assert.equal(sameView({ W: 1600, H: 900, dpr: 1 }, { W: 1920, H: 1080, dpr: 1 }), false);
  assert.equal(sameView(null, { W: 1600, H: 900, dpr: 1 }), false);
});

test("kích thước tí hon hoặc kéo dài bất thường vẫn vẽ được, không lỗi", () => {
  for (const [W, H, dpr] of [[1, 1, 1], [2, 1, 1], [3, 2, 2], [10, 10, 1], [50, 1000, 2], [2000, 40, 1], [320, 200, 0.5]]) {
    const r = renderNightSky(W, H, { dpr });
    assert.equal(r.sky.data.length, r.sky.width * r.sky.height * 4, `${W}×${H}@${dpr}`);
    assert.ok(r.land.height >= 1, `${W}×${H}@${dpr}: lớp núi rỗng`);
  }
});

test("độ nét ảnh trời: tối đa 2x, chế độ nhẹ 1x, màn hình rất lớn không vượt quá số điểm ảnh của 4K", () => {
  assert.equal(skyDpr(1600, 900, 2, false), 2);
  assert.equal(skyDpr(1600, 900, 3, false), 2);
  assert.equal(skyDpr(1600, 900, 1.25, false), 1.25);
  assert.equal(skyDpr(1600, 900, 2, true), 1);
  assert.equal(skyDpr(3840, 2160, 1, false), 1);
  assert.ok(Math.abs(skyDpr(2560, 1440, 2, false) - 1.5) < 1e-9, "5K: giảm còn 1.5x");
  assert.ok(skyDpr(7680, 4320, 1, false) >= 0.5, "8K: không giảm dưới 0.5x");
});

test("TV 4K không vẽ quá nhiều sao lấp lánh", () => {
  const n = renderNightSky(3840, 2160).bright.length / BRIGHT_STRIDE;
  assert.ok(n <= 340, `${n} sao sáng`);
});
