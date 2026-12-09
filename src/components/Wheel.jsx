import { spinState } from "../lib/motion.js";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { POINTER } from "../lib/art.js";
import { randomIndex } from "../lib/game.js";
import { reduceMotion } from "../lib/hooks.js";
import { flipKeyFor, mod } from "../lib/wheel.js";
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
// đường giảm tốc của vòng quay (easeOutCubic: vận tốc giảm đều như có ma sát, đoạn cuối còn bò qua
// khoảng một ô nên vẫn hồi hộp tới tiếng "tách" cuối). Vòng quay xoay bằng Web Animations nên chạy trên
// luồng compositor của trình duyệt: vẫn mượt kể cả khi cảnh 3D đang làm trang bận.
const SPIN_EASING = "cubic-bezier(.33, 1, .68, 1)";
const R_FACE = 91; // bán kính mặt vòng quay (hệ toạ độ -100..100), vành kim loại từ 91 tới 100

const polar = (deg, r) => `${(Math.cos(deg * RAD) * r).toFixed(2)} ${(Math.sin(deg * RAD) * r).toFixed(2)}`;
const wedgePath = (index, n, r = R_FACE) => {
  const step = 360 / n;
  return `M0 0L${polar(index * step - step / 2, r)}A${r} ${r} 0 ${step > 180 ? 1 : 0} 1 ${polar(index * step + step / 2, r)}Z`;
};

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

// available[i] === false → ô đã hết lượt: phủ tối + con dấu "HẾT LƯỢT"
function Slices({ tasks, available, rot }) {
  const outKey = tasks.map((_, i) => (available?.[i] === false ? 1 : 0)).join("");
  const flipKey = flipKeyFor(tasks.length, rot);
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
      const out = outKey[i] === "1";
      const flip = flipKey[i] === "1";
      const wedge = `M0 0L${point(i * step - step / 2)}A${R} ${R} 0 0 1 ${point(i * step + step / 2)}Z`;
      // con dấu co lại cho vừa bề rộng ô tại tâm chữ
      const stamp = Math.min(1, (cx * Math.tan((Math.min(step, 120) / 2) * RAD) * 2 * 0.82) / 46);
      return (
        <g key={i} className={out ? "slice is-out" : "slice"}>
          <path d={wedge} fill={c.fill} stroke="#f5b82e" strokeWidth=".9" />
          {out && <path d={wedge} fill="#1a0d0a" fillOpacity=".58" />}
          {/* gốc toạ độ đặt ở tâm chữ: lật 180° quanh đúng điểm này */}
          <g transform={`rotate(${i * step}) translate(${cx} 0)`}>
            <g className={`slice-label${flip ? " is-flipped" : ""}`}>
              <g opacity={out ? 0.42 : 1}>
                {lines.map((line, k) => (
                  <text
                    key={k}
                    x="0"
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
              {out && (
                <g transform={`rotate(-16) scale(${stamp.toFixed(3)})`}>
                  <rect x="-23" y="-7.5" width="46" height="15" rx="2.5" fill="#fff8ea" fillOpacity=".12" stroke="#ffe29a" strokeWidth="1.4" />
                  <text fontSize="8.2" fontWeight="800" letterSpacing=".6" fill="#ffe29a" textAnchor="middle" dominantBaseline="central">
                    HẾT LƯỢT
                  </text>
                </g>
              )}
            </g>
          </g>
        </g>
      );
    });
  }, [tasks, outKey, flipKey]);
}

// chốt kim loại ở mỗi vách ngăn, sát vành: kim chỉ gõ vào đây mỗi lần qua ô
function Pegs({ n }) {
  return useMemo(() => {
    const step = 360 / n;
    return (
      <g className="pegs">
        {Array.from({ length: n }, (_, i) => {
          const a = (i * step + step / 2) * RAD;
          const x = Math.cos(a) * 86.5;
          const y = Math.sin(a) * 86.5;
          return (
            <g key={i} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}>
              <circle r="2.6" fill="#000" opacity=".28" cx=".5" cy=".7" />
              <circle r="2.3" fill="url(#pegGold)" stroke="#7a4c03" strokeWidth=".45" />
            </g>
          );
        })}
      </g>
    );
  }, [n]);
}

/* Ô trúng: các ô khác tối đi, ô trúng loé sáng, vệt sáng quét từ tâm ra vành, viền vàng phát sáng.
   live = false (sau khi đóng thẻ kết quả): chỉ còn viền vàng nhẹ đánh dấu ô vừa trúng. */
