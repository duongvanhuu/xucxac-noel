// Bầu trời đêm vẽ trên canvas, chỉ vẽ một lần (và lại khi đổi cỡ màn hình): không tốn gì mỗi khung hình.
import { seeded } from "./pine.js";

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// phân bố Gauss (Box–Muller) từ hàm ngẫu nhiên có hạt giống
const gauss = (rnd) => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(TAU * rnd());

// màu sao: phần lớn trắng, một ít trắng xanh (sao nóng) và vàng nhạt (sao nguội)
const STAR_TINTS = ["255,255,255", "255,255,255", "214,228,255", "196,214,255", "255,236,206"];

function dot(g, x, y, r, rgb, a) {
  g.fillStyle = `rgba(${rgb},${a.toFixed(3)})`;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

// sao sáng: lõi nhỏ + quầng mềm
function bright(g, x, y, r, rgb, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r * 4);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(0.25, `rgba(${rgb},${a * 0.35})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  dot(g, x, y, r * 0.7, "255,255,255", Math.min(1, a + 0.1));
}

/*
 * Trời sao + dải Ngân Hà mờ. Sao thưa và mờ dần về phía chân trời (không khí dày hơn).
 * W, H: kích thước CSS; g đã được scale theo devicePixelRatio.
 */
export function drawStarfield(g, W, H, { milkyWay = true, density = 1 } = {}) {
  const rnd = seeded(1225);
  g.clearRect(0, 0, W, H);
  const horizon = H * 0.9;
  const fade = (y) => Math.pow(clamp01((horizon - y) / (H * 0.55)), 0.7);
  const area = W * H;

  // 1. Ngân Hà: quầng sáng mờ chạy chéo phía bên phải, xa mặt trăng
  const P0 = { x: W * 0.5, y: -H * 0.08 };
  const P1 = { x: W * 1.08, y: H * 0.86 };
  const dx = P1.x - P0.x;
  const dy = P1.y - P0.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const sigma = Math.hypot(W, H) * 0.075;
  const along = (t, off) => ({ x: P0.x + dx * t + nx * off, y: P0.y + dy * t + ny * off });

  // vệt bụi tối chạy dọc giữa dải Ngân Hà (elip mờ): che bớt quầng sáng và sao phía sau
  const lanes = [];
  if (milkyWay) {
    const ang = Math.atan2(uy, ux);
    for (let i = 0; i < 26; i++) {
      const t = 0.12 + rnd() * 0.8;
      const p = along(t, gauss(rnd) * sigma * 0.12);
      const rx = sigma * (0.35 + rnd() * 0.6);
      const th = ang + (rnd() - 0.5) * 0.25;
      lanes.push({ x: p.x, y: p.y, rx, ry: rx * (0.18 + rnd() * 0.16), c: Math.cos(th), s: Math.sin(th) });
    }
  }
  const through = (x, y) => {
    let k = 1;
    for (const L of lanes) {
      const ex = x - L.x;
      const ey = y - L.y;
      const u = (ex * L.c + ey * L.s) / L.rx;
      const v = (-ex * L.s + ey * L.c) / L.ry;
      const d2 = u * u + v * v;
      if (d2 < 1) k *= 1 - 0.55 * (1 - d2) * (1 - d2);
    }
    return k;
  };

  if (milkyWay) {
    // quầng sáng: tự cộng dồn từng điểm ảnh (số thực) ở độ phân giải 1/4 rồi phóng lên cho mượt.
    // Không dùng gradient của canvas: chồng nhiều lớp gradient mờ thì trình duyệt "dither" theo mẫu lưới cố định
    // và lộ thành vân ô vuông trên nền trời tối.
    const Q = 4;
    const w = Math.ceil(W / Q);
    const h = Math.ceil(H / Q);
    const acc = new Float32Array(w * h * 3);
    for (let i = 0; i < 70; i++) {
      const t = rnd();
      const p = along(t, gauss(rnd) * sigma * 0.35);
      const r = (sigma * (0.7 + rnd() * 1.1)) / Q;
      const core = Math.exp(-Math.pow((t - 0.55) / 0.3, 2)); // lõi sáng hơn, ấm hơn ở giữa dải
      const a = (0.014 + 0.021 * core) * fade(p.y) * 255;
      const rgb = rnd() < 0.3 + core * 0.4 ? [236, 222, 204] : [168, 188, 236];
      const cx = p.x / Q;
      const cy = p.y / Q;
      const x0 = Math.max(0, Math.floor(cx - r));
      const x1 = Math.min(w - 1, Math.ceil(cx + r));
      const y0 = Math.max(0, Math.floor(cy - r));
      const y1 = Math.min(h - 1, Math.ceil(cy + r));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d2 = ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2) / (r * r);
          if (d2 >= 1) continue;
          const f = (a * (1 - d2) * (1 - d2)) / 255;
          const k = (y * w + x) * 3;
          acc[k] += rgb[0] * f;
          acc[k + 1] += rgb[1] * f;
          acc[k + 2] += rgb[2] * f;
        }
      }
    }
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const o = off.getContext("2d");
    const img = o.createImageData(w, h);
    for (let i = 0, n = w * h; i < n; i++) {
      const tr = through(((i % w) + 0.5) * Q, (Math.floor(i / w) + 0.5) * Q);
      const R = acc[i * 3] * tr;
      const G = acc[i * 3 + 1] * tr;
      const B = acc[i * 3 + 2] * tr;
      const m = Math.max(R, G, B);
      if (m <= 0) continue;
      const alpha = Math.min(255, m + Math.random() - 0.5); // nhiễu ngẫu nhiên nhỏ: không bị phân tầng màu
      img.data[i * 4] = (R / m) * 255;
      img.data[i * 4 + 1] = (G / m) * 255;
      img.data[i * 4 + 2] = (B / m) * 255;
      img.data[i * 4 + 3] = Math.max(0, alpha);
    }
    o.putImageData(img, 0, 0);
    g.save();
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(off, 0, 0, w * Q, h * Q);
    g.restore();
    // sao li ti dày đặc trong dải
    const nBand = Math.round((area / 900) * density);
    for (let i = 0; i < nBand; i++) {
      const p = along(rnd(), gauss(rnd) * sigma * 0.42);
      if (p.y < 0 || p.y > horizon || p.x < 0 || p.x > W) continue;
      const m = Math.pow(rnd(), 4);
      dot(g, p.x, p.y, 0.3 + m * 0.6, STAR_TINTS[i % STAR_TINTS.length], (0.12 + 0.55 * m) * fade(p.y) * through(p.x, p.y));
    }
  }

  // 2. sao nền: rất nhiều sao mờ, ít sao sáng (cấp sao theo luỹ thừa)
  const n = Math.round((area / 1400) * density);
  for (let i = 0; i < n; i++) {
    const x = rnd() * W;
    const y = rnd() * horizon;
    const m = Math.pow(rnd(), 3.4);
    const f = fade(y);
    if (f <= 0.02) continue;
    const rgb = STAR_TINTS[Math.floor(rnd() * STAR_TINTS.length)];
    if (m > 0.72) bright(g, x, y, 0.9 + m * 0.7, rgb, 0.85 * f);
    else dot(g, x, y, 0.35 + m * 0.9, rgb, (0.16 + 0.8 * m) * f);
  }
}

// vị trí các "biển" tối trên mặt trăng (nhìn từ bán cầu bắc): [x, y, bán kính, độ đậm], toạ độ -1..1
const MARIA = [
  [-0.55, -0.02, 0.36, 0.5], // Biển Bão (Oceanus Procellarum)
  [-0.47, 0.28, 0.24, 0.42],
  [-0.62, -0.32, 0.2, 0.36],
  [-0.24, -0.42, 0.28, 0.55], // Biển Mưa (Imbrium)
  [0.16, -0.36, 0.17, 0.55], // Biển Thanh Bình (Serenitatis)
  [0.3, -0.06, 0.21, 0.55], // Biển Yên Tĩnh (Tranquillitatis)
  [0.66, -0.3, 0.11, 0.6], // Biển Khủng Hoảng (Crisium)
  [0.56, 0.16, 0.14, 0.42], // Biển Phong Phú (Fecunditatis)
  [0.34, 0.3, 0.09, 0.42], // Biển Mật (Nectaris)
  [-0.16, 0.4, 0.19, 0.38], // Biển Mây (Nubium)
  [-0.46, 0.5, 0.09, 0.44], // Biển Ẩm (Humorum)
  [0.02, -0.7, 0.3, 0.26], // Biển Lạnh (Frigoris), dải mỏng phía trên
  [-0.02, -0.08, 0.1, 0.3], // Vịnh Giữa
];

/*
 * Mặt trăng: nền cao nguyên sáng, các biển tối loang lổ, hố va chạm, hố Tycho với tia sáng, viền tối nhẹ.
 * crescent: trăng lưỡi liềm — phía sáng bên trái hơi chếch xuống, phần tối còn ánh tro (ánh sáng Trái Đất hắt lên).
 */
export function drawMoon(g, S, { crescent = false } = {}) {
  const rnd = seeded(1987);
  const R = S / 2;
  g.clearRect(0, 0, S, S);
  g.save();
  g.beginPath();
  g.arc(R, R, R, 0, TAU);
  g.clip();

  let gr = g.createRadialGradient(R * 0.92, R * 0.88, 0, R, R, R);
  gr.addColorStop(0, "#fefdf8");
  gr.addColorStop(0.7, "#f5f2e9");
  gr.addColorStop(1, "#e8e3d6");
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);

  const blob = (x, y, r, rgb, a) => {
    const b = g.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, `rgba(${rgb},${a})`);
    b.addColorStop(0.5, `rgba(${rgb},${a * 0.75})`);
    b.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = b;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };

  // vân cao nguyên: hạt mịn sáng tối xen kẽ
  for (let i = 0; i < 320; i++) {
    const light = rnd() < 0.5;
    blob(rnd() * S, rnd() * S, S * (0.012 + rnd() * 0.04), light ? "255,255,252" : "160,158,152", 0.03 + rnd() * 0.04);
  }
  // biển tối: mỗi biển ghép từ nhiều mảng chồng lên nhau, lệch tâm, cho mép loang liền mạch
  for (const [mx, my, mr, k] of MARIA) {
    for (let j = 0; j < 14; j++) {
      const a = rnd() * TAU;
      const d = Math.sqrt(rnd()) * mr * 0.75;
      const x = R + (mx + Math.cos(a) * d) * R;
      const y = R + (my + Math.sin(a) * d) * R;
      blob(x, y, mr * R * (0.55 + rnd() * 0.5), "118,126,138", (0.07 + rnd() * 0.06) * k * 1.7);
    }
  }
  // hố va chạm nhỏ: đáy hơi tối, gờ sáng phía trên-trái
  for (let i = 0; i < 46; i++) {
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd()) * 0.9;
    const x = R + Math.cos(a) * d * R;
    const y = R + Math.sin(a) * d * R;
    const r = S * (0.005 + Math.pow(rnd(), 3) * 0.022);
    blob(x + r * 0.2, y + r * 0.2, r, "128,126,122", 0.13);
    blob(x - r * 0.35, y - r * 0.35, r * 0.65, "255,255,252", 0.14);
  }
  // hố Tycho và các tia sáng mảnh toả ra
  const tx = R - 0.12 * R;
  const ty = R + 0.72 * R;
  g.save();
  g.globalCompositeOperation = "lighter";
  g.lineCap = "round";
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU;
    const l = R * (0.25 + rnd() * 0.75);
    const lg = g.createLinearGradient(tx, ty, tx + Math.cos(a) * l, ty + Math.sin(a) * l);
    lg.addColorStop(0, "rgba(255,255,248,0.035)");
    lg.addColorStop(1, "rgba(255,255,248,0)");
    g.strokeStyle = lg;
    g.lineWidth = S * (0.004 + rnd() * 0.006);
    g.beginPath();
    g.moveTo(tx, ty);
    g.lineTo(tx + Math.cos(a) * l, ty + Math.sin(a) * l);
    g.stroke();
  }
  g.restore();
  blob(tx, ty, S * 0.016, "255,255,252", 0.45);

  // viền tối rất nhẹ (limb darkening): mép trăng vẫn sáng và sắc như trăng thật
  gr = g.createRadialGradient(R * 0.85, R * 0.8, R * 0.5, R, R, R);
  gr.addColorStop(0, "rgba(100,94,84,0)");
  gr.addColorStop(0.85, "rgba(100,94,84,0.04)");
  gr.addColorStop(1, "rgba(100,94,84,0.13)");
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  g.restore();
  if (crescent) shadeCrescent(g, S);
}

// chiếu sáng từng điểm ảnh như một quả cầu: góc pha 115° (sáng ~30%), đường phân sáng tối mềm
function shadeCrescent(g, S) {
  const R = S / 2;
  const alpha = (108 * Math.PI) / 180;
  const theta = (160 * Math.PI) / 180; // hướng phía sáng trên màn hình (trục y hướng xuống)
  const Lx = Math.sin(alpha) * Math.cos(theta);
  const Ly = Math.sin(alpha) * Math.sin(theta);
  const Lz = Math.cos(alpha);
  const img = g.getImageData(0, 0, S, S);
  const d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const nx = (x + 0.5 - R) / R;
      const ny = (y + 0.5 - R) / R;
      const r2 = nx * nx + ny * ny;
      if (r2 >= 1) continue;
      const dot = nx * Lx + ny * Ly + Math.sqrt(1 - r2) * Lz;
      const t = clamp01((dot + 0.035) / 0.105);
      const lit = t * t * (3 - 2 * t);
      // phần tối: khí quyển nằm trước mặt trăng nên trời vẫn "phủ" lên — gần trong suốt, chỉ còn ánh tro xanh mờ
      const i = (y * S + x) * 4;
      d[i] *= lit + (1 - lit) * 0.36;
      d[i + 1] *= lit + (1 - lit) * 0.42;
      d[i + 2] *= lit + (1 - lit) * 0.55;
      d[i + 3] *= lit + (1 - lit) * 0.16;
    }
  }
  g.putImageData(img, 0, 0);
}
