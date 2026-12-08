/*
 * Trời đêm "như ảnh chụp" cho giao diện Đêm tuyết: Ngân Hà, sao, chòm Orion, núi tuyết xa.
 * Module thuần (không dùng DOM): chạy trong Web Worker (galaxy.worker.js) và trong `node --test`.
 *
 * Kết quả là điểm ảnh RGBA ở độ phân giải thiết bị, vẽ một lần (và lại khi đổi cỡ màn hình):
 *   sky  — quầng Ngân Hà + bụi tối + tinh vân + sao li ti (nền trong suốt, nằm trên gradient CSS của body)
 *   land — dãy núi tuyết (đục), canvas riêng nằm trên sao băng / xe tuần lộc
 *   bright — sao sáng (vẽ ở canvas lấp lánh); không có sao nào dưới đỉnh núi
 *
 * Màu được cộng bằng số thực rồi mới đổi ra RGBA kèm nhiễu dither: không chồng gradient canvas mờ
 * (trình duyệt dither theo lưới cố định, lộ vân ô vuông trên nền trời tối).
 */
import { clamp01, smooth } from "./math.js";
import { seeded } from "./pine.js";

const TAU = Math.PI * 2;
export const BRIGHT_STRIDE = 6; // x, y, cỡ (CSS px), độ sáng, màu (chỉ số STAR_TINTS), pha lấp lánh

// màu sao: trắng, trắng xanh, xanh, vàng nhạt, vàng cam, cam
export const STAR_TINTS = ["255,255,255", "214,226,255", "184,204,255", "255,240,214", "255,214,160", "255,178,112"];
export const TINT_RGB = STAR_TINTS.map((s) => s.split(",").map(Number));
const TINT_WEIGHTS = [0.35, 0.25, 0.08, 0.18, 0.1, 0.04];
const ORANGE = 5;


/* ---------- nhiễu (value noise băm số nguyên, tất định) ---------- */
function hash(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function vnoise(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, seed);
  const b = hash(ix + 1, iy, seed);
  const c = hash(ix, iy + 1, seed);
  const d = hash(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

// mỗi tầng xoay ~37° và nhân đôi tần số: không lộ lưới ô vuông của value noise
function fbm(x, y, oct, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * vnoise(x, y, seed + i * 131);
    norm += amp;
    const nx = x * 1.6 - y * 1.2;
    y = x * 1.2 + y * 1.6;
    x = nx;
    amp *= 0.5;
  }
  return sum / norm;
}

// nhiễu "gờ": đường mảnh sáng ở chỗ nhiễu đi qua 0.5 — dùng cho sợi bụi và vệt đá trên núi
function ridged(x, y, oct, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(2 * vnoise(x, y, seed + i * 173) - 1);
    n *= n;
    sum += amp * n;
    norm += amp;
    const nx = x * 1.6 - y * 1.2;
    y = x * 1.2 + y * 1.6;
    x = nx;
    amp *= 0.5;
  }
  return sum / norm;
}

/* ---------- bố cục theo khung nhìn ---------- */
/*
 * Màn hình rộng (> 1100px): khung "Kết quả đã quay" chiếm khoảng trời bên phải và dài dần theo số lượt quay,
 * nên lõi Ngân Hà nằm ở khe trời giữa cây thông bên trái và vòng quay, dải vươn lên giữa trăng và tiêu đề.
 * Màn hình hẹp: khung kết quả nằm dưới vòng quay, lõi ở khoảng trời trống bên phải.
 * Orion ở khoảng trống giữa tiêu đề và thẻ BOGOS. Trăng: xem .moon--crescent trong styles.css (ẩn khi ≤ 860px).
 */
export function skyLayout(W, H) {
  const wide = W > 1100;
  const diag = Math.hypot(W, H);
  const moonD = W > 860 ? Math.min(124, Math.max(74, 0.066 * W)) : 0;
  return {
    core: wide ? { x: 0.265 * W, y: 0.6 * H } : { x: 0.85 * W, y: 0.58 * H },
    top: wide ? { x: 0.36 * W, y: -0.12 * H } : { x: 0.4 * W, y: -0.12 * H },
    bow: wide ? -0.06 : 0.07, // dải hơi vồng (âm: vồng sang trái, tránh vòng quay)
    sigma: 0.052 * diag,
    orion: { x: 0.735 * W, y: 0.135 * H, h: 0.17 * H, rot: -0.38 },
    moon: moonD ? { x: 0.22 * W + moonD / 2, y: 0.15 * H + moonD / 2, r: moonD / 2 } : null,
    horizon: 0.74 * H,
    diag,
  };
}