function WinMark({ index, n, live }) {
  const step = 360 / n;
  const wedge = wedgePath(index, n);
  const local = wedgePath(0, n); // cùng hình nhưng đặt ở góc 0, dùng làm khung cắt cho vệt sáng
  return (
    <g className={`win${live ? " is-live" : ""}`}>
      <defs>
        <clipPath id="winClip">
          <path d={local} />
        </clipPath>
        <linearGradient id="winSweep" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff6d6" stopOpacity="0" />
          <stop offset=".55" stopColor="#fff6d6" stopOpacity=".75" />
          <stop offset="1" stopColor="#fff6d6" stopOpacity="0" />
        </linearGradient>
      </defs>
      {live && (
        <>
          <path className="win-dim" d={`M${-R_FACE} 0A${R_FACE} ${R_FACE} 0 1 0 ${R_FACE} 0A${R_FACE} ${R_FACE} 0 1 0 ${-R_FACE} 0Z${wedge}`} fillRule="evenodd" />
          <path className="win-flash" d={wedge} />
          <g transform={`rotate(${index * step})`} clipPath="url(#winClip)">
            <rect className="win-sweep" x="-30" y="-100" width="30" height="200" fill="url(#winSweep)" />
          </g>
        </>
      )}
      <path className="win-edge" d={wedge} />
    </g>
  );
}

const RIM_LIGHTS = Array.from({ length: 18 }, (_, i) => {
  const a = ((i + 0.5) / 18) * Math.PI * 2;
  return { x: Math.cos(a) * 95.5, y: Math.sin(a) * 95.5, odd: i % 2 === 1 };
});

/*
 * Vòng quay. Kim chỉ nằm bên phải (góc 0), ô i có tâm ở góc i * (360 / n).
 * ref.spin() để quay; onResult(index) gọi khi dừng.
 * pool: các ô được phép trúng ở lượt tới (vòng đầu chỉ gồm các ô chưa ra — xem spinPool trong lib/game.js);
 * không truyền thì chọn trong mọi ô còn lượt.
 * onSpinStart() gọi lúc bắt đầu quay.
 */
