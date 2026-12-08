// Vẽ cành thông bằng lá kim (SVG) — dùng cho dây thông, vòng nguyệt quế và cây thông.
// Mọi hàm trả về chuỗi SVG do chính code này sinh ra (không chứa dữ liệu người dùng).

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GREENS = ["#0a3d24", "#0f5132", "#146b3a", "#1d8a4c", "#2aa35d"];

// points: [{x, y, ang}] — ang là hướng của cành tại điểm đó
export function needles(points, { per, len, band, width, rnd }) {
  const ds = GREENS.map(() => "");
  for (const p of points) {
    for (let k = 0; k < per; k++) {
      const side = rnd() < 0.5 ? -1 : 1;
      const a = p.ang + side * (0.45 + rnd() * 0.85);
      const l = len * (0.6 + rnd() * 0.8);
      const off = (rnd() - 0.5) * band;
      const sx = p.x - Math.sin(p.ang) * off + (rnd() - 0.5) * 4;
      const sy = p.y + Math.cos(p.ang) * off + (rnd() - 0.5) * 4;
      const ci = Math.min(GREENS.length - 1, Math.floor(rnd() * rnd() * GREENS.length * 1.6));
      ds[ci] += `M${sx.toFixed(1)} ${sy.toFixed(1)}l${(Math.cos(a) * l).toFixed(1)} ${(Math.sin(a) * l).toFixed(1)}`;
    }
  }
  return ds
    .map((d, i) => (d ? `<path d="${d}" fill="none" stroke="${GREENS[i]}" stroke-width="${width}" stroke-linecap="round"/>` : ""))
    .join("");
}

const BAUBLES = [
  ["#ffd24a", "#c98a10"],
  ["#fff8ea", "#d9c7a0"],
  ["#2aa35d", "#0d4a28"],
  ["#7fc8ff", "#3a86c0"],
  ["#e23b44", "#8f1620"],
];

function ball(x, y, r, colorIndex) {
  const [fill, stroke] = BAUBLES[colorIndex % BAUBLES.length];
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
    <circle cx="${(x - r * 0.32).toFixed(1)}" cy="${(y - r * 0.36).toFixed(1)}" r="${(r * 0.27).toFixed(1)}" fill="#fff" opacity=".75"/>`;
}

function hangingBall(x, y, r, colorIndex, hang) {
  const cy = y + hang + r;
  return `<line x1="${x}" y1="${y}" x2="${x}" y2="${cy - r}" stroke="#ffe29a" stroke-width="1.5"/>
    <rect x="${x - 3}" y="${cy - r - 4}" width="6" height="5" rx="1.5" fill="#c98a10"/>${ball(x, cy, r, colorIndex)}`;
}

function bow(x, y, scale, fill, stroke) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="${fill}" stroke="${stroke}" stroke-width="${1.6 / scale}" stroke-linejoin="round">
    <path d="M-4 4 L-19 36 L-9 30 L-1 12Z"/><path d="M4 4 L19 36 L9 30 L1 12Z"/>
    <path d="M0 0 C-10 -19 -36 -17 -31 0 C-36 15 -10 17 0 0Z"/><path d="M0 0 C10 -19 36 -17 31 0 C36 15 10 17 0 0Z"/>
    <rect x="-7" y="-7" width="14" height="14" rx="5"/>
  </g>`;
}

const LIGHTS = ["#ffd24a", "#fff3c4", "#7ee0a1", "#ffd24a", "#9fd8ff", "#ff9a9a"];
function light(x, y, i, r) {
  const c = LIGHTS[i % LIGHTS.length];
  return `<g class="tw" style="animation-delay:${((i * 0.37) % 2.2).toFixed(2)}s;animation-duration:${1.8 + (i % 3) * 0.5}s">
    <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r * 2.2}" fill="${c}" opacity=".3"/>
    <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${c}"/>
  </g>`;
}

