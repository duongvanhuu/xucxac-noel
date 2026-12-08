// Texture vẽ bằng canvas cho cảnh 3D: cành thông, quầng sáng đèn, giấy gói quà, bản đồ pháp tuyến tuyết / kim tuyến.
import * as THREE from "three";
import { seeded } from "../lib/pine.js";

const TAU = Math.PI * 2;

export function canvasTexture(w, h, draw, { srgb = true, repeat = null } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  return tex;
}

/* ---------- Cành thông (linh sam) ----------
 * Mỗi ô 512×1024: cuống ở đáy, ngọn ở trên. Cành chính mọc các nhánh con so le,
 * mỗi nhánh mang hai hàng lá kim dẹt thuôn nhọn. Vẽ 3 lượt: bóng đổ, lá, ánh sáng
 * (mép sáng + vệt khí khổng bạc); ngọn nhánh là chồi non màu sáng hơn.
 * Ô phải giống ô trái nhưng có tuyết đọng thành gờ trên sống cành. */
function needle(g, x, y, ang, len, w) {
  const dx = Math.sin(ang);
  const dy = -Math.cos(ang);
  const nx = -dy * w;
  const ny = dx * w;
  g.beginPath();
  g.moveTo(x + nx, y + ny);
  g.quadraticCurveTo(x + dx * len * 0.55 + nx * 1.1, y + dy * len * 0.55 + ny * 1.1, x + dx * len, y + dy * len);
  g.quadraticCurveTo(x + dx * len * 0.55 - nx * 1.1, y + dy * len * 0.55 - ny * 1.1, x - nx, y - ny);
  g.closePath();
  g.fill();
}

function sprayLayout(rnd) {
  // trả về danh sách nhánh: { x0, y0, ang, len, needle } — dùng chung cho mọi lượt vẽ
  const twigs = [];
  const cx = 256;
  const stem = { x0: cx, y0: 1020, ang: 0, len: 960, needle: 46, main: true };
  twigs.push(stem);
  let side = rnd() < 0.5 ? -1 : 1;
  for (let t = 0.1; t < 0.86; t += 0.085 + rnd() * 0.03) {
    side = -side;
    const y0 = 1020 - t * 960;
    const len = (300 - 250 * t) * (0.85 + rnd() * 0.25);
    const ang = side * (0.78 + rnd() * 0.22 - t * 0.2);
    twigs.push({ x0: cx + side * 4, y0, ang, len, needle: 38 - 10 * t });
    // nhánh cấp 2 ở các nhánh dài phía gốc
    if (len > 150) {
      for (let s = 0.38; s < 0.8; s += 0.3) {
        const px = cx + Math.sin(ang) * len * s;
        const py = y0 - Math.cos(ang) * len * s;
        twigs.push({ x0: px, y0: py, ang: ang + side * (0.55 + rnd() * 0.2), len: len * (0.42 - s * 0.18), needle: 28 });
        twigs.push({ x0: px, y0: py, ang: ang - side * (0.6 + rnd() * 0.2), len: len * (0.3 - s * 0.12), needle: 24 });
      }
    }
  }
  return twigs;
}

