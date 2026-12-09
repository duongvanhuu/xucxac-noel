import { useEffect, useRef } from "react";
import config from "../config.js";
import { HILL_FRONT_PATH } from "../lib/pine.js";

const FADE_MS = 700; // > thời gian hiện dần của .scene3d (styles.css)

// gỡ hẳn một cảnh: trả GPU, bỏ canvas
function kill(entry, all) {
  entry.scene?.dispose();
  entry.canvas.remove();
  all.delete(entry);
}

/* Cảnh trang trí 3D (WebGL): nền tuyết, cây thông, quà, xe tuần lộc… đều dựng trong canvas.
   Three.js được tải riêng (dynamic import) để trang hiện lên nhanh.
   Nếu máy không chạy được WebGL hoặc mất context thì gọi onFail để App dùng bản trang trí SVG.

   Đổi chất lượng (khử răng cưa chỉ đặt được lúc tạo WebGL) phải dựng cảnh mới trên canvas mới. Cảnh mới bỏ màn
   mở đầu và hiện dần CHỒNG LÊN cảnh cũ; cảnh cũ chỉ bị gỡ khi cảnh mới đã hiện hẳn. Nếu gỡ cảnh cũ ngay thì cả
   cảnh chớp trắng rồi cây mọc lại từ tuyết — trông y như trang bị tải lại. */
export default function Scene3D({ onFail, quality = "high" }) {
  const host = useRef(null);
  const all = useRef(new Set()); // các cảnh còn sống: { canvas, scene, retired }
  const built = useRef(false); // đã dựng xong cảnh đầu tiên (cảnh sau không chạy lại màn mở đầu)

  // Scene3D bị bỏ (đồ hoạ Siêu nhẹ, WebGL lỗi): gỡ mọi cảnh, kể cả cảnh cũ đang chờ cảnh mới hiện
  useEffect(() => {
    const scenes = all.current;
    return () => {
      for (const e of [...scenes]) kill(e, scenes);
    };
  }, []);

  useEffect(() => {
    const scenes = all.current;
    const canvas = document.createElement("canvas");
    canvas.className = "scene3d";
    canvas.setAttribute("aria-hidden", "true");
    host.current.append(canvas); // nằm trên canvas cũ (nếu có)
    const entry = { canvas, scene: null, retired: false };
    scenes.add(entry);
    let cancelled = false;
    let timer = 0;
    const fail = (err) => {
      if (cancelled) return;
      console.warn("Không chạy được cảnh 3D, chuyển sang trang trí SVG.", err);
      onFail?.();
    };
    import("../three/scene.js")
      .then(({ createScene }) => {
        if (cancelled) return;
        const intro = !built.current;
        built.current = true;
        entry.scene = createScene(canvas, {
          hideMainTree: !!config.treeImage,
          quality,
          intro,
          onReady: () => {
            canvas.classList.add("is-ready");
            // cảnh cũ nằm dưới: chờ cảnh mới hiện hẳn rồi mới gỡ
            timer = setTimeout(() => {
              for (const e of [...scenes]) if (e.retired) kill(e, scenes);
            }, FADE_MS);
          },
        });
      })
      .catch(fail);
    canvas.addEventListener("webglcontextlost", fail);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", fail);
      // chưa kịp dựng thì bỏ luôn; đã dựng thì giữ lại để cảnh sau hiện chồng lên (gỡ khi cảnh sau hiện xong)
      if (entry.scene) entry.retired = true;
      else kill(entry, scenes);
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
      {/* chứa các canvas cảnh 3D (thêm / gỡ bằng tay ở trên); display: contents → không chiếm chỗ trong trang */}
      <div ref={host} className="scene3d-host" />
    </>
  );
}
