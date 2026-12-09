import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { reduceMotion } from "../lib/hooks.js";

// pháo giấy hai mặt: [mặt sáng, mặt tối] — lật qua lại nên thấy hai màu xen kẽ như giấy kim tuyến thật
const CONF_COLORS = [
  ["#ffd768", "#b8860b"],
  ["#ff5a63", "#a3141f"],
  ["#34c174", "#136b3a"],
  ["#fffaf0", "#d8ccb0"],
  ["#ffe9a8", "#c9962a"],
  ["#eef3fb", "#97a3b6"],
];
const rand = (a, b) => a + Math.random() * (b - a);

// một mảnh pháo giấy: paper (giấy chữ nhật), ribbon (dây xoắn), sequin (kim sa tròn), star (sao vàng)
function piece(x, y, ang, speed) {
  const r = Math.random();
  const kind = r < 0.07 ? "ribbon" : r < 0.2 ? "sequin" : r < 0.27 ? "star" : "paper";
  const color = kind === "sequin" || kind === "star" ? CONF_COLORS[Math.random() < 0.7 ? 0 : 4] : CONF_COLORS[Math.floor(Math.random() * CONF_COLORS.length)];
  return {
    kind, x, y, color,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    w: kind === "ribbon" ? rand(26, 44) : kind === "sequin" ? rand(3, 4.6) : rand(6, 10),
    h: rand(9, 15),
    rot: Math.random() * Math.PI * 2,
    vr: rand(-0.16, 0.16),
    flip: Math.random() * Math.PI * 2,
    vflip: rand(0.09, 0.24),
    phase: Math.random() * Math.PI * 2,
    sway: rand(0.4, 1.3),
    term: kind === "sequin" ? rand(3.4, 4.6) : rand(1.5, 2.9), // tốc độ rơi tối đa (px/khung): giấy rơi chậm, kim sa rơi nhanh hơn
    life: 0,
    max: rand(380, 470),
  };
}

/* Tuyết rơi + pháo giấy trên một canvas phủ toàn màn hình.
   ref.celebrate({ rect, pointer }) — hai ống pháo hai bên chân vòng quay bắn chéo vào giữa + chùm nổ ở kim chỉ.
   ref.burst(x, y) — một chùm nổ tại một điểm.
   lite: chế độ đồ hoạ nhẹ — độ nét 1x, ít bông tuyết và pháo giấy hơn.
   minimal: đồ hoạ Siêu nhẹ — không tuyết rơi, pháo giấy ít hơn nữa; canvas chỉ chạy lúc đang có pháo giấy. */