function drawSpray(g, ox, snowy) {
  const layout = sprayLayout(seeded(47));
  const rnd = seeded(snowy ? 913 : 471);
  g.save();
  g.beginPath();
  g.rect(ox, 0, 512, 1024);
  g.clip();
  g.translate(ox, 0);
  g.lineCap = "round";

  const eachNeedle = (fn) => {
    for (const tw of layout) {
      const step = tw.main ? 7 : 6.2;
      const dx = Math.sin(tw.ang);
      const dy = -Math.cos(tw.ang);
      for (let d = 6; d <= tw.len; d += step) {
        const t = d / tw.len;
        const px = tw.x0 + dx * d;
        const py = tw.y0 + dy * d;
        for (const side of [-1, 1]) {
          // lá kim xoè ~65° rồi khép dần về ngọn nhánh
          const spread = (1.15 - 0.45 * t) * (0.9 + rnd() * 0.22);
          const len = tw.needle * (1 - 0.5 * t * t) * (0.82 + rnd() * 0.32);
          fn(px, py, tw.ang + side * spread, len, t, tw);
        }
        // lá kim mọc trên sống cành, ngắn và chĩa về phía trước
        if (rnd() < 0.55) fn(px, py, tw.ang + (rnd() - 0.5) * 0.7, tw.needle * 0.55 * (1 - 0.4 * t), t, tw);
      }
    }
  };

  // lượt 1: bóng đổ phía dưới-phải, lá kim tối dày hơn
  g.fillStyle = "rgba(2, 16, 9, 0.9)";
  eachNeedle((x, y, a, len) => needle(g, x + 3, y + 4, a, len * 1.04, 3.6));

  // lượt 2: lá kim — gốc nhánh xanh thẫm, ngọn là chồi non xanh tươi
  const deep = ["#0b3a22", "#0e4429", "#114d2e", "#0c3f26"];
  const mid = ["#165a35", "#1a663b", "#1d6f3f", "#155535"];
  const fresh = ["#2c8247", "#368f4c", "#2a7a43", "#43a057"];
  eachNeedle((x, y, a, len, t) => {
    const pal = t > 0.78 ? fresh : t > 0.35 ? mid : deep;
    g.fillStyle = pal[Math.floor(rnd() * pal.length)];
    needle(g, x, y, a, len, 2.9);
  });

  // lượt 3: mép sáng phía trên-trái của lá kim + vệt khí khổng bạc xanh
  eachNeedle((x, y, a, len, t) => {
    const r = rnd();
    if (r < 0.45) {
      g.strokeStyle = t > 0.7 ? "rgba(170, 220, 150, .55)" : "rgba(120, 190, 140, .35)";
      g.lineWidth = 1.1;
    } else if (r < 0.62) {
      g.strokeStyle = "rgba(196, 222, 226, .38)";
      g.lineWidth = 1.4;
    } else return;
    const dx = Math.sin(a);
    const dy = -Math.cos(a);
    g.beginPath();
    g.moveTo(x - dy * 0.9 + dx * len * 0.12, y + dx * 0.9 + dy * len * 0.12);
    g.lineTo(x - dy * 0.9 + dx * len * 0.82, y + dx * 0.9 + dy * len * 0.82);
    g.stroke();
  });

  // sống cành nâu
  for (const tw of layout) {
    g.strokeStyle = tw.main ? "#4a321b" : "#5a3d21";
    g.lineWidth = tw.main ? 7 : tw.needle > 30 ? 4 : 3;
    g.beginPath();
    g.moveTo(tw.x0, tw.y0);
    g.lineTo(tw.x0 + Math.sin(tw.ang) * tw.len * 0.86, tw.y0 - Math.cos(tw.ang) * tw.len * 0.86);
    g.stroke();
  }

  if (snowy) {
    // tuyết đọng thành gờ phồng dọc sống cành, đặc ở gốc, mỏng dần ra ngọn
    for (const tw of layout) {
      const dx = Math.sin(tw.ang);
      const dy = -Math.cos(tw.ang);
      const reach = tw.len * (tw.main ? 0.8 : 0.72);
      for (let d = 10; d < reach; d += 9) {
        const t = d / tw.len;
        const r = (tw.main ? 26 : tw.needle > 30 ? 21 : 15) * (1 - 0.6 * t) * (0.75 + rnd() * 0.5);
        const x = tw.x0 + dx * d + (rnd() - 0.5) * 8;
        const y = tw.y0 + dy * d + (rnd() - 0.5) * 8;
        const grad = g.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
        grad.addColorStop(0, "rgba(255,255,255,1)");
        grad.addColorStop(0.55, "rgba(246,250,255,.98)");
        grad.addColorStop(0.82, "rgba(214,226,240,.95)");
        grad.addColorStop(1, "rgba(200,214,232,0)");
        g.fillStyle = grad;
        g.beginPath();
        g.ellipse(x, y, r, r * 0.78, tw.ang, 0, TAU);
        g.fill();
      }
    }
    // hạt tuyết lấm tấm trên lá kim
    for (let i = 0; i < 900; i++) {
      const x = 40 + rnd() * 432;
      const y = 40 + rnd() * 960;
      g.fillStyle = `rgba(250,253,255,${0.5 + rnd() * 0.5})`;
      g.beginPath();
      g.arc(x, y, 1.5 + rnd() * 3, 0, TAU);
      g.fill();
    }
  }
  g.restore();
}