/* ---------- chòm Orion (xích kinh giờ, xích vĩ độ, cấp sao, màu) ---------- */
const ORION = [
  ["Betelgeuse", 5.919, 7.407, 0.45, ORANGE],
  ["Rigel", 5.242, -8.202, 0.13, 1],
  ["Bellatrix", 5.419, 6.35, 1.64, 1],
  ["Saiph", 5.796, -9.67, 2.06, 1],
  ["Alnitak", 5.679, -1.943, 1.77, 1],
  ["Alnilam", 5.604, -1.202, 1.69, 1],
  ["Mintaka", 5.533, -0.299, 2.23, 1],
  ["Meissa", 5.586, 9.934, 3.33, 1],
  ["Hatysa", 5.591, -5.91, 2.77, 1],
];
const M42 = [5.588, -5.39];

function orionProject(W, H) {
  const { orion: o } = skyLayout(W, H);
  const k = o.h / 20; // px mỗi độ (chòm cao ~20°)
  const c = Math.cos(o.rot);
  const s = Math.sin(o.rot);
  return (ra, dec) => {
    const x = -(ra - 5.6) * 15 * Math.cos((dec * Math.PI) / 180) * k; // phía đông ở bên trái
    const y = -dec * k;
    return { x: o.x + x * c - y * s, y: o.y + x * s + y * c, k };
  };
}

export function orionStars(W, H) {
  const P = orionProject(W, H);
  return ORION.map(([name, ra, dec, mag, tint]) => {
    const p = P(ra, dec);
    return {
      name,
      x: p.x,
      y: p.y,
      size: Math.max(9, 13 + (2.5 - mag) * 7) * Math.max(0.75, Math.min(1.2, H / 900)),
      alpha: Math.min(1, Math.max(0.6, 0.65 + (2.5 - mag) * 0.2)),
      tint,
    };
  });
}

/* ---------- dải Ngân Hà ---------- */
function makeBand(L, seed) {
  const ax = L.top.x - L.core.x;
  const ay = L.top.y - L.core.y;
  const len = Math.hypot(ax, ay);
  const ux = ax / len;
  const uy = ay / len;
  const nx = -uy;
  const ny = ux;
  const bow = L.bow * len; // dải hơi vồng như ảnh chụp toàn cảnh
  const { sigma, diag } = L;
  const la = 0.09 * diag;
  const lc = 0.045 * diag;
  const out = { e: 0, t: 1, warm: 0, across: 0 };

  // toạ độ (s, d) → điểm trên màn hình: s dọc dải (0 = lõi, 1 = đầu trên), d lệch vuông góc (px)
  const at = (s, d) => ({
    x: L.core.x + ux * s * len + nx * (d + bow * 4 * s * (1 - s)),
    y: L.core.y + uy * s * len + ny * (d + bow * 4 * s * (1 - s)),
  });

  const band = (x, y) => {
    const rx = x - L.core.x;
    const ry = y - L.core.y;
    const s = (rx * ux + ry * uy) / len;
    const d = rx * nx + ry * ny - bow * 4 * s * (1 - s);
    const sc = s < 0 ? 0 : s > 1 ? 1 : s;
    const sg = sigma * (1.15 - 0.4 * sc);
    const q = d / sg;
    const q2 = q * q;
    const halo = Math.exp(-q2 / 6.76);
    const bq = s / 0.13;
    const bulge = Math.exp(-(bq * bq + q2 / 1.5625));
    if (halo < 0.004 && bulge < 0.004) {
      out.e = 0;
      out.t = 1;
      out.warm = 0;
      out.across = 0;
      return out;
    }
    const across = Math.exp(-q2);
    const u = s * len;
    const along = s <= 0 ? 1 : 0.42 + 0.58 * Math.exp(-1.6 * s);
    // mây sao: đám lớn lổn nhổn dọc dải + hạt mịn
    const c = smooth(0.32, 0.78, fbm(u / la, d / lc, 5, seed));
    const n2 = fbm(u / 38, d / 26, 3, seed + 7);
    const clouds = (0.3 + 1.05 * c * c) * (0.72 + 0.56 * n2);
    // bụi tối: sợi mảnh chạy dọc dải, mảng loang, và khe tối lớn ở giữa (đậm dần về phía lõi)
    const warp = (fbm(u / (0.07 * diag), d / (0.05 * diag), 2, seed + 51) - 0.5) * 0.08 * diag; // sợi bụi uốn lượn, phân nhánh
    const dustF =
      smooth(0.5, 0.88, ridged((u + warp) / (0.06 * diag), (d + warp * 0.6) / (0.022 * diag), 5, seed + 19)) * Math.exp(-q2 / 1.3);
    const dustP = smooth(0.56, 0.78, fbm(u / 70, d / 50, 4, seed + 29)) * across;
    const riftOff = sg * (0.12 + 0.5 * (vnoise(s * 3.5, 0.5, seed + 37) - 0.5));
    const riftW = sg * (0.16 + 0.22 * fbm(s * 5, 1.5, 3, seed + 41));
    const rq = (d - riftOff) / riftW;
    const rift =
      Math.exp(-rq * rq) * (0.55 + 0.6 * fbm(u / 46, d / 18, 3, seed + 43)) * (0.5 + 0.7 * Math.exp(-2 * sc)) * smooth(-0.25, 0.02, s);
    out.t = Math.exp(-(1.5 * rift + 1.15 * dustF + 0.85 * dustP));
    out.e = across * clouds * along + halo * 0.3 * along + bulge * 1.9 * (0.8 + 0.4 * n2);
    out.warm = clamp01(bulge * 1.6 + across * Math.exp(-3 * sc) * 0.5);
    out.across = across;
    return out;
  };
  return { band, at, sigma, len };
}