/* Dây thông chạy ngang phía trên. Trả về { height, base, lights } */
export function buildGarland(vw) {
  const small = vw < 600;
  const top = small ? 10 : 14;
  const amp = small ? 16 : 30;
  const height = top + amp + (small ? 52 : 70);
  const swags = Math.max(2, Math.round(vw / (small ? 195 : 370)));
  const sw = vw / swags;
  const yAt = (x) => top + amp * Math.sin(Math.PI * ((((x / sw) % 1) + 1) % 1));
  const rnd = seeded(7);
  const pts = [];
  for (let x = -10; x <= vw + 10; x += 4) {
    const y = yAt(x);
    pts.push({ x, y, ang: Math.atan2(yAt(x + 1) - y, 1) });
  }
  let base = needles(pts, { per: small ? 3 : 4, len: small ? 15 : 21, band: small ? 10 : 14, width: small ? 2.2 : 2.6, rnd });
  for (let k = 0; k < swags; k++) {
    const mid = (k + 0.5) * sw;
    base += hangingBall(mid, yAt(mid) + 6, small ? 8 : 12, k, small ? 8 : 14);
    if (!small) {
      base += hangingBall(mid - sw * 0.25, yAt(mid - sw * 0.25) + 6, 8, k + 1, 8);
      base += hangingBall(mid + sw * 0.25, yAt(mid + sw * 0.25) + 6, 8, k + 2, 8);
    }
  }
  for (let k = 0; k <= swags; k++) base += bow(k * sw, top + 4, small ? 0.6 : 0.85, "#ffd24a", "#b97d0c");
  let lights = "";
  const gap = small ? 44 : 62;
  for (let x = gap / 2, i = 0; x < vw; x += gap, i++) lights += light(x, yAt(x) + 7, i, small ? 3.2 : 4.2);
  return { height, base, lights };
}

/* Vòng nguyệt quế ôm quanh vòng quay (viewBox -215..215). Trả về { base, lights } */
export function buildWreath() {
  const R = 184;
  const rnd = seeded(21);
  const pts = [];
  for (let d = 0; d < 360; d += 1.2) {
    const a = (d * Math.PI) / 180;
    pts.push({ x: Math.cos(a) * R, y: Math.sin(a) * R, ang: a + Math.PI / 2 });
  }
  const at = (deg, r) => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r];
  let base = `<circle r="${R}" fill="none" stroke="#082c1a" stroke-width="30"/>`;
  base += needles(pts, { per: 4, len: 25, band: 26, width: 3, rnd });
  [-150, -108, -66, -24, 24, 66, 150, 192].forEach((d, i) => {
    const [x, y] = at(d, R + (i % 2 ? -5 : 5));
    base += ball(x, y, 10, [0, 1, 3, 0, 1, 3, 0, 1][i]);
  });
  [-171, -129, -87, -45, 45, 108, 129, 171].forEach((d, i) => {
    const [x, y] = at(d, R + (i % 2 ? 6 : -6));
    [[-5.5, 3], [5.5, 3], [0, -5.5]].forEach(([dx, dy]) => {
      base += `<circle cx="${(x + dx).toFixed(1)}" cy="${(y + dy).toFixed(1)}" r="6.4" fill="#e23b44" stroke="#8f1620" stroke-width="1.2"/>
        <circle cx="${(x + dx - 1.8).toFixed(1)}" cy="${(y + dy - 2.2).toFixed(1)}" r="1.6" fill="#fff" opacity=".8"/>`;
    });
  });
  base += bow(0, R + 2, 1.6, "#e23b44", "#8f1620");
  let lights = "";
  for (let d = 108, i = 0; d < 436; d += 18, i++) {
    const [x, y] = at(d, R + (i % 2 ? 8 : -8));
    lights += light(x, y, i, 3.2);
  }
  return { base, lights };
}

function starPoints(cx, cy, R) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? R * 0.44 : R;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(" ");
}

/*
 * Cây thông lá kim (viewBox 0 0 300 420): thân, nhiều tầng cành rủ xuống, tuyết đọng trên cành.
 * decorated = true thì có thêm quả châu, đèn và ngôi sao.
 * Trả về { base, lights } — lights tách riêng để hiệu ứng nhấp nháy không vẽ lại cả cây.
 */
