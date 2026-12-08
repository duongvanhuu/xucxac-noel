import { useEffect, useRef, useState } from "react";
import { BRIGHT_STRIDE, TINT_RGB, renderNightSky, sameView, skyDpr } from "../lib/galaxy.js";
import { reduceMotion } from "../lib/hooks.js";
import { createSkyJobs } from "../lib/skyjob.js";

/*
 * Trời đêm của giao diện Đêm tuyết (xem lib/galaxy.js):
 *   useNightSky — nhờ Web Worker tính ảnh trời / núi / sao sáng (lib/skyjob.js điều phối), vẽ thẳng lên hai canvas
 *                 trời và núi rồi bỏ bộ đệm điểm ảnh; tính lại khi đổi cỡ hoặc đổi độ nét màn hình
 *   Twinkle     — sao sáng lấp lánh (~24 hình/giây; chế độ nhẹ / giảm chuyển động thì đứng yên)
 */

// đặt ảnh RGBA lên canvas, đúng độ phân giải của ảnh
function put(cv, img) {
  if (!cv || !img.width || !img.height) return;
  cv.width = img.width;
  cv.height = img.height;
  cv.getContext("2d").putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  cv.classList.add("is-ready");
}

// skyRef / landRef: canvas Ngân Hà + sao li ti, và canvas núi (chỉ cao bằng phần núi, neo ở đáy màn hình)
export function useNightSky(lite, skyRef, landRef) {
  const [night, setNight] = useState(null); // chỉ giữ phần nhẹ: sao sáng + kích thước

  useEffect(() => {
    let timer = 0;
    let mq = null;
    let last = null;

    const jobs = createSkyJobs({
      makeWorker: () => new Worker(new URL("../lib/galaxy.worker.js", import.meta.url), { type: "module" }),
      compute: (msg) => renderNightSky(msg.W, msg.H, msg),
      onResult: (r, msg) => {
        put(skyRef.current, r.sky);
        const land = landRef.current;
        if (land) {
          put(land, r.land);
          land.style.height = `${(r.land.height / r.sky.height) * 100}%`;
        }
        setNight({ bright: r.bright, W: msg.W, H: msg.H, dpr: msg.dpr });
      },
    });

    // đo phần nhìn thấy (không tính thanh cuộn, giống hộp .sky); độ nét đọc lại mỗi lần:
    // kéo cửa sổ từ laptop sang máy chiếu thì vẽ lại đúng độ nét màn hình mới
    const request = () => {
      const W = document.documentElement.clientWidth;
      const H = document.documentElement.clientHeight;
      const view = { W, H, dpr: skyDpr(W, H, window.devicePixelRatio, lite) };
      if (!W || !H || sameView(last, view)) return;
      last = view;
      jobs.request({ ...view, lite });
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
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      mq?.removeEventListener("change", onDpr);
      jobs.dispose();
    };
  }, [lite, skyRef, landRef]);

  return night;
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
    const sprites = TINT_RGB.map(starSprite);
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