/* ---------- núi ---------- */
// base: chân dãy núi; amp: chiều cao ngọn cao nhất (tỉ lệ chiều cao màn hình); freq: số ngọn trên bề ngang
const LAYERS = [
  { base: 0.735, amp: 0.17, freq: 3.2, seed: 101, haze: [38, 56, 94], hazeMix: 0.3, snowK: 1 },
  { base: 0.8, amp: 0.085, freq: 5.5, seed: 211, haze: [28, 43, 78], hazeMix: 0.14, snowK: 0.85 },
  { base: 0.85, amp: 0.035, freq: 9, seed: 307, haze: [20, 31, 58], hazeMix: 0.06, snowK: 0.35, trees: true },
];
const SNOW_LIT = [164, 180, 216];
const SNOW_SHADE = [54, 68, 106];
const ROCK_LIT = [50, 60, 88];
const ROCK_SHADE = [15, 21, 39];
const PINE = [9, 15, 29];

// ngọn núi cao hơn ở hai mép màn hình, thấp hơn ở giữa: khoảng trời quanh lõi Ngân Hà và Orion phải thoáng
const envelope = (u) => 0.62 + 0.38 * Math.max(smooth(0.18, 0, u), smooth(0.9, 1, u));

/*
 * Một dãy núi: các ngọn hình tam giác lệch (sườn trái / phải dốc khác nhau), đường viền lởm chởm.
 * Mỗi cột thuộc về ngọn cao nhất tại cột đó; đường sống núi chạy xiên từ đỉnh xuống chia mặt sáng / khuất.
 */
function buildRange(Ly, W, H) {
  const rnd = seeded(Ly.seed);
  const peaks = [];
  const step = W / Ly.freq;
  for (let x = -0.15 * W + rnd() * step * 0.5; x < 1.15 * W; x += step * (0.35 + rnd() * 0.6)) {
    const h = Ly.amp * H * envelope(x / W) * (0.32 + 0.68 * rnd());
    peaks.push({ x, h, wl: h * (1.5 + rnd() * 1.6), wr: h * (1.5 + rnd() * 1.6), skew: (rnd() - 0.5) * 0.8 });
  }
  const hills = (x) => Ly.amp * H * (0.08 + 0.2 * fbm((x / W) * Ly.freq * 1.7, 2.5, 3, Ly.seed + 1)); // đồi thấp nối các ngọn
  const baseY = Ly.base * H;
  let owner = peaks[0];
  // đỉnh dãy núi (CSS px) tại cột x; ghi lại ngọn núi sở hữu cột vào `owner`
  const top = (x) => {
    let best = -1e9;
    for (const p of peaks) {
      const v = p.h - (x < p.x ? ((p.x - x) * p.h) / p.wl : ((x - p.x) * p.h) / p.wr);
      if (v > best) {
        best = v;
        owner = p;
      }
    }
    const v = Math.max(hills(x), best);
    const jag = Math.min(v, Ly.amp * H * 0.5) * 0.22 + 0.8; // đá lởm chởm trên sống núi
    return baseY - v - (fbm(x / 22, 0.3, 3, Ly.seed + 3) - 0.5) * 2 * jag - (vnoise(x / 3.5, 1.7, Ly.seed + 9) - 0.5) * jag * 0.25;
  };
  // các ngọn có thân núi phủ tới cột x (trong tầm nhìn), cao trước thấp sau: ngọn cao hơn "đứng trước"
  const byHeight = [...peaks].sort((a, b) => b.h - a.h);
  const candidates = (x) =>
    byHeight.filter((p) => p.h - (x < p.x ? ((p.x - x) * p.h) / p.wl : ((x - p.x) * p.h) / p.wr) > -0.6 * Ly.amp * H);
  return { top, baseY, owner: () => owner, candidates };
}

