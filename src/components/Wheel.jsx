import { spinState } from "../lib/motion.js";
import { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from "react";
import { POINTER } from "../lib/art.js";
import { reduceMotion } from "../lib/hooks.js";
import { playSleighBells, playTick } from "../lib/sound.js";
import { Wreath } from "./Scenery.jsx";

// Màu ô: đỏ – kem – xanh xen kẽ
const SLICE = [
  { fill: "#d42a35", text: "#fff8ea" },
  { fill: "#fff8ea", text: "#7f111a" },
  { fill: "#168046", text: "#fff8ea" },
];
// tránh 2 ô cạnh nhau trùng màu khi số ô chia 3 dư 1
export const colorIndex = (i, n) => (n % 3 === 1 && i === n - 1 ? 1 : i % 3);

const RAD = Math.PI / 180;
const mod = (a, m) => ((a % m) + m) % m;
const easeOut = (t) => 1 - Math.pow(1 - t, 4);

function randomIndex(n) {
  // rejection sampling để mỗi ô có xác suất đúng 1/n
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / n) * n;
  let x;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % n;
}

function splitTitle(title, allowTwo) {
  const text = title.trim();
  const words = text.split(/\s+/);
  if (!allowTwo || words.length < 2 || text.length <= 9) return [text];
  let best = null;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(" ");
    const b = words.slice(k).join(" ");
    const score = Math.max(a.length, b.length);
    if (!best || score < best.score) best = { score, lines: [a, b] };
  }
  return best.lines;
}

function Slices({ tasks }) {
  return useMemo(() => {
    const n = tasks.length;
    const step = 360 / n;
    const R = 91;
    const inner = 26;
    const outer = 85;
    const avail = outer - inner;
    const halfWidth = inner * Math.tan((Math.min(step, 120) / 2) * RAD);
    const point = (deg) => `${(Math.cos(deg * RAD) * R).toFixed(2)} ${(Math.sin(deg * RAD) * R).toFixed(2)}`;

    return tasks.map((task, i) => {
      const c = SLICE[colorIndex(i, n)];
      const lines = splitTitle(task.title, n <= 8);
      const longest = Math.max(...lines.map((l) => l.length), 1);
      const fs = Math.max(
        4.2,
        Math.min(11, avail / (longest * 0.55), (halfWidth * 2 * 0.92) / (lines.length * 1.15))
      );
      const cx = (inner + outer) / 2;
      return (
        <g key={i}>
          <path
            d={`M0 0L${point(i * step - step / 2)}A${R} ${R} 0 0 1 ${point(i * step + step / 2)}Z`}
            fill={c.fill}
            stroke="#f5b82e"
            strokeWidth=".9"
          />
          <g transform={`rotate(${i * step})`}>
            {lines.map((line, k) => (
              <text
                key={k}
                x={cx}
                y={(k - (lines.length - 1) / 2) * fs * 1.15}
                fontSize={fs}
                fill={c.text}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {line}
              </text>
            ))}
          </g>
        </g>
      );
    });
  }, [tasks]);
}

const RIM_LIGHTS = Array.from({ length: 18 }, (_, i) => {
  const a = ((i + 0.5) / 18) * Math.PI * 2;
  return { x: Math.cos(a) * 95.5, y: Math.sin(a) * 95.5, odd: i % 2 === 1 };
});

/*
 * Vòng quay. Kim chỉ nằm bên phải (góc 0), ô i có tâm ở góc i * (360 / n).
 * ref.spin() để quay; onResult(index) gọi khi dừng.
 */
