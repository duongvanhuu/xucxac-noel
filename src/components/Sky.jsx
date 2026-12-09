import { useEffect, useRef } from "react";
import { drawMoon, drawStarfield } from "../lib/nightsky.js";
import { seeded } from "../lib/pine.js";
import { Twinkle, useNightSky } from "./NightSky.jsx";
import ShootingStars from "./ShootingStars.jsx";

/*
 * Bầu trời phía sau mọi thứ, sao băng và ông già Noel cùng xe tuần lộc bay ngang trời theo chu kỳ.
 * - Đêm tuyết: trời như ảnh chụp — Ngân Hà, Orion, trăng lưỡi liềm, núi tuyết xa (NightSky.jsx, lib/galaxy.js).
 * - Giao diện khác: trời sao + Ngân Hà mờ (canvas tĩnh), trăng tròn, vài sao sáng lấp lánh.
 */

const rnd = seeded(2026);
// sao sáng nhấp nháy (lớp DOM nhỏ phía trên trời sao tĩnh); tint: trắng / trắng xanh / vàng nhạt
const STARS = Array.from({ length: 16 }, (_, i) => ({
  x: 3 + rnd() * 94,
  y: 5 + rnd() * 50,
  s: 9 + rnd() * 12,
  d: -(rnd() * 6).toFixed(2),
  t: (2.4 + rnd() * 3.2).toFixed(2),
  tint: ["", " sky-star--blue", " sky-star--warm"][i % 3],
}));

// vẽ lại canvas khi đổi cỡ màn hình (chờ người dùng kéo xong)
function useCanvasPaint(paint, deps) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return undefined;
    let timer;
    const run = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = cv.getBoundingClientRect();
      if (!width || !height) return;
      cv.width = Math.round(width * dpr);
      cv.height = Math.round(height * dpr);
      const g = cv.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(g, width, height);
    };
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(run, 160);
    };
    run();
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

function Starfield({ lite }) {
  const ref = useCanvasPaint((g, w, h) => drawStarfield(g, w, h, { density: lite ? 0.6 : 1 }), [lite]);
  return <canvas className="starfield" ref={ref} />;
}

function Moon({ crescent = false }) {
  // vẽ trăng gấp đôi độ nét rồi thu nhỏ: mặt trăng mịn, không lộ vân lưới của gradient
  const ref = useCanvasPaint((g, w) => {
    const px = Math.round(w * Math.min(window.devicePixelRatio || 1, 2) * 2);
    const big = document.createElement("canvas");
    big.width = big.height = px;
    drawMoon(big.getContext("2d", { willReadFrequently: crescent }), px, { crescent });
    g.imageSmoothingQuality = "high";
    g.drawImage(big, 0, 0, w, w);
  }, [crescent]);
  return (
    <div className={`moon${crescent ? " moon--crescent" : ""}`}>
      <canvas ref={ref} />
    </div>
  );
}

// Tuần lộc phi nước đại, quay mặt sang phải (toạ độ cục bộ ~ 0..78 × -8..58)
function Reindeer({ x, y, delay, lead }) {
  return (
    <g transform={`translate(${x} ${y})`} style={{ "--gallop": delay }}>
      <g className="deer-legs deer-legs--back">
        <path d="M18 44 L9 53 L0 57 M14 43 L5 49 L-5 50" />
      </g>
      <path d="M8 40 Q10 30 26 29 L44 28 Q54 28 56 36 Q56 46 44 48 L22 48 Q10 48 8 40Z" />
      <path d="M10 35 L2 30 L6 40Z" />
      <path d="M45 32 L55 13 L63 15 L56 39Z" />
      <path d="M55 12 Q60 6 68 9 L76 13 Q78 17 73 18 L62 19 Q56 18 55 12Z" />
      <path d="M58 10 L52 4 L61 7Z" />
      <path className="deer-antler" d="M59 9 Q56 0 50 -5 M55 -1 L48 0 M62 8 Q65 0 71 -5 M66 -1 L73 0" />
      <g className="deer-legs deer-legs--front">
        <path d="M46 44 L56 52 L65 49 M51 44 L60 56 L69 57" />
      </g>
      {lead && (
        <>
          <circle className="rudolph-glow" cx="76" cy="14" r="10" fill="url(#noseGlow)" />
          <circle className="rudolph" cx="76.5" cy="14" r="3.4" />
        </>
      )}
    </g>
  );
}

