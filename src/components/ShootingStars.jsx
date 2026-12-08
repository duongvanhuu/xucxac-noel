import { useEffect, useRef } from "react";
import { reduceMotion } from "../lib/hooks.js";

/*
 * Mưa sao băng vẽ trên canvas, nằm trong lớp bầu trời (sau cây và vòng quay).
 * - Đuôi sao vẽ sẵn một lần thành ảnh nhiều lớp (lõi trắng nóng, quầng vàng, sương sáng),
 *   thon dần và mềm mép; đầu sao có quầng và tia sáng 4 cánh lấp lánh; rắc bụi sao hình ngôi sao nhỏ.
 * - Ba cỡ: sao nhỏ xa (nhiều, vụt nhanh), sao vừa, sao lớn (hiếm, bay chậm, loé sáng khi tắt).
 * - Cứ 0,2–0,6 giây một vệt, hay có chùm 2–4 vệt, và khoảng 9–14 giây lại có một đợt mưa sao băng
 *   6–9 vệt bay cùng hướng.
 */

// màu: [lõi, quầng, sương]
const PALETTES = {
  warm: [
    [255, 253, 246],
    [255, 214, 140],
    [255, 170, 96],
  ],
  cool: [
    [250, 252, 255],
    [190, 220, 255],
    [140, 180, 255],
  ],
};