const Wheel = forwardRef(function Wheel({ tasks, canSpin, onResult, showWreath = true }, ref) {
  const rotEl = useRef(null);
  const pointerEl = useRef(null);
  const wheelEl = useRef(null);
  const hubEl = useRef(null);
  const rot = useRef(0);
  const rimEl = useRef(null);
  const plateEl = useRef(null);
  const busy = useRef(false);
  const [spinning, setSpinning] = useState(false);
  const latest = useRef({ tasks, canSpin, onResult });
  latest.current = { tasks, canSpin, onResult };

  const setRotation = (deg) => {
    rot.current = deg;
    if (rotEl.current) rotEl.current.style.transform = `rotate(${deg.toFixed(3)}deg)`;
  };

  const spin = useCallback(() => {
    const { tasks: list, canSpin: allowed } = latest.current;
    if (busy.current || !allowed) return;
    busy.current = true;
    setSpinning(true);

    const n = list.length;
    const step = 360 / n;
    const winner = randomIndex(n);
    // dừng lệch ngẫu nhiên trong ô (không sát vách ngăn) cho tự nhiên
    const jitter = (Math.random() * 2 - 1) * step * 0.36;
    const from = rot.current;
    const turns = reduceMotion ? 1 : 5 + Math.floor(Math.random() * 3);
    const to = from + 360 * turns + mod(-winner * step + jitter - from, 360);
    const duration = reduceMotion ? 900 : 5600 + Math.random() * 900;
    const t0 = performance.now();
    let lastBoundary = Math.floor((from + step / 2) / step);
    playSleighBells();

    let phase = -1;
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / duration);
      setRotation(from + (to - from) * easeOut(t));
      // tốc độ quay (0..1) cho quầng sáng + cảnh 3D; đèn viền chạy đuổi theo vòng quay
      const speed = t < 1 ? Math.pow(1 - t, 2) : 0;
      spinState.speed = speed;
      plateEl.current?.style.setProperty("--speed", speed.toFixed(3));
      const p = mod(Math.floor(rot.current / 20), 3);
      if (p !== phase && rimEl.current) {
        phase = p;
        rimEl.current.dataset.phase = p;
      }
      const boundary = Math.floor((rot.current + step / 2) / step);
      if (boundary !== lastBoundary) {
        lastBoundary = boundary;
        playTick();
        if (!reduceMotion && pointerEl.current?.animate) {
          pointerEl.current.animate(
            [{ transform: "translateY(-50%) rotate(-17deg)" }, { transform: "translateY(-50%) rotate(0deg)" }],
            { duration: 150, easing: "ease-out" }
          );
        }
      }
      if (t < 1) {
        requestAnimationFrame(frame);
        return;
      }
      setRotation(to);
      spinState.speed = 0;
      plateEl.current?.style.setProperty("--speed", "0");
      const index = mod(Math.round(-to / step), n);
      const box = wheelEl.current.getBoundingClientRect();
      latest.current.onResult(index, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
      setTimeout(() => {
        busy.current = false;
        setSpinning(false);
      }, reduceMotion ? 80 : 700);
    };
    requestAnimationFrame(frame);
  }, []);

  useImperativeHandle(ref, () => ({ spin, focus: () => hubEl.current?.focus({ preventScroll: true }) }), [spin]);

  return (
    <div className="plate" ref={plateEl}>
      {showWreath && <Wreath />}
      <div className={`wheel${spinning ? " is-spinning" : ""}`} ref={wheelEl} onClick={spin}>
        <svg className="wheel-rot" ref={rotEl} viewBox="-100 -100 200 200" aria-hidden="true">
          <Slices tasks={tasks} />
        </svg>
        <svg className="wheel-rim" ref={rimEl} viewBox="-100 -100 200 200" aria-hidden="true">
          <defs>
            <radialGradient id="wheelShade" r="50%">
              <stop offset="0" stopColor="#fff" stopOpacity=".14" />
              <stop offset=".55" stopColor="#fff" stopOpacity="0" />
              <stop offset=".8" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity=".3" />
            </radialGradient>
            <radialGradient id="rimGlow">
              <stop offset="0" stopColor="#fff3c4" stopOpacity="1" />
              <stop offset=".3" stopColor="#ffe07a" stopOpacity=".9" />
              <stop offset="1" stopColor="#ffd24a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="rimGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffe9ae" />
              <stop offset=".5" stopColor="#f5b82e" />
              <stop offset="1" stopColor="#c98a10" />
            </linearGradient>
          </defs>
          <circle r="91" fill="url(#wheelShade)" />
          <circle r="95.5" fill="none" stroke="url(#rimGold)" strokeWidth="9" />
          <circle r="99.5" fill="none" stroke="#8a5a06" strokeWidth="1" />
          <circle r="91" fill="none" stroke="#8a5a06" strokeWidth=".8" />
          {RIM_LIGHTS.map((l, i) => (
            <g key={i} className={`rl p${i % 3}`}>
              <circle className="rl-glow" cx={l.x} cy={l.y} r="10" fill="url(#rimGlow)" />
              <circle
                className="rl-bulb tw"
                style={{ animationDelay: l.odd ? "1.1s" : "0s" }}
                cx={l.x}
                cy={l.y}
                r="2.3"
                fill={l.odd ? "#ffffff" : "#e23b44"}
                stroke="#8a5a06"
                strokeWidth=".4"
              />
            </g>
          ))}
        </svg>
        <button className="hub" ref={hubEl} type="button" disabled={spinning} aria-label="Quay vòng quay">
          QUAY
        </button>
      </div>
      <div className="pointer" ref={pointerEl} aria-hidden="true">
        <svg viewBox="0 0 64 46" dangerouslySetInnerHTML={{ __html: POINTER }} />
      </div>
    </div>
  );
});

export default Wheel;