export function buildPineTree({ seed = 1, decorated = false, snow = 0.3 } = {}) {
  const rnd = seeded(seed);
  const cx = 150;
  const top = 44;
  const bottom = 350;
  const maxHalf = 128;
  const levels = 20;

  let base = `<rect x="139" y="338" width="22" height="78" rx="4" fill="#6b4226"/>
    <rect x="139" y="338" width="8" height="78" rx="4" fill="#4a2c18" opacity=".55"/>
    <path d="M150 50 L230 334 Q150 344 70 334Z" fill="#082c1a"/>`;
  let decor = "";
  let lights = "";
  let lightCount = 0;

  // vẽ từ tầng dưới lên để tầng trên phủ lên tầng dưới
  for (let i = levels - 1; i >= 0; i--) {
    const t = i / (levels - 1);
    const y0 = top + 12 + t * (bottom - top - 44);
    // mỗi 4 tầng cành xoè rộng dần rồi thu lại → dáng cây thông xếp tầng
    const tier = 0.8 + 0.2 * ((i % 4) / 3);
    const hw = (10 + Math.pow(t, 0.92) * maxHalf) * tier;
    const pts = [];
    let snowHTML = "";
    const branches = 3 + Math.round(t * 4);
    for (const side of [-1, 1]) {
      for (let b = 0; b < branches; b++) {
        const reach = hw * (b === 0 ? 1 : 0.45 + rnd() * 0.55);
        const ex = cx + side * reach;
        const ey = y0 + reach * (0.2 + rnd() * 0.2) + 4;
        const qx = cx + side * reach * 0.55;
        const qy = y0 - 2 - rnd() * 6;
        const n = Math.max(4, Math.round(reach / 6));
        for (let k = 1; k <= n; k++) {
          const u = k / n;
          const x = (1 - u) * (1 - u) * cx + 2 * (1 - u) * u * qx + u * u * ex;
          const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * qy + u * u * ey;
          const dx = 2 * (1 - u) * (qx - cx) + 2 * u * (ex - qx);
          const dy = 2 * (1 - u) * (qy - y0) + 2 * u * (ey - qy);
          const ang = Math.atan2(dy, dx);
          pts.push({ x, y, ang });
          // tuyết đọng thành mảng ở nửa ngoài của cành
          if (u > 0.45 && rnd() < snow * 0.55) {
            const rx = (5 + rnd() * 7) * (0.55 + t * 0.6);
            snowHTML += `<ellipse cx="${x.toFixed(1)}" cy="${(y - 3.5).toFixed(1)}" rx="${rx.toFixed(1)}" ry="${(rx * 0.42).toFixed(1)}" transform="rotate(${(side * 12 + (rnd() - 0.5) * 10).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="#fff" opacity=".95"/>`;
          }
          if (decorated && u > 0.2 && rnd() < 0.05) lights += light(x, y + 2, lightCount++, 2.4);
          if (decorated && i > 2 && u > 0.3 && u < 0.9 && rnd() < 0.022) {
            decor += ball(x, y + 5, 4.5 + rnd() * 2, 4 - Math.floor(rnd() * 5));
          }
        }
        if (decorated && i > 1 && b === 0) {
          decor += hangingBall(Number(ex.toFixed(1)), Number((ey + 1).toFixed(1)), 5 + rnd() * 2, 4 - Math.floor(rnd() * 5), 3);
        }
      }
    }
    // chùm lá phía trước che thân cây
    const front = 2 + Math.round(t * 5);
    for (let f = 0; f < front; f++) {
      const x = cx + (rnd() - 0.5) * hw * 0.7;
      const y = y0 + rnd() * 14;
      pts.push({ x, y, ang: Math.PI / 2 + (x - cx) * 0.012 + (rnd() - 0.5) * 0.5 });
      pts.push({ x: x + (rnd() - 0.5) * 6, y: y + 6, ang: Math.PI / 2 + (rnd() - 0.5) * 0.6 });
    }
    base += needles(pts, { per: 4, len: 10 + t * 7, band: 8, width: 2.2, rnd }) + snowHTML;
  }

  // ngọn cây
  const tip = [];
  for (let y = 30; y <= 62; y += 4) tip.push({ x: cx, y, ang: Math.PI / 2 });
  base += needles(tip, { per: 4, len: 9, band: 4, width: 2, rnd });
  base += `<ellipse cx="${cx}" cy="36" rx="5" ry="2.4" fill="#fff" opacity=".94"/>`;
  base += decor;

  if (decorated) {
    lights += `<polygon class="star" points="${starPoints(cx, 24, 21)}" fill="#ffd24a" stroke="#e09c14" stroke-width="1.5" stroke-linejoin="round"/>`;
  }
  return { base, lights };
}

// đường viền đồi tuyết phía trước (viewBox 0 0 1440 120) — cảnh 3D cũng dựa vào đường này để đặt vật thể
export const HILL_FRONT_PATH = "M0 84 C 220 40 420 96 660 66 S 1020 34 1220 72 S 1390 78 1440 60 V120 H0Z";