const DEER = [
  { x: 150, y: 2 },
  { x: 216, y: -5 },
  { x: 282, y: 1 },
  { x: 348, y: -6, lead: true },
];

function Sleigh() {
  const harness = DEER.map((d) => `L${d.x + 52} ${d.y + 36}`).join(" ");
  return (
    <div className="sleigh">
      <div className="sleigh-bob">
        <div className="sleigh-trail">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} style={{ "--k": i }} />
          ))}
        </div>
        <svg className="sleigh-art" viewBox="-8 -16 440 130">
          <defs>
            <radialGradient id="noseGlow">
              <stop offset="0" stopColor="#ff6b6b" stopOpacity=".95" />
              <stop offset="1" stopColor="#ff3b3b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path className="rein" d={`M104 46 ${harness}`} />
          <path className="rein" d={`M128 62 ${DEER.map((d) => `L${d.x + 30} ${d.y + 38}`).join(" ")}`} />
          {DEER.map((d, i) => (
            <Reindeer key={i} {...d} delay={`${-i * 0.13}s`} />
          ))}
          {/* xe trượt */}
          <path className="runner" d="M10 96 Q2 106 16 108 L118 108 Q132 108 134 98 Q137 86 127 86" />
          <path className="runner" d="M36 90 L36 108 M100 90 L100 108" />
          <path d="M18 52 Q12 30 30 22 Q44 18 50 34 Q54 44 50 58 Z" />
          <path d="M52 64 Q48 40 62 32 Q74 26 84 34 Q92 42 90 64 Z" />
          <circle cx="72" cy="24" r="9" />
          <path d="M76 22 Q87 26 82 37 Q76 35 73 30Z" />
          <path d="M63 20 Q63 8 75 7 Q86 8 83 17 L81 20Z" />
          <path d="M65 12 Q57 8 53 16" className="hat-tip" />
          <path className="runner" d="M84 41 L104 46" />
          <path d="M10 58 Q8 90 32 92 L104 92 Q118 92 122 78 L130 56 Q126 52 120 56 Q112 64 98 64 L44 64 Q38 50 22 50 Q8 50 10 58 Z" />
          {/* điểm sáng: viền mũ, quả bông, đường viền vàng của xe */}
          <path className="trim" d="M62 19.5 L82 19.5" />
          <circle className="pom" cx="53" cy="17" r="3.6" />
          <path className="gold-trim" d="M28 85 L108 85 M24 60 Q18 66 24 72" />
        </svg>
      </div>
    </div>
  );
}

// Đêm tuyết: thứ tự lớp — trời → trăng → sao sáng → sao băng → xe tuần lộc → núi (núi che sao băng rơi thấp)
function NightLayers({ sleigh, lite, minimal }) {
  const skyRef = useRef(null);
  const landRef = useRef(null);
  const night = useNightSky(lite, skyRef, landRef);
  return (
    <>
      <canvas className="nightsky" ref={skyRef} />
      <Moon crescent />
      <Twinkle night={night} lite={lite} />
      {!minimal && <ShootingStars lite={lite} />}
      {sleigh && <Sleigh />}
      <canvas className="nightland" ref={landRef} />
    </>
  );
}

function ClassicLayers({ sleigh, lite, minimal }) {
  return (
    <>
      <Starfield lite={lite} />
      <Moon />
      {STARS.map((s, i) => (
        <i
          key={i}
          className={`sky-star${s.tint}`}
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, animationDelay: `${s.d}s`, animationDuration: `${s.t}s` }}
        />
      ))}
      {!minimal && <ShootingStars lite={lite} />}
      {sleigh && <Sleigh />}
    </>
  );
}

// minimal (đồ hoạ Siêu nhẹ): không sao băng; trời vẽ một lần rồi đứng yên
export default function Sky({ sleigh = true, lite = false, minimal = false, theme = "night" }) {
  const layers = { sleigh, lite, minimal };
  return (
    <div className="sky" aria-hidden="true">
      {theme === "night" ? <NightLayers {...layers} /> : <ClassicLayers {...layers} />}
    </div>
  );
}
