import { useEffect, useRef, useState } from "react";
import { BRIGHT_STRIDE, STAR_TINTS, renderNightSky, sameView } from "../lib/galaxy.js";
import { reduceMotion } from "../lib/hooks.js";

/*
 * Trời đêm của giao diện Đêm tuyết (xem lib/galaxy.js):
 *   useNightSky — nhờ Web Worker tính ảnh trời / núi / sao sáng, tính lại khi đổi cỡ màn hình
 *   SkyImage    — Ngân Hà + sao li ti (canvas tĩnh)
 *   Twinkle     — sao sáng lấp lánh (~24 hình/giây; chế độ nhẹ / giảm chuyển động thì đứng yên)
 *   LandImage   — dãy núi tuyết xa (canvas tĩnh, nằm trên sao băng)
 */

export function useNightSky(lite) {
  const [night, setNight] = useState(null);

  useEffect(() => {
    let alive = true;
    let last = null; // yêu cầu mới nhất: kết quả của yêu cầu cũ hơn thì bỏ
    let seq = 0;
    let timer = 0;
    let worker = null;
    let mq = null;

    const accept = (r) => {
      if (!alive || !last || r.id !== last.id) return;
      setNight({ ...r, W: last.W, H: last.H, dpr: last.dpr });
    };
    // không có worker (hoặc worker lỗi): tính ngay trên luồng chính
    const direct = (msg) =>
      setTimeout(() => {
        if (alive && last === msg) accept({ id: msg.id, ...renderNightSky(msg.W, msg.H, msg) });
      }, 0);

    try {
      worker = new Worker(new URL("../lib/galaxy.worker.js", import.meta.url), { type: "module" });
      worker.onmessage = (e) => accept(e.data);
      worker.onerror = (e) => {
        e.preventDefault?.();
        worker?.terminate();
        worker = null;
        if (last) direct(last);
      };
    } catch {
      worker = null;
    }

    // độ nét đọc lại mỗi lần: kéo cửa sổ từ laptop sang máy chiếu thì vẽ lại đúng độ nét màn hình mới
    const request = () => {
      const view = { W: window.innerWidth, H: window.innerHeight, dpr: lite ? 1 : Math.min(window.devicePixelRatio || 1, 2) };
      if (!view.W || !view.H || sameView(last, view)) return;
      last = { id: ++seq, ...view, lite };
      if (worker) worker.postMessage(last);
      else direct(last);
    };
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(request, 250);
    };
    // đổi độ nét mà không đổi cỡ (thu phóng trình duyệt, đổi màn hình) không phải lúc nào cũng phát sự kiện resize
    const onDpr = () => {
      watchDpr();
      onResize();
    };
    const watchDpr = () => {
      mq?.removeEventListener("change", onDpr);
      mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      mq.addEventListener("change", onDpr);
    };
    request();
    window.addEventListener("resize", onResize);
    if (!lite) watchDpr();
    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      mq?.removeEventListener("change", onDpr);
      worker?.terminate();
    };
  }, [lite]);

  return night;
}

// đặt ảnh RGBA lên canvas đúng độ phân giải; dy: dòng bắt đầu (pixel thiết bị)
function usePutImage(ref, img, width, height, dy = 0) {
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !img) return;
    cv.width = width;
    cv.height = height;
    cv.getContext("2d").putImageData(new ImageData(img.data, img.width, img.height), 0, dy);
    cv.classList.add("is-ready");
  }, [ref, img, width, height, dy]);
}

export function SkyImage({ night }) {
  const ref = useRef(null);
  usePutImage(ref, night?.sky, night?.sky.width, night?.sky.height);
  return <canvas className="nightsky" ref={ref} />;
}

export function LandImage({ night }) {
  const ref = useRef(null);
  usePutImage(ref, night?.land, night?.sky.width, night?.sky.height, night?.land.y0);
  return <canvas className="nightland" ref={ref} />;
}

// sao sáng: lõi trắng nóng, quầng theo màu sao, 4 tia nhiễu xạ mảnh
function starSprite(rgb) {
  const S = 64;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  const img = g.createImageData(S, S);
  const d = img.data;
  const spike = (a, b) => Math.exp(-((a / 0.014) ** 2)) * Math.max(0, 1 - Math.abs(b)) ** 3;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x + 0.5 - S / 2) / (S / 2);
      const dy = (y + 0.5 - S / 2) / (S / 2);
      const r = Math.hypot(dx, dy);
      const core = Math.exp(-((r / 0.1) ** 2));
      const halo = 0.6 * Math.exp(-((r / 0.25) ** 2)) + 0.14 * Math.exp(-r * 4.2);
      const rays = 0.6 * (spike(dy, dx) + spike(dx, dy));
      const a = Math.min(1, core + halo + rays);
      const w = (core + rays * 0.4) / (core + halo + rays || 1); // lõi và tia trắng hơn, quầng mang màu sao
      const i = (y * S + x) * 4;
      for (let c = 0; c < 3; c++) d[i + c] = 255 * w + rgb[c] * (1 - w);
      d[i + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0);
  return cv;
}

export function Twinkle({ night, lite }) {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || !night) return undefined;
    const { bright: B, W, H, dpr } = night;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const c = cv.getContext("2d");
    const sprites = STAR_TINTS.map((s) => starSprite(s.split(",").map(Number)));
    const still = lite || reduceMotion;
    let raf = 0;
    let prev = 0;

    const draw = (t) => {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      for (let i = 0; i < B.length; i += BRIGHT_STRIDE) {
        const x = B[i];
        const y = B[i + 1];
        const ph = B[i + 5];
        // lấp lánh không đều; sao gần chân trời lấp lánh mạnh hơn (đi qua nhiều không khí hơn)
        const amp = 0.16 + 0.42 * (y / H);
        const tw = still
          ? 1
          : 1 - amp * (0.5 + 0.5 * Math.sin(t * (1.1 + (ph % 1.3)) + ph)) * (0.55 + 0.45 * Math.sin(t * (2.7 + (ph % 0.9)) + ph * 2.3));
        const z = B[i + 2] * (0.86 + 0.14 * tw);
        c.globalAlpha = B[i + 3] * tw;
        c.drawImage(sprites[B[i + 4]], x - z / 2, y - z / 2, z, z);
      }
      c.globalAlpha = 1;
    };
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (now - prev < 40) return; // ~24 hình/giây là đủ cho sao lấp lánh
      prev = now;
      draw(now / 1000);
    };

    draw(0);
    cv.classList.add("is-ready");
    if (!still) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [night, lite]);

  return <canvas className="twinkle" ref={ref} />;
}