export function sprigAtlas() {
  const tex = canvasTexture(1024, 1024, (g) => {
    drawSpray(g, 0, false);
    drawSpray(g, 512, true);
  });
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/* ---------- Quầng sáng của bóng đèn: lõi trắng, quầng ấm, 4 tia mảnh ---------- */
export function flareTexture() {
  return canvasTexture(128, 128, (g) => {
    const c = 64;
    const grad = g.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.09, "rgba(255,255,255,.98)");
    grad.addColorStop(0.2, "rgba(255,255,255,.5)");
    grad.addColorStop(0.45, "rgba(255,255,255,.13)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = "lighter";
    for (const [w, h, a] of [[64, 2.2, 0.5], [2.2, 64, 0.5], [40, 1.4, 0.25]]) {
      for (const rot of a === 0.25 ? [Math.PI / 4, -Math.PI / 4] : [0]) {
        g.save();
        g.translate(c, c);
        g.rotate(rot);
        const ray = g.createLinearGradient(-w, 0, w, 0);
        const rayV = g.createLinearGradient(0, -h, 0, h);
        const grd = w > h ? ray : rayV;
        grd.addColorStop(0, "rgba(255,255,255,0)");
        grd.addColorStop(0.5, `rgba(255,255,255,${a})`);
        grd.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = grd;
        g.fillRect(-w, -h, w * 2, h * 2);
        g.restore();
      }
    }
  });
}

export function stripeTexture() {
  const tex = canvasTexture(128, 128, (g) => {
    g.fillStyle = "#fbf7f2";
    g.fillRect(0, 0, 128, 128);
    const band = (color, x0, wid) => {
      g.fillStyle = color;
      for (let k = -1; k < 2; k++) {
        const x = x0 + k * 128;
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + wid, 0);
        g.lineTo(x + wid + 128, 128);
        g.lineTo(x + 128, 128);
        g.closePath();
        g.fill();
      }
    };
    band("#cf1726", 0, 44);
    band("#1b7a44", 64, 9);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

/* ---------- Bản đồ pháp tuyến từ nhiễu (lặp liền mạch) ---------- */
function valueNoise(size, cells, rnd) {
  const grid = Array.from({ length: cells * cells }, () => rnd());
  const at = (i, j) => grid[((j + cells) % cells) * cells + ((i + cells) % cells)];
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const fy = (y / size) * cells;
      const i = Math.floor(fx);
      const j = Math.floor(fy);
      let u = fx - i;
      let v = fy - j;
      u = u * u * (3 - 2 * u);
      v = v * v * (3 - 2 * v);
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
      const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
      out[y * size + x] = a + (b - a) * v;
    }
  }
  return out;
}

function heightToNormal(size, height, strength, repeat) {
  return canvasTexture(
    size,
    size,
    (g) => {
      const img = g.createImageData(size, size);
      const h = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = (h(x + 1, y) - h(x - 1, y)) * strength;
          const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
          const len = Math.hypot(dx, dy, 1);
          const o = (y * size + x) * 4;
          img.data[o] = (-dx / len) * 127 + 128;
          img.data[o + 1] = (dy / len) * 127 + 128;
          img.data[o + 2] = (1 / len) * 127 + 128;
          img.data[o + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    },
    { srgb: false, repeat }
  );
}

// hạt kim tuyến: các mảnh nhỏ nghiêng ngẫu nhiên → loé sáng lấp lánh trên bề mặt kim loại
export function glitterNormal() {
  const size = 128;
  const rnd = seeded(5);
  return canvasTexture(
    size,
    size,
    (g) => {
      const img = g.createImageData(size, size);
      for (let y = 0; y < size; y += 2) {
        for (let x = 0; x < size; x += 2) {
          const a = rnd() * TAU;
          const tilt = rnd() * 0.75;
          const nx = Math.cos(a) * Math.sin(tilt);
          const ny = Math.sin(a) * Math.sin(tilt);
          const nz = Math.cos(tilt);
          for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
            const o = ((y + oy) * size + x + ox) * 4;
            img.data[o] = nx * 127 + 128;
            img.data[o + 1] = ny * 127 + 128;
            img.data[o + 2] = nz * 127 + 128;
            img.data[o + 3] = 255;
          }
        }
      }
      g.putImageData(img, 0, 0);
    },
    { srgb: false, repeat: [3, 3] }
  );
}

// mặt tuyết: gợn lớn mềm + hạt nhỏ li ti
export function snowNormal() {
  const size = 256;
  const rnd = seeded(31);
  const big = valueNoise(size, 8, rnd);
  const mid = valueNoise(size, 32, rnd);
  const fine = valueNoise(size, 128, rnd);
  const height = big.map((v, i) => v * 1 + mid[i] * 0.35 + fine[i] * 0.12);
  return heightToNormal(size, height, 9, [1, 1]);
}

// giấy gói nhăn nhẹ (nếp gấp dài, mềm)
export function crinkleNormal() {
  const size = 256;
  const rnd = seeded(17);
  const a = valueNoise(size, 6, rnd);
  const b = valueNoise(size, 24, rnd);
  const height = a.map((v, i) => Math.abs(v - 0.5) * 1.2 + b[i] * 0.25);
  return heightToNormal(size, height, 5, [1, 1]);
}

/* ---------- Giấy gói quà ---------- */
function snowflake(g, x, y, r) {
  g.save();
  g.translate(x, y);
  g.lineCap = "round";
  for (let k = 0; k < 6; k++) {
    g.rotate(TAU / 6);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -r);
    g.moveTo(0, -r * 0.55);
    g.lineTo(-r * 0.24, -r * 0.78);
    g.moveTo(0, -r * 0.55);
    g.lineTo(r * 0.24, -r * 0.78);
    g.stroke();
  }
  g.restore();
}