const SnowCanvas = forwardRef(function SnowCanvas({ lite = false, minimal = false }, ref) {
  const canvasRef = useRef(null);
  const confetti = useRef([]);
  const wake = useRef(() => {}); // chạy lại vòng vẽ nếu đang nghỉ

  useImperativeHandle(ref, () => {
    const burst = (x, y, count = minimal ? 16 : lite ? 24 : 46) => {
      if (reduceMotion) return;
      for (let i = 0; i < count; i++) confetti.current.push(piece(x, y, Math.random() * Math.PI * 2, rand(3, 10)));
      wake.current();
    };
    return {
      burst,
      celebrate({ rect, pointer }) {
        if (reduceMotion) return;
        const per = minimal ? 24 : lite ? 36 : 72;
        const y = rect.bottom - rect.height * 0.06;
        const power = Math.min(1.4, Math.max(0.6, rect.height / 600)); // vòng quay to thì bắn mạnh hơn
        // ống trái bắn lên chéo sang phải, ống phải đối xứng
        for (const side of [-1, 1]) {
          const x = side < 0 ? rect.left + rect.width * 0.1 : rect.right - rect.width * 0.1;
          for (let i = 0; i < per; i++) {
            const ang = -Math.PI / 2 - side * rand(0.1, 0.46);
            confetti.current.push(piece(x + rand(-8, 8), y + rand(-8, 8), ang, rand(16, 29) * power));
          }
        }
        burst(pointer.x, pointer.y);
      },
    };
  });
  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas.getContext("2d");
    const flakes = [];
    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    const TAU = Math.PI * 2;

    // vẽ sẵn các hình bông tuyết ra canvas phụ, mỗi khung hình chỉ việc dán ảnh (nhanh hơn vẽ nét)
    const sprite = (size, draw) => {
      const cv = document.createElement("canvas");
      cv.width = cv.height = size;
      draw(cv.getContext("2d"), size);
      return cv;
    };
    const radial = (stops) => (g, s) => {
      const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      stops.forEach(([at, col]) => gr.addColorStop(at, col));
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
    };
    // hạt tuyết mềm: lõi trắng, viền toả mờ
    const dot = sprite(
      64,
      radial([
        [0, "rgba(255,255,255,1)"],
        [0.3, "rgba(255,255,255,0.9)"],
        [0.62, "rgba(232,241,255,0.28)"],
        [1, "rgba(232,241,255,0)"],
      ])
    );
    // bông tuyết sát ống kính: tròn to, nhoè như bokeh
    const bokeh = sprite(
      128,
      radial([
        [0, "rgba(255,255,255,0.5)"],
        [0.5, "rgba(255,255,255,0.42)"],
        [0.74, "rgba(244,248,255,0.2)"],
        [1, "rgba(244,248,255,0)"],
      ])
    );
    // tinh thể tuyết 6 cánh, 3 kiểu: hình sao phân nhánh, đĩa lục giác, lông vũ
    const crystal = (type) =>
      sprite(112, (g, s) => {
        const R = s * 0.36;
        const arms = (glow) => {
          g.save();
          g.translate(s / 2, s / 2);
          g.strokeStyle = "#ffffff";
          g.fillStyle = "#ffffff";
          g.lineCap = "round";
          g.lineJoin = "round";
          g.shadowColor = glow ? "rgba(185,215,255,0.95)" : "transparent";
          g.shadowBlur = glow ? s * 0.09 : 0;
          const br =
            type === 0
              ? [[0.34, 0.34], [0.56, 0.27], [0.76, 0.17]]
              : type === 1
                ? [[0.66, 0.22]]
                : [[0.22, 0.15], [0.36, 0.21], [0.5, 0.2], [0.64, 0.16], [0.78, 0.11], [0.9, 0.06]];
          for (let k = 0; k < 6; k++) {
            g.lineWidth = s * (type === 1 ? 0.04 : 0.033);
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(0, -R);
            for (const [at, len] of br) {
              g.moveTo(0, -R * at);
              g.lineTo(R * len * 0.87, -R * (at + len * 0.5));
              g.moveTo(0, -R * at);
              g.lineTo(-R * len * 0.87, -R * (at + len * 0.5));
            }
            g.stroke();
            if (type !== 2) {
              g.beginPath();
              g.arc(0, -R, s * (type === 1 ? 0.03 : 0.022), 0, TAU);
              g.fill();
            }
            g.rotate(Math.PI / 3);
          }
          // tâm lục giác
          const hr = type === 1 ? R * 0.34 : R * 0.13;
          g.beginPath();
          for (let k = 0; k < 6; k++) g.lineTo(Math.cos((k * Math.PI) / 3) * hr, Math.sin((k * Math.PI) / 3) * hr);
          g.closePath();
          g.lineWidth = s * 0.03;
          g.globalAlpha = type === 1 ? 0.35 : 1;
          g.fill();
          g.globalAlpha = 1;
          g.stroke();
          g.restore();
        };
        arms(true);
        arms(false);
      });
    const crystals = [crystal(0), crystal(1), crystal(2)];

    // mỗi bông có một "độ sâu": xa thì nhỏ, mờ, rơi chậm; gần thì to, nhoè, rơi nhanh và trôi theo gió nhiều hơn
    const KINDS = [
      { kind: "far", p: 0.44 },
      { kind: "mid", p: 0.38 },
      { kind: "crystal", p: 0.12 },
      { kind: "bokeh", p: 0.06 },
    ];
    const pickKind = (i, n) => {
      let acc = 0;
      const f = (i + 0.5) / n;
      for (const k of KINDS) {
        acc += k.p;
        if (f <= acc) return k.kind;
      }
      return "far";
    };
    const spawn = (f, anywhere) => {
      const k = f.kind;
      f.x = rand(-0.05, 1.05) * W;
      f.y = anywhere ? Math.random() * H : rand(-60, -10);
      f.phase = Math.random() * TAU;
      f.rot = Math.random() * TAU;
      f.tumble = Math.random() * TAU;
      if (k === "far") {
        f.z = rand(0.05, 0.35);
        f.size = rand(2.6, 4.6);
        f.vy = rand(16, 30);
        f.a = rand(0.45, 0.7);
        f.swayAmp = rand(4, 10);
        f.swayF = rand(0.4, 0.9);
      } else if (k === "mid") {
        f.z = rand(0.4, 0.75);
        f.size = rand(5, 9.5);
        f.vy = rand(34, 62);
        f.a = rand(0.7, 0.95);
        f.swayAmp = rand(8, 18);
        f.swayF = rand(0.3, 0.8);
      } else if (k === "crystal") {
        f.z = rand(0.6, 0.88);
        f.size = rand(18, 32);
        f.vy = rand(38, 64);
        f.a = rand(0.75, 0.95);
        f.swayAmp = rand(12, 26);
        f.swayF = rand(0.25, 0.6);
        f.vr = rand(-0.7, 0.7);
        f.vt = rand(0.5, 1.4);
        f.img = crystals[Math.floor(Math.random() * crystals.length)];
      } else {
        f.z = rand(0.95, 1);
        f.size = rand(22, 40);
        f.vy = rand(80, 130);
        f.a = rand(0.22, 0.4);
        f.swayAmp = rand(20, 40);
        f.swayF = rand(0.2, 0.45);
      }
      return f;
    };

    const resize = () => {
      dpr = lite ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target =
        reduceMotion || minimal ? 0 : Math.round(lite ? Math.min(120, (W * H) / 12000) : Math.min(260, (W * H) / 6000));
      flakes.length = 0;
      for (let i = 0; i < target; i++) flakes.push(spawn({ kind: pickKind(i, target) }, true));
    };

    // gió: nền nhẹ thổi sang phải, thỉnh thoảng có cơn gió giật
    const windAt = (t) => {
      const gust = Math.pow(Math.max(0, Math.sin(t * 0.11 + 1.3)), 6) * 70 + Math.pow(Math.max(0, Math.sin(t * 0.07 + 4)), 8) * -40;
      return 12 + Math.sin(t * 0.23) * 8 + gust;
    };

    const drawSnow = (t, dt) => {
      const wind = windAt(t);
      for (const f of flakes) {
        const sway = Math.cos(t * f.swayF + f.phase) * f.swayAmp;
        f.x += (wind * (0.25 + f.z) + sway) * dt;
        f.y += f.vy * dt;
        if (f.y > H + f.size + 10) spawn(f, false);
        if (f.x > W + 40) f.x -= W + 80;
        else if (f.x < -40) f.x += W + 80;
        if (f.kind === "crystal") {
          f.rot += f.vr * dt;
          f.tumble += f.vt * dt;
          // lật nghiêng: co bề ngang theo cos, cộng chút lấp lánh khi bông xoay ra mặt
          const sx = 0.35 + 0.65 * Math.abs(Math.cos(f.tumble));
          const flash = Math.pow(Math.max(0, Math.cos(f.tumble)), 24);
          const cr = Math.cos(f.rot);
          const sr = Math.sin(f.rot);
          c.setTransform(dpr * cr * sx, dpr * sr * sx, -dpr * sr, dpr * cr, dpr * f.x, dpr * f.y);
          c.globalAlpha = f.a * (0.85 + 0.15 * sx);
          c.drawImage(f.img, -f.size / 2, -f.size / 2, f.size, f.size);
          if (flash > 0.05) {
            c.setTransform(dpr, 0, 0, dpr, 0, 0);
            c.globalAlpha = flash * 0.8;
            const d = f.size * 1.3;
            c.drawImage(dot, f.x - d / 2, f.y - d / 2, d, d);
          }
          c.setTransform(dpr, 0, 0, dpr, 0, 0);
        } else {
          c.globalAlpha = f.a;
          const img = f.kind === "bokeh" ? bokeh : dot;
          c.drawImage(img, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
        }
      }
    };

    const drawStar = (x, y, r) => {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 ? r * 0.45 : r;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
    };

    // pháo giấy: lực cản không khí tăng theo tốc độ (bung mạnh rồi khựng lại), rơi chậm, đung đưa, lật hai mặt
    const drawConfetti = (dt) => {
      const k = dt * 60;
      const list = confetti.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.life += k;
        p.vy += 0.26 * k;
        const sp = Math.hypot(p.vx, p.vy);
        const drag = Math.pow(1 - Math.min(0.08, 0.004 + sp * 0.0016), k);
        p.vx *= drag;
        p.vy *= drag;
        if (p.vy > p.term) p.vy += (p.term - p.vy) * 0.2 * k;
        const falling = p.vy > 0.5;
        p.x += (p.vx + (falling ? Math.sin(p.life * 0.07 + p.phase) * p.sway : 0)) * k;
        p.y += p.vy * k;
        p.rot += p.vr * k;
        p.flip += p.vflip * k;
        if (p.y > H + 40 || p.life > p.max) {
          list.splice(i, 1);
          continue;
        }
        const fadeOut = Math.min(1, (p.max - p.life) / 60);
        const face = Math.cos(p.flip);
        c.globalAlpha = Math.max(0, fadeOut);
        if (p.kind === "star") {
          c.fillStyle = p.color[face > 0 ? 0 : 1];
          drawStar(p.x, p.y, p.w);
        } else if (p.kind === "sequin") {
          const sx = Math.abs(face);
          c.fillStyle = p.color[0];
          c.beginPath();
          c.ellipse(p.x, p.y, Math.max(0.6, p.w * sx), p.w, p.rot, 0, Math.PI * 2);
          c.fill();
          if (sx > 0.93) { // kim sa xoay ra mặt thì loé sáng
            c.globalAlpha = fadeOut * (sx - 0.93) * 12;
            c.fillStyle = "#fffdf0";
            c.beginPath();
            c.arc(p.x, p.y, p.w * 1.4, 0, Math.PI * 2);
            c.fill();
          }
        } else if (p.kind === "ribbon") {
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.rot);
          c.strokeStyle = p.color[face > 0 ? 0 : 1];
          c.lineWidth = 2.6;
          c.lineCap = "round";
          c.beginPath();
          const L = p.w;
          c.moveTo(-L / 2, 0);
          for (let s = 1; s <= 4; s++) {
            const x1 = -L / 2 + (L * (s - 0.5)) / 4;
            const x2 = -L / 2 + (L * s) / 4;
            c.quadraticCurveTo(x1, Math.sin(p.flip + s * 1.7) * 6, x2, 0);
          }
          c.stroke();
          c.restore();
        } else {
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.rot);
          c.fillStyle = p.color[face > 0 ? 0 : 1];
          const hh = p.h * Math.max(0.08, Math.abs(face));
          c.fillRect(-p.w / 2, -hh / 2, p.w, hh);
          c.restore();
        }
      }
      c.globalAlpha = 1;
    };

    const tick = (now) => {
      const t = now / 1000;
      const dt = last ? Math.min(0.05, t - last) : 0.016;
      last = t;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      drawSnow(t, dt);
      if (confetti.current.length) drawConfetti(dt);
      c.globalAlpha = 1;
      // không tuyết rơi (Siêu nhẹ) và pháo giấy đã rơi hết: khung vừa xoá trắng là khung cuối, nghỉ tới lượt trúng sau
      if (!flakes.length && !confetti.current.length) {
        raf = 0;
        last = 0;
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    const run = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener("resize", resize);
    wake.current = run;
    run();
    return () => {
      wake.current = () => {};
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [lite, minimal]);

  return <canvas id="sky" ref={canvasRef} aria-hidden="true" />;
});

export default SnowCanvas;