// đuôi sao: ảnh ngang, đầu ở mép phải; mỗi điểm cộng ba lớp phân bố Gauss theo chiều dọc
function tailSprite([core, glow, haze]) {
  const TW = 512;
  const TH = 64;
  const cv = document.createElement("canvas");
  cv.width = TW;
  cv.height = TH;
  const g = cv.getContext("2d");
  const img = g.createImageData(TW, TH);
  const d = img.data;
  for (let x = 0; x < TW; x++) {
    const u = x / (TW - 1); // 0 = cuối đuôi, 1 = đầu sao
    const th = 0.06 + 0.94 * Math.pow(u, 1.6); // độ dày tương đối
    // lớp sáng mạnh dần về phía đầu, mờ hẳn trước khi tới cuối đuôi
    const kCore = Math.pow(u, 3.2);
    const kGlow = Math.pow(u, 2.2) * 0.5;
    const kHaze = Math.pow(u, 1.4) * 0.2;
    const tip = Math.min(1, (1 - u) * 60 + 0.25); // mép đầu tròn, không cụt
    for (let y = 0; y < TH; y++) {
      const v = (y + 0.5 - TH / 2) / (TH / 2);
      const a1 = kCore * Math.exp(-((v / (th * 0.11)) ** 2));
      const a2 = kGlow * Math.exp(-((v / (th * 0.38)) ** 2));
      const a3 = kHaze * Math.exp(-((v / (th * 0.9)) ** 2));
      const a = Math.min(1, (a1 + a2 + a3) * tip);
      const s = a1 + a2 + a3 || 1;
      const i = (y * TW + x) * 4;
      for (let c = 0; c < 3; c++) d[i + c] = (core[c] * a1 + glow[c] * a2 + haze[c] * a3) / s;
      d[i + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0);
  return cv;
}

// đầu sao: quầng tròn + tia sáng 4 cánh (và 4 cánh chéo ngắn hơn)
function headSprite([core, glow]) {
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  const img = g.createImageData(S, S);
  const d = img.data;
  const ray = (a, b) => Math.exp(-((a / 0.018) ** 2)) * Math.max(0, 1 - Math.abs(b)) ** 2.4;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x + 0.5 - S / 2) / (S / 2);
      const dy = (y + 0.5 - S / 2) / (S / 2);
      const r = Math.hypot(dx, dy);
      const hot = Math.exp(-((r / 0.07) ** 2));
      const bloom = Math.exp(-((r / 0.3) ** 2)) * 0.55 + Math.exp(-r * 5) * 0.25;
      const qx = (dx + dy) * Math.SQRT1_2;
      const qy = (dx - dy) * Math.SQRT1_2;
      const rays = ray(dy, dx) + ray(dx, dy) + 0.45 * (ray(qy, qx * 1.6) + ray(qx, qy * 1.6));
      const a1 = Math.min(1, hot + rays * 0.9);
      const a2 = bloom;
      const a = Math.min(1, a1 + a2);
      const s = a1 + a2 || 1;
      const i = (y * S + x) * 4;
      for (let c = 0; c < 3; c++) d[i + c] = (core[c] * a1 + glow[c] * a2) / s;
      d[i + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0);
  return cv;
}

// bụi sao: ngôi sao 4 cánh nhỏ
function glintSprite() {
  const S = 32;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  const img = g.createImageData(S, S);
  const d = img.data;
  const ray = (a, b) => Math.exp(-((a / 0.07) ** 2)) * Math.max(0, 1 - Math.abs(b)) ** 2;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x + 0.5 - S / 2) / (S / 2);
      const dy = (y + 0.5 - S / 2) / (S / 2);
      const r = Math.hypot(dx, dy);
      const a = Math.min(1, Math.exp(-((r / 0.16) ** 2)) + ray(dx, dy) + ray(dy, dx) + Math.exp(-r * 4) * 0.3);
      const i = (y * S + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = 255;
      d[i + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0);
  return cv;
}

const TIERS = [
  // p: tỉ lệ; len: độ dài đuôi; h: bề dày ảnh đuôi; head: cỡ đầu sao; dust: số hạt bụi mỗi giây
  { p: 0.58, len: [90, 170], h: [9, 13], head: [16, 24], speed: [950, 1450], life: [0.4, 0.65], alpha: [0.55, 0.85], dust: 10 },
  { p: 0.34, len: [200, 340], h: [16, 22], head: [30, 42], speed: [700, 1050], life: [0.75, 1.15], alpha: [0.9, 1], dust: 26 },
  { p: 0.08, len: [380, 540], h: [26, 34], head: [52, 70], speed: [520, 720], life: [1.4, 1.9], alpha: [1, 1], dust: 48, flash: true },
];

// lite: chế độ đồ hoạ nhẹ — độ nét 1x, sao băng thưa hơn
export default function ShootingStars({ lite = false }) {
  const ref = useRef(null);

  useEffect(() => {
    if (reduceMotion) return undefined;
    const cv = ref.current;
    const c = cv.getContext("2d");
    const art = {
      warm: { tail: tailSprite(PALETTES.warm), head: headSprite(PALETTES.warm) },
      cool: { tail: tailSprite(PALETTES.cool), head: headSprite(PALETTES.cool) },
    };
    const glint = glintSprite();
    const meteors = [];
    const dust = [];
    const flashes = [];
    const timers = new Set();
    let W = 0;
    let H = 0;
    let dpr = 1;
    let scale = 1;
    let raf = 0;
    let last = 0;
    let alive = true;
    const rand = (a, b) => a + Math.random() * (b - a);
    const later = (fn, ms) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        if (alive) fn();
      }, ms);
      timers.add(id);
    };

    const resize = () => {
      dpr = lite ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.floor(W * dpr);
      cv.height = Math.floor(H * dpr);
      scale = Math.max(0.55, Math.min(1.25, W / 1440));
    };

    // bias > 0 nghiêng về sao lớn hơn
    const pickTier = (bias = 0) => {
      let r = bias + Math.random() * (1 - bias);
      for (const t of TIERS) {
        if (r < t.p) return t;
        r -= t.p;
      }
      return TIERS[TIERS.length - 1];
    };

    // hướng bay: 72% chéo xuống bên trái, còn lại chéo xuống bên phải (độ, trục y hướng xuống)
    const randomAngle = () => (Math.random() < 0.72 ? rand(142, 166) : rand(14, 38));

    const tick = (now) => {
      const t = now / 1000;
      const dt = last ? Math.min(0.05, t - last) : 0.016;
      last = t;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      c.globalCompositeOperation = "lighter";

      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.t += dt;
        m.x += m.dx * m.speed * dt;
        m.y += m.dy * m.speed * dt;
        const k = m.t / m.life;
        if (k >= 1) {
          if (m.flash) flashes.push({ x: m.x, y: m.y, t: 0, size: m.head * 1.8, art: m.art });
          meteors.splice(i, 1);
          continue;
        }
        // hiện nhanh, giữ sáng, tắt dần ở 40% cuối
        const a = m.alpha * Math.min(1, m.t / 0.1) * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1);
        const L = Math.min(m.len, m.speed * m.t + m.h);
        const ca = Math.cos(m.ang);
        const sa = Math.sin(m.ang);
        c.globalAlpha = a;
        c.setTransform(dpr * ca, dpr * sa, -dpr * sa, dpr * ca, dpr * m.x, dpr * m.y);
        c.drawImage(m.art.tail, -L, -m.h / 2, L + m.h * 0.15, m.h);
        // đầu sao lấp lánh, tia sáng xoay nhẹ
        const hs = m.head * (0.85 + 0.15 * Math.sin(m.t * 30 + m.spin * 7));
        const rot = m.spin + m.t * 1.5;
        const cr = Math.cos(rot);
        const sr = Math.sin(rot);
        c.setTransform(dpr * cr, dpr * sr, -dpr * sr, dpr * cr, dpr * m.x, dpr * m.y);
        c.drawImage(m.art.head, -hs / 2, -hs / 2, hs, hs);
        // rắc bụi sao
        m.dustAcc += dt * m.dustRate;
        while (m.dustAcc >= 1) {
          m.dustAcc -= 1;
          const back = rand(0, Math.min(L, 60));
          dust.push({
            x: m.x - m.dx * back + rand(-3, 3),
            y: m.y - m.dy * back + rand(-3, 3),
            vx: m.dx * m.speed * 0.04 + rand(-10, 10),
            vy: m.dy * m.speed * 0.04 + rand(0, 16),
            t: 0,
            life: rand(0.5, 1.1),
            size: rand(4, 9) * Math.max(0.75, scale) * (m.flash ? 1.3 : 1),
            a,
            ph: rand(0, 6.28),
            img: Math.random() < 0.5 ? m.art.head : glint,
          });
        }
      }

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let i = dust.length - 1; i >= 0; i--) {
        const s = dust[i];
        s.t += dt;
        if (s.t >= s.life) {
          dust.splice(i, 1);
          continue;
        }
        s.vy += 30 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const f = 1 - s.t / s.life;
        const tw = 0.55 + 0.45 * Math.sin(s.t * 22 + s.ph);
        c.globalAlpha = Math.max(0, f * tw * s.a);
        const z = s.size * (0.5 + 0.5 * f);
        c.drawImage(s.img, s.x - z / 2, s.y - z / 2, z, z);
      }

      // loé sáng khi sao lớn tắt
      for (let i = flashes.length - 1; i >= 0; i--) {
        const fl = flashes[i];
        fl.t += dt;
        const k = fl.t / 0.45;
        if (k >= 1) {
          flashes.splice(i, 1);
          continue;
        }
        const z = fl.size * (0.6 + k * 1.2);
        c.globalAlpha = (1 - k) * (1 - k);
        c.drawImage(fl.art.head, fl.x - z / 2, fl.y - z / 2, z, z);
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";

      if (meteors.length || dust.length || flashes.length) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
        c.clearRect(0, 0, W, H);
      }
    };

    const spawn = (opts = {}) => {
      const tier = opts.tier || pickTier();
      const deg = opts.angle ?? randomAngle();
      const toLeft = deg > 90;
      const ang = (deg * Math.PI) / 180;
      let x = opts.x;
      let y = opts.y;
      if (x == null) {
        // phần lớn ở hai khoảng trời trống bên trái và bên phải vòng quay
        const r = Math.random();
        if (r < 0.4) {
          x = rand(0.6, 1.05) * W;
          y = rand(0.02, 0.52) * H;
        } else if (r < 0.8) {
          x = rand(0.08, 0.44) * W;
          y = rand(0.03, 0.45) * H;
        } else {
          x = rand(0, 1) * W;
          y = rand(0, 0.28) * H;
        }
        if (!toLeft) x -= 0.2 * W;
      }
      const big = tier === TIERS[2];
      meteors.push({
        x,
        y,
        dx: Math.cos(ang),
        dy: Math.sin(ang),
        ang,
        speed: rand(...tier.speed) * scale,
        t: 0,
        life: rand(...tier.life),
        len: rand(...tier.len) * scale,
        h: rand(...tier.h) * Math.max(0.75, scale),
        head: rand(...tier.head) * Math.max(0.75, scale),
        alpha: rand(...tier.alpha),
        art: Math.random() < (big ? 0.8 : 0.62) ? art.warm : art.cool,
        dustRate: tier.dust,
        dustAcc: 0,
        flash: !!tier.flash,
        spin: rand(0, Math.PI),
      });
      if (!raf) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };

    // nhịp thường: một vệt, đôi khi một chùm nhỏ
    const scheduleNext = () => {
      later(() => {
        spawn();
        if (Math.random() < 0.3) {
          const n = 1 + Math.floor(Math.random() * 3);
          for (let k = 1; k <= n; k++) later(spawn, k * rand(90, 260));
        }
        scheduleNext();
      }, rand(0.2, 0.6) * (lite ? 2000 : 1000));
    };
    // đợt mưa sao băng: 6–9 vệt cùng một hướng, toả từ một vùng trời
    const scheduleShower = (delay) => {
      later(() => {
        const deg = randomAngle();
        const toLeft = deg > 90;
        const cx = (toLeft ? rand(0.55, 0.95) : rand(0.05, 0.45)) * W;
        const cy = rand(0.04, 0.25) * H;
        const n = 6 + Math.floor(Math.random() * 4);
        for (let k = 0; k < n; k++) {
          later(
            () =>
              spawn({
                angle: deg + rand(-4, 4),
                x: cx + rand(-0.22, 0.22) * W,
                y: cy + rand(-0.06, 0.16) * H,
                tier: pickTier(k === 0 ? 0.6 : 0),
              }),
            k * rand(110, 220)
          );
        }
        scheduleShower(rand(9, 14) * (lite ? 2000 : 1000));
      }, delay);
    };

    resize();
    window.addEventListener("resize", resize);
    later(scheduleNext, 600);
    scheduleShower(rand(4, 6) * 1000);
    return () => {
      alive = false;
      timers.forEach((id) => window.clearTimeout(id));
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [lite]);

  return <canvas ref={ref} className="meteors" aria-hidden="true" />;
}