const FLAKES = [[64, 64, 30], [192, 192, 30], [192, 64, 14], [64, 192, 14], [128, 128, 9], [0, 128, 9], [128, 0, 9], [0, 0, 9]];

// giấy kim tuyến đỏ in bông tuyết nhũ vàng; trả về { map, metalnessMap }
export function redFoil() {
  const draw = (base, line) => (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = line;
    g.lineWidth = 3;
    for (const [x, y, r] of FLAKES) for (const [ox, oy] of [[0, 0], [256, 0], [0, 256], [256, 256]]) snowflake(g, x + ox, y + oy, r);
  };
  return {
    map: canvasTexture(256, 256, draw("#a80f1f", "#e6bb5c"), { repeat: [1, 1] }),
    metalnessMap: canvasTexture(256, 256, draw("#5a5a5a", "#ffffff"), { srgb: false, repeat: [1, 1] }),
  };
}

// kẻ ô tartan xanh – đỏ – vàng
export function greenPlaid() {
  return canvasTexture(
    256,
    256,
    (g) => {
      g.fillStyle = "#0f4a2c";
      g.fillRect(0, 0, 256, 256);
      const band = (pos, wid, color, alpha) => {
        g.globalAlpha = alpha;
        g.fillStyle = color;
        g.fillRect(pos, 0, wid, 256);
        g.fillRect(0, pos, 256, wid);
      };
      band(0, 56, "#0a3520", 0.7);
      band(128, 56, "#0a3520", 0.7);
      band(84, 22, "#b3172a", 0.75);
      band(212, 22, "#b3172a", 0.75);
      band(98, 3, "#f2c75a", 0.9);
      band(226, 3, "#f2c75a", 0.9);
      band(40, 2, "#e9e3d0", 0.55);
      band(168, 2, "#e9e3d0", 0.55);
      g.globalAlpha = 0.12;
      g.fillStyle = "#000";
      for (let i = 0; i < 256; i += 4) g.fillRect(0, i, 256, 1); // vân dệt chéo
      g.globalAlpha = 1;
    },
    { repeat: [1, 1] }
  );
}

// giấy kem sọc đỏ mảnh và chấm vàng
export function creamStripe() {
  return canvasTexture(
    256,
    256,
    (g) => {
      g.fillStyle = "#f6efe1";
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#c5182a";
      for (let x = 0; x < 256; x += 64) {
        g.fillRect(x + 10, 0, 12, 256);
        g.fillRect(x + 28, 0, 3, 256);
      }
      g.fillStyle = "#d4a443";
      for (let y = 16; y < 256; y += 32) for (let x = 47; x < 256; x += 64) {
        g.beginPath();
        g.arc(x, y, 3.2, 0, TAU);
        g.fill();
      }
    },
    { repeat: [1, 1] }
  );
}

// giấy nhũ vàng có hoạ tiết sao chìm
export function goldFoil() {
  return canvasTexture(
    256,
    256,
    (g) => {
      g.fillStyle = "#d9a84a";
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#f3d58c";
      for (const [x, y, r] of FLAKES) {
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const rr = i % 2 ? r * 0.42 : r;
          const a = (Math.PI / 5) * i - Math.PI / 2;
          g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
      }
    },
    { repeat: [1, 1] }
  );
}

// giấy kraft nâu, sợi giấy li ti, in cây thông trắng
export function kraft() {
  const rnd = seeded(23);
  return canvasTexture(
    256,
    256,
    (g) => {
      g.fillStyle = "#b5895a";
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = rnd() < 0.5 ? "rgba(90,58,28,.18)" : "rgba(235,200,150,.16)";
        g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 5, 1);
      }
      g.fillStyle = "rgba(250,246,238,.92)";
      for (const [x, y, s] of [[64, 74, 1], [192, 202, 1], [192, 70, 0.6], [64, 198, 0.6]]) {
        g.beginPath();
        g.moveTo(x, y - 34 * s);
        g.lineTo(x + 18 * s, y - 6 * s);
        g.lineTo(x + 9 * s, y - 6 * s);
        g.lineTo(x + 24 * s, y + 18 * s);
        g.lineTo(x - 24 * s, y + 18 * s);
        g.lineTo(x - 9 * s, y - 6 * s);
        g.lineTo(x - 18 * s, y - 6 * s);
        g.closePath();
        g.fill();
        g.fillRect(x - 3 * s, y + 18 * s, 6 * s, 8 * s);
      }
    },
    { repeat: [1, 1] }
  );
}