const Wheel = forwardRef(function Wheel({ tasks, available, pool, canSpin, onSpinStart, onResult, showWreath = true }, ref) {
  const rotEl = useRef(null);
  const pointerEl = useRef(null);
  const wheelEl = useRef(null);
  const hubEl = useRef(null);
  const rot = useRef(0);
  const rimEl = useRef(null);
  const glowEl = useRef(null);
  const busy = useRef(false);
  const [spinning, setSpinning] = useState(false);
  const [win, setWin] = useState(null); // { index, live } — ô vừa trúng
  const [restRot, setRestRot] = useState(0); // góc lúc đứng yên, để lật chữ ở nửa trái cho đọc xuôi
  const flipTimer = useRef(0);
  useEffect(() => () => clearTimeout(flipTimer.current), []);
  const latest = useRef({ tasks, available, pool, canSpin, onSpinStart, onResult });
  latest.current = { tasks, available, pool, canSpin, onSpinStart, onResult };

  const setRotation = (deg) => {
    rot.current = deg;
    if (rotEl.current) rotEl.current.style.transform = `rotate(${deg.toFixed(3)}deg)`;
  };

  const spin = useCallback(() => {
    const { tasks: list, available: avail, pool, canSpin: allowed } = latest.current;
    // chỉ chọn trong các ô còn lượt (ô hết lượt không bao giờ trúng); vòng đầu: chỉ trong các ô chưa ra
    const open = (pool ?? list.map((_, i) => i)).filter((i) => i < list.length && avail?.[i] !== false);
    if (busy.current || !allowed || !open.length) return;
    busy.current = true;
    setSpinning(true);
    latest.current.onSpinStart?.();
    setWin(null);
    clearTimeout(flipTimer.current);

    const n = list.length;
    const step = 360 / n;
    const winner = open[randomIndex(open.length)];
    // dừng lệch ngẫu nhiên trong ô (không sát vách ngăn) cho tự nhiên
    const jitter = (Math.random() * 2 - 1) * step * 0.36;
    const from = rot.current;
    const turns = reduceMotion ? 1 : 5 + Math.floor(Math.random() * 3);
    const to = from + 360 * turns + mod(-winner * step + jitter - from, 360);
    const duration = reduceMotion ? 900 : 5600 + Math.random() * 900;
    let lastBoundary = Math.floor((from + step / 2) / step);
    const anim = rotEl.current.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], {
      duration,
      easing: SPIN_EASING,
      fill: "forwards",
    });
    playSleighBells();

    let phase = -1;
    // mỗi khung hình chỉ ĐỌC góc hiện tại của hoạt ảnh (để gõ tiếng tách, đèn viền, quầng sáng)
    const frame = () => {
      const done = anim.playState === "finished";
      const timing = anim.effect.getComputedTiming();
      const t = done ? 1 : Math.min(1, (timing.localTime ?? 0) / duration);
      rot.current = from + (to - from) * (done ? 1 : timing.progress ?? 0);
      // tốc độ quay (0..1) cho quầng sáng + cảnh 3D; đèn viền chạy đuổi theo vòng quay
      const speed = t < 1 ? Math.pow(1 - t, 2) : 0;
      spinState.speed = speed;
      if (glowEl.current) glowEl.current.style.opacity = speed.toFixed(3);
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
      if (!done) {
        requestAnimationFrame(frame);
        return;
      }
      setRotation(to); // giữ góc cuối bằng style rồi mới bỏ hoạt ảnh (không bị giật về góc cũ)
      anim.cancel();
      spinState.speed = 0;
      if (glowEl.current) glowEl.current.style.opacity = "0";
      const index = mod(Math.round(-to / step), n);
      setWin({ index, live: true });
      // lật chữ ở nửa trái cho đọc xuôi — làm lúc thẻ kết quả đang che, đóng thẻ là chữ đã thẳng
      flipTimer.current = setTimeout(() => setRestRot(mod(to, 360)), reduceMotion ? 0 : 1150);
      // kim chỉ khựng lại và rung nhẹ vài nhịp tắt dần khi vòng quay dừng hẳn
      if (!reduceMotion && pointerEl.current?.animate) {
        pointerEl.current.animate(
          [
            { transform: "translateY(-50%) rotate(-13deg)" },
            { transform: "translateY(-50%) rotate(5deg)" },
            { transform: "translateY(-50%) rotate(-2.5deg)" },
            { transform: "translateY(-50%) rotate(1deg)" },
            { transform: "translateY(-50%) rotate(0deg)" },
          ],
          { duration: 620, easing: "ease-out" }
        );
      }
      const box = wheelEl.current.getBoundingClientRect();
      latest.current.onResult(index, {
        center: { x: box.left + box.width / 2, y: box.top + box.height / 2 },
        pointer: { x: box.right, y: box.top + box.height / 2 },
        rect: { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height },
      });
      setTimeout(() => {
        busy.current = false;
        setSpinning(false);
      }, reduceMotion ? 80 : 700);
    };
    requestAnimationFrame(frame);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      spin,
      focus: () => hubEl.current?.focus({ preventScroll: true }),
      // thẻ kết quả đã đóng: bỏ lớp làm tối, giữ viền vàng đánh dấu ô vừa trúng
      rest: () => setWin((w) => (w ? { ...w, live: false } : w)),
      // lượt vừa rồi bị bỏ (quay nhầm): xoá luôn dấu ô trúng
      clearWin: () => setWin(null),
    }),
    [spin]
  );

  return (
    <div className="plate">
      <div className="plate-glow" ref={glowEl} aria-hidden="true" />
      {showWreath && <Wreath />}
      <div className={`wheel${spinning ? " is-spinning" : ""}`} ref={wheelEl} onClick={spin}>
        <svg className="wheel-rot" ref={rotEl} viewBox="-100 -100 200 200" aria-hidden="true">
          <defs>
            <radialGradient id="pegGold" cx=".36" cy=".32" r=".75">
              <stop offset="0" stopColor="#fffbe6" />
              <stop offset=".4" stopColor="#f2c14e" />
              <stop offset="1" stopColor="#9a6206" />
            </radialGradient>
          </defs>
          <Slices tasks={tasks} available={available} rot={restRot} />
          {win && <WinMark index={win.index} n={tasks.length} live={win.live} />}
          <Pegs n={tasks.length} />
        </svg>
        {/* lớp sơn bóng (đứng yên, ánh sáng từ trên-trái) + bóng của vành đổ lên mặt vòng quay */}
        <div className="wheel-face" aria-hidden="true" />
        {/* vành kim loại vàng: phản chiếu kiểu kim loại tiện tròn + gờ nổi */}
        <div className="wheel-ring" aria-hidden="true" />
        <svg className="wheel-rim" ref={rimEl} viewBox="-100 -100 200 200" aria-hidden="true">
          <defs>
            <radialGradient id="rimGlow">
              <stop offset="0" stopColor="#fff3c4" stopOpacity="1" />
              <stop offset=".3" stopColor="#ffe07a" stopOpacity=".9" />
              <stop offset="1" stopColor="#ffd24a" stopOpacity="0" />
            </radialGradient>
            {/* bóng đèn thuỷ tinh: điểm sáng lệch trên-trái */}
            <radialGradient id="bulbRed" cx=".38" cy=".34" r=".72">
              <stop offset="0" stopColor="#ffd0d3" />
              <stop offset=".35" stopColor="#f0505a" />
              <stop offset="1" stopColor="#8f1620" />
            </radialGradient>
            <radialGradient id="bulbWarm" cx=".38" cy=".34" r=".72">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset=".4" stopColor="#fff4cf" />
              <stop offset="1" stopColor="#d9a845" />
            </radialGradient>
          </defs>
          {RIM_LIGHTS.map((l, i) => (
            <g key={i} className={`rl p${i % 3}`}>
              <circle className="rl-glow" cx={l.x} cy={l.y} r="10" fill="url(#rimGlow)" />
              <circle cx={l.x} cy={l.y} r="3.15" fill="#6b4300" opacity=".85" />
              <circle
                className="rl-bulb tw"
                style={{ animationDelay: l.odd ? "1.1s" : "0s" }}
                cx={l.x}
                cy={l.y}
                r="2.4"
                fill={l.odd ? "url(#bulbWarm)" : "url(#bulbRed)"}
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