// hàng thông trên đỉnh đồi gần: tam giác nhọn cao thấp xen kẽ, có khoảng trống; trả về chiều cao theo cột
function pineHeights(W, H, cols, scale, seed) {
  const out = new Float32Array(cols);
  const rnd = seeded(seed);
  const k = H / 900;
  for (let x = rnd() * 6; x < W + 12; x += (3.5 + rnd() * 7) * Math.max(0.7, k)) {
    if (rnd() < 0.22) {
      x += rnd() * 30 * k; // khoảng trống trong rừng
      continue;
    }
    const h = (6 + rnd() * 13) * k;
    const w = h * (0.3 + rnd() * 0.12);
    const c0 = Math.max(0, Math.floor((x - w) * scale));
    const c1 = Math.min(cols - 1, Math.ceil((x + w) * scale));
    for (let c = c0; c <= c1; c++) {
      const dx = Math.abs((c + 0.5) / scale - x) / w;
      if (dx >= 1) continue;
      // ba tầng cành: mép hơi răng cưa thay vì tam giác trơn
      const v = h * (1 - dx) * (0.9 + 0.1 * Math.cos((1 - dx) * 18));
      if (v > out[c]) out[c] = v;
    }
  }
  return out;
}

/* ---------- ghi điểm ảnh ---------- */
// cộng ánh sáng (đã nhân alpha, 0..1) vào một điểm ảnh RGBA
function addLight(data, k, r, g, b) {
  const a = data[k + 3] / 255;
  const R = (data[k] / 255) * a + r;
  const G = (data[k + 1] / 255) * a + g;
  const B = (data[k + 2] / 255) * a + b;
  const A = Math.min(1, Math.max(R, G, B));
  if (A <= 0) return;
  data[k] = (R / A) * 255;
  data[k + 1] = (G / A) * 255;
  data[k + 2] = (B / A) * 255;
  data[k + 3] = A * 255;
}

function pickTint(rnd, warmBias = 0) {
  let r = rnd();
  if (warmBias > 0 && rnd() < warmBias) return 3 + Math.floor(rnd() * 2);
  for (let i = 0; i < TINT_WEIGHTS.length; i++) {
    if (r < TINT_WEIGHTS[i]) return i;
    r -= TINT_WEIGHTS[i];
  }
  return 0;
}

function gauss(rnd) {
  return Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(TAU * rnd());
}

// độ nét ảnh trời: tối đa 2x (chế độ nhẹ 1x); màn hình rất lớn (5K, 8K…) giảm bớt để không vượt số điểm ảnh
// của 4K — vừa bộ nhớ (mỗi điểm ảnh 4 byte, mỗi lớp) vừa thời gian tính
const MAX_SKY_PIXELS = 3840 * 2160;
export function skyDpr(W, H, deviceDpr = 1, lite = false) {
  if (lite) return 1;
  const d = Math.min(deviceDpr || 1, 2);
  return W * H * d * d > MAX_SKY_PIXELS ? Math.max(0.5, Math.sqrt(MAX_SKY_PIXELS / (W * H))) : d;
}

// hai lần đo khung nhìn cho cùng một ảnh trời? (cùng cỡ nhưng khác độ nét — kéo sang màn hình khác — phải vẽ lại)
export const sameView = (a, b) => !!a && !!b && a.W === b.W && a.H === b.H && a.dpr === b.dpr;

/*
 * W, H: kích thước CSS px; dpr: tỉ lệ điểm ảnh thiết bị; lite: chế độ đồ hoạ nhẹ.
 */
