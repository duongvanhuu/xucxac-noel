import { useEffect, useRef } from "react";
import config from "../config.js";
import { HILL_FRONT_PATH } from "../lib/pine.js";

/* Cảnh trang trí 3D (WebGL): nền tuyết, cây thông, quà, xe tuần lộc… đều dựng trong canvas.
   Three.js được tải riêng (dynamic import) để trang hiện lên nhanh.
   Nếu máy không chạy được WebGL hoặc mất context thì gọi onFail để App dùng bản trang trí SVG. */
export default function Scene3D({ onFail, quality = "high" }) {
  const canvas = useRef(null);

  useEffect(() => {
    const el = canvas.current;
    let scene = null;
    let cancelled = false;
    const fail = (err) => {
      if (cancelled) return;
      console.warn("Không chạy được cảnh 3D, chuyển sang trang trí SVG.", err);
      onFail?.();
    };
    import("../three/scene.js")
      .then(({ createScene }) => {
        if (cancelled) return;
        scene = createScene(el, { hideMainTree: !!config.treeImage, quality });
        el.classList.add("is-ready");
      })
      .catch(fail);
    el.addEventListener("webglcontextlost", fail);
    return () => {
      cancelled = true;
      el.removeEventListener("webglcontextlost", fail);
      scene?.dispose();
    };
  }, [onFail, quality]);

  // Đồi tuyết SVG chỉ là lớp lót nằm dưới canvas: hiện ngay khi trang mở, rồi bị nền tuyết 3D phủ lên.
  return (
    <>
      <div className="ground ground--back" aria-hidden="true">
        <svg className="hill hill-back" viewBox="0 0 1440 120" preserveAspectRatio="none">
          <path d="M0 58 C 160 16 320 70 520 44 S 880 6 1080 44 S 1340 60 1440 28 V120 H0Z" opacity=".88" />
        </svg>
        {config.treeImage && <img className="tree tree--main tree-img" src={config.treeImage} alt="" />}
        <svg className="hill hill-front" viewBox="0 0 1440 120" preserveAspectRatio="none">
          <path d={HILL_FRONT_PATH} fill="#ffffff" />
        </svg>
      </div>
      <canvas className="scene3d" ref={canvas} aria-hidden="true" />
    </>
  );
}