export function renderNightSky(W, H, { dpr = 1, lite = false, seed = 1225 } = {}) {
  const rnd = seeded(seed);
  const L = skyLayout(W, H);
  const B = makeBand(L, seed);
  const density = lite ? 0.6 : 1;
  const DW = Math.round(W * dpr);
  const DH = Math.round(H * dpr);

  // 1. đường núi theo từng cột CSS px (dùng để bỏ sao nằm dưới núi)
  const ranges = LAYERS.map((Ly) => buildRange(Ly, W, H));
  const pinesCss = pineHeights(W, H, W, 1, seed + 307);
  const ridge = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    let top = H;
    LAYERS.forEach((Ly, l) => {
      top = Math.min(top, ranges[l].top(x + 0.5) - (Ly.trees ? pinesCss[x] : 0));
    });
    ridge[x] = top;
  }
  const ridgeAt = (x) => ridge[Math.max(0, Math.min(W - 1, Math.floor(x)))];
  const starFade = (x, y) => 0.25 + 0.75 * smooth(ridgeAt(x), ridgeAt(x) - 0.3 * H, y); // sao mờ dần về chân trời

  // 2. tinh vân: vài đám hồng (vùng hydro) và một đám xanh trong dải, cộng tinh vân Lạp Hộ (M42)
  const nebulae = [
    [0.04, 0.35, 0.026, [255, 96, 132], 0.2],
    [0.18, -0.55, 0.02, [255, 104, 140], 0.15],
    [0.33, 0.25, 0.018, [255, 110, 150], 0.12],
    [0.55, -0.3, 0.016, [255, 112, 150], 0.1],
    [0.09, -0.8, 0.014, [255, 120, 160], 0.12],
    [0.13, 1.0, 0.02, [110, 160, 255], 0.08],
  ].map(([s, dr, r, rgb, k]) => ({ ...B.at(s, dr * L.sigma), r: r * L.diag, rgb, k }));
  const proj = orionProject(W, H);
  const m42 = proj(M42[0], M42[1]);
  nebulae.push({ x: m42.x, y: m42.y, r: m42.k * 0.75, rgb: [255, 150, 180], k: 0.22 });

  // 3. quầng sáng trên lưới thưa (q CSS px), số thực
  const q = lite ? 3 : 2;
  const gw = Math.ceil(W / q) + 2;
  const gh = Math.ceil(H / q) + 2;
  const grid = new Float32Array(gw * gh * 3);
  const K = 0.3;
  for (let j = 0; j < gh; j++) {
    const y = j * q;
    const ext = 0.6 + 0.4 * smooth(0.9 * H, 0.55 * H, y); // không khí dày ở chân trời làm mờ bớt
    const ay = (y - L.horizon) / (0.075 * H);
    const air = 0.045 * Math.exp(-ay * ay); // dải sáng xanh lục rất nhạt sát chân trời (airglow)
    for (let i = 0; i < gw; i++) {
      const x = i * q;
      let r = 0.45 * air;
      let g = 0.78 * air;
      let b = 0.56 * air;
      const o = B.band(x, y);
      if (o.e > 0) {
        // màu: rìa xanh lạnh → giữa trắng → lõi vàng cam; bụi làm ánh sáng đỏ đi
        const cr = 172 + (228 - 172) * o.across;
        const cg = 192 + (226 - 192) * o.across;
        const cb = 240 + (238 - 240) * o.across;
        const w = o.warm;
        const red = (1 - o.t) * 0.35;
        let R = cr + (255 - cr) * w;
        let G = cg + (204 - cg) * w;
        let Bc = cb + (150 - cb) * w;
        R += (205 - R) * red;
        G += (150 - G) * red;
        Bc += (118 - Bc) * red;
        const I = (o.e * o.t * K * ext) / 255;
        r += R * I;
        g += G * I;
        b += Bc * I;
      }
      for (let n = 0; n < nebulae.length; n++) {
        const nb = nebulae[n];
        const dx = (x - nb.x) / nb.r;
        const dy = (y - nb.y) / nb.r;
        const d2 = dx * dx + dy * dy;
        if (d2 > 6) continue;
        const f = Math.exp(-d2) * nb.k * (0.4 + 1.1 * fbm(dx * 1.4, dy * 1.4, 3, seed + 90 + n)) * Math.sqrt(o.e > 0 ? o.t : 1);
        r += (nb.rgb[0] / 255) * f;
        g += (nb.rgb[1] / 255) * f;
        b += (nb.rgb[2] / 255) * f;
      }
      const k = (j * gw + i) * 3;
      grid[k] = r;
      grid[k + 1] = g;
      grid[k + 2] = b;
    }
  }

  // 4. phóng lưới lên pixel thiết bị (nội suy song tuyến) + nhiễu dither nhỏ
  const sky = new Uint8ClampedArray(DW * DH * 4);
  for (let y = 0; y < DH; y++) {
    const gy = (y + 0.5) / dpr / q;
    const j0 = Math.min(gh - 2, Math.floor(gy));
    const fy = gy - j0;
    for (let x = 0; x < DW; x++) {
      const gx = (x + 0.5) / dpr / q;
      const i0 = Math.min(gw - 2, Math.floor(gx));
      const fx = gx - i0;
      const k00 = (j0 * gw + i0) * 3;
      const k10 = k00 + 3;
      const k01 = k00 + gw * 3;
      const k11 = k01 + 3;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;
      const r = grid[k00] * w00 + grid[k10] * w10 + grid[k01] * w01 + grid[k11] * w11;
      const g = grid[k00 + 1] * w00 + grid[k10 + 1] * w10 + grid[k01 + 1] * w01 + grid[k11 + 1] * w11;
      const b = grid[k00 + 2] * w00 + grid[k10 + 2] * w10 + grid[k01 + 2] * w01 + grid[k11 + 2] * w11;
      const A = Math.max(r, g, b);
      if (A <= 0.0004) continue;
      const k = (y * DW + x) * 4;
      sky[k] = (r / A) * 255;
      sky[k + 1] = (g / A) * 255;
      sky[k + 2] = (b / A) * 255;
      sky[k + 3] = A * 255 + hash(x, y, seed) - 0.5;
    }
  }

  // 5. sao li ti, vẽ thẳng vào lớp trời
  let stars = 0;
  // trăng che các sao phía sau nó
  const behindMoon = (x, y, pad) => L.moon && Math.hypot(x - L.moon.x, y - L.moon.y) < L.moon.r * pad;
  const splat = (x, y, rad, a, rgb) => {
    if (x < 0 || x >= W || y < 0 || y >= ridgeAt(x) - 0.5 || behindMoon(x, y, 1.02)) return;
    const cx = x * dpr;
    const cy = y * dpr;
    const rd = rad * dpr;
    const R = (rgb[0] / 255) * a;
    const G = (rgb[1] / 255) * a;
    const Bb = (rgb[2] / 255) * a;
    stars++;
    if (rd < 0.9) {
      // điểm nhỏ hơn một điểm ảnh: chia ánh sáng cho 4 điểm ảnh kề nhau (khử răng cưa)
      const px = Math.floor(cx - 0.5);
      const py = Math.floor(cy - 0.5);
      const fx = cx - 0.5 - px;
      const fy = cy - 0.5 - py;
      const e = 0.6 + rd;
      const put = (ix, iy, w) => {
        if (ix < 0 || iy < 0 || ix >= DW || iy >= DH || w <= 0) return;
        addLight(sky, (iy * DW + ix) * 4, R * w * e, G * w * e, Bb * w * e);
      };
      put(px, py, (1 - fx) * (1 - fy));
      put(px + 1, py, fx * (1 - fy));
      put(px, py + 1, (1 - fx) * fy);
      put(px + 1, py + 1, fx * fy);
      return;
    }
    const ext = Math.ceil(rd * 1.6);
    const ix0 = Math.floor(cx);
    const iy0 = Math.floor(cy);
    const s2 = (rd * 0.75) ** 2;
    for (let iy = iy0 - ext; iy <= iy0 + ext; iy++) {
      if (iy < 0 || iy >= DH) continue;
      for (let ix = ix0 - ext; ix <= ix0 + ext; ix++) {
        if (ix < 0 || ix >= DW) continue;
        const dx = ix + 0.5 - cx;
        const dy = iy + 0.5 - cy;
        const f = Math.exp(-(dx * dx + dy * dy) / s2);
        if (f < 0.02) continue;
        addLight(sky, (iy * DW + ix) * 4, R * f, G * f, Bb * f);
      }
    }
  };

  // sao nền: rất nhiều sao mờ, ít sao sáng hơn (cấp sao theo luỹ thừa)
  const nBg = Math.round(((W * H) / 380) * density);
  for (let i = 0; i < nBg; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const m = Math.pow(rnd(), 3.2);
    splat(x, y, 0.3 + m * 0.9, (0.26 + 0.74 * m) * starFade(x, y), TINT_RGB[pickTint(rnd)]);
  }
  // sao li ti trong dải: lấy mẫu theo độ sáng dải và độ trong (bụi tối thì ít sao)
  const nBand = Math.round(((W * H) / 55) * density);
  for (let i = 0, tries = 0; i < nBand && tries < nBand * 4; tries++) {
    const s = -0.12 + rnd() * 1.24;
    const p = B.at(s, gauss(rnd) * L.sigma * 0.85);
    if (p.x < 0 || p.x >= W || p.y < 0 || p.y >= H) continue;
    const o = B.band(p.x, p.y);
    const w = Math.min(1, (o.e * o.t) / 1.6);
    if (rnd() > w) continue;
    i++;
    const m = Math.pow(rnd(), 3.6);
    splat(p.x, p.y, 0.25 + m * 0.55, (0.12 + 0.6 * m) * starFade(p.x, p.y), TINT_RGB[pickTint(rnd, o.warm * 0.6)]);
  }

  // 6. sao sáng (lấp lánh) + Orion
  const bright = [];
  const orion = orionStars(W, H);
  const pushBright = (x, y, size, alpha, tint) => {
    if (x < 0 || x >= W || y < 4 || y >= ridgeAt(x) - size * 0.3 || behindMoon(x, y, 1.15)) return;
    bright.push(x, y, size, alpha, tint, rnd() * TAU);
    stars++;
  };
  const sizeK = Math.max(0.75, Math.min(1.2, H / 900));
  // ~200 ở màn hình máy chiếu; có trần để TV 4K không phải vẽ cả nghìn sao lấp lánh mỗi khung hình
  const nBright = Math.min(Math.round(((W * H) / 7000) * (lite ? 0.7 : 1)), lite ? 220 : 320);
  for (let i = 0; i < nBright; i++) {
    let x;
    let y;
    if (rnd() < 0.3) {
      const p = B.at(-0.05 + rnd() * 1.1, gauss(rnd) * L.sigma);
      x = p.x;
      y = p.y;
    } else {
      x = rnd() * W;
      y = rnd() * (ridgeAt(x) - 6); // chỉ rải trong phần trời
    }
    // để trống quanh Orion cho chòm sao dễ nhận ra
    if (Math.hypot(x - L.orion.x, y - L.orion.y) < L.orion.h * 0.62) continue;
    const m = Math.pow(rnd(), 2.2);
    pushBright(x, y, (7 + m * 13) * sizeK, (0.5 + 0.5 * m) * starFade(x, y), pickTint(rnd));
  }
  for (const s of orion) pushBright(s.x, s.y, s.size, s.alpha, s.tint);

  // 7. núi: ba lớp, xa nhạt và chìm trong sương, gần tối hơn; mặt núi hướng về trăng (bên trái) sáng,
  //    mặt kia khuất; tuyết phủ phần trên, khe tuyết / sống đá chạy theo sườn; chân núi chìm trong sương;
  //    đồi gần có hàng thông
  const y0 = Math.max(0, Math.floor(Math.min(...ridge) * dpr) - 2);
  const LH = DH - y0;
  const land = new Uint8ClampedArray(DW * LH * 4);
  const pines = pineHeights(W, H, DW, dpr, seed + 307);
  const tops = LAYERS.map(() => new Float32Array(DW)); // đỉnh dãy núi (chưa tính cây), CSS px
  const cands = LAYERS.map(() => new Array(DW)); // các ngọn có thể phủ tới từng cột
  LAYERS.forEach((Ly, l) => {
    let prev = null;
    for (let x = 0; x < DW; x++) {
      tops[l][x] = ranges[l].top((x + 0.5) / dpr);
      // danh sách ứng viên đổi chậm theo cột: tính lại mỗi CSS px là đủ
      if (!prev || x % Math.max(1, Math.round(dpr)) === 0) prev = ranges[l].candidates((x + 0.5) / dpr);
      cands[l][x] = prev;
    }
  });
  const silhouette = (l, x) => tops[l][x] - (LAYERS[l].trees ? pines[x] / dpr : 0);
  const cov = new Float32Array(LAYERS.length);
  for (let yy = 0; yy < LH; yy++) {
    const cy = (yy + y0 + 0.5) / dpr;
    for (let x = 0; x < DW; x++) {
      let start = -1;
      for (let l = LAYERS.length - 1; l >= 0; l--) {
        cov[l] = clamp01((cy - silhouette(l, x)) * dpr + 0.5);
        if (start < 0 && cov[l] >= 1) start = l;
      }
      if (start < 0) start = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      let A = 0;
      const cx = (x + 0.5) / dpr;
      for (let l = start; l < LAYERS.length; l++) {
        const c = cov[l];
        if (c <= 0) continue;
        const Ly = LAYERS[l];
        const baseY = ranges[l].baseY;
        // điểm ảnh thuộc ngọn cao nhất có thân núi phủ tới nó; không ngọn nào: đồi thấp
        let p = null;
        for (const q of cands[l][x]) {
          const dist = cx < q.x ? ((q.x - cx) * q.h) / q.wl : ((cx - q.x) * q.h) / q.wr;
          if (cy >= baseY - q.h + dist) {
            p = q;
            break;
          }
        }
        const summit = p ? baseY - p.h : tops[l][x];
        const ds = p ? (cy - summit) / Math.max(p.h, 1) : 1; // 0 ở đỉnh ngọn núi, 1 ở chân
        let R;
        let G;
        let Bc;
        if (cy < tops[l][x]) {
          // thân cây thông: gần như đen, lấm tấm tuyết
          const dust = smooth(0.62, 0.8, fbm(cx / 2.2, cy / 1.6, 2, Ly.seed + 17)) * 0.35;
          R = PINE[0] + (SNOW_SHADE[0] - PINE[0]) * dust;
          G = PINE[1] + (SNOW_SHADE[1] - PINE[1]) * dust;
          Bc = PINE[2] + (SNOW_SHADE[2] - PINE[2]) * dust;
        } else {
          // sống núi từ đỉnh xuống (xiên, lượn nhẹ): bên trái hướng về trăng → sáng
          const down = Math.max(0, cy - summit);
          let lit0 = 0.35;
          let ux = 0;
          let uy = 1;
          if (p) {
            const xdiv = p.x + down * p.skew + (vnoise(cy / 14, l * 7.3, Ly.seed + 23) - 0.5) * down * 0.35;
            lit0 = smooth(xdiv + 1.2, xdiv - 1.2, cx);
            // khe tuyết và sống đá chạy dọc theo hướng dốc của mặt núi
            const fx = lit0 > 0.5 ? -p.wl : p.wr;
            const fn = Math.hypot(fx, p.h);
            ux = fx / fn;
            uy = p.h / fn;
          }
          const along = cx * ux + cy * uy;
          const acrossF = -cx * uy + cy * ux;
          const streak = ridged(acrossF / 3.2, along / 26, 3, Ly.seed + 11);
          const sl = 0.55 + 0.3 * fbm(cx / 70, 0.5, 2, Ly.seed + 5);
          let snow = smooth(sl + 0.12, sl - 0.16, ds) * Ly.snowK;
          snow *= 1 - 0.6 * smooth(0.6, 0.9, streak) * smooth(0.04, 0.2, ds);
          const lit = clamp01(lit0 * (0.78 + 0.44 * fbm(cx / 14, cy / 9, 2, Ly.seed + 13)));
          const sr = SNOW_SHADE[0] + (SNOW_LIT[0] - SNOW_SHADE[0]) * lit;
          const sg = SNOW_SHADE[1] + (SNOW_LIT[1] - SNOW_SHADE[1]) * lit;
          const sb = SNOW_SHADE[2] + (SNOW_LIT[2] - SNOW_SHADE[2]) * lit;
          const rr = ROCK_SHADE[0] + (ROCK_LIT[0] - ROCK_SHADE[0]) * lit;
          const rg = ROCK_SHADE[1] + (ROCK_LIT[1] - ROCK_SHADE[1]) * lit;
          const rb = ROCK_SHADE[2] + (ROCK_LIT[2] - ROCK_SHADE[2]) * lit;
          R = rr + (sr - rr) * snow;
          G = rg + (sg - rg) * snow;
          Bc = rb + (sb - rb) * snow;
        }
        // sương: cả lớp chìm một phần trong không khí, thung lũng và chân núi chìm hẳn trong sương
        const low = (cy - ranges[l].baseY) / (Ly.amp * H);
        const fog = Math.max(Ly.hazeMix, smooth(-0.32, 0.3, low) * 0.92);
        R += (Ly.haze[0] - R) * fog;
        G += (Ly.haze[1] - G) * fog;
        Bc += (Ly.haze[2] - Bc) * fog;
        r = r * (1 - c) + R * c;
        g = g * (1 - c) + G * c;
        b = b * (1 - c) + Bc * c;
        A = A * (1 - c) + c;
      }
      if (A <= 0) continue;
      const k = (yy * DW + x) * 4;
      land[k] = r / A;
      land[k + 1] = g / A;
      land[k + 2] = b / A;
      land[k + 3] = A * 255;
    }
  }

  return {
    sky: { width: DW, height: DH, data: sky },
    land: { y0, width: DW, height: LH, data: land },
    ridge,
    bright: Float32Array.from(bright),
    stats: { stars },
  };
}
