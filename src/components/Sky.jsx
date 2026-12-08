import { seeded } from "../lib/pine.js";

/*
 * Bầu trời phía sau mọi thứ: trăng, sao lấp lánh, sao băng và
 * ông già Noel cùng xe tuần lộc bay ngang trời theo chu kỳ.
 */

const STAR = "M0 -10 L1.6 -1.6 L10 0 L1.6 1.6 L0 10 L-1.6 1.6 L-10 0 L-1.6 -1.6Z";

const rnd = seeded(2026);
const STARS = Array.from({ length: 22 }, (_, i) => ({
  x: 3 + rnd() * 94,
  y: 8 + rnd() * 58,
  s: 7 + rnd() * 11,
  d: -(rnd() * 6).toFixed(2),
  t: (2.6 + rnd() * 2.8).toFixed(2),
  gold: i % 3 === 0,
}));

// sao băng: vị trí đầu (%), góc bay (độ, 90 = thẳng xuống), quãng bay, độ dài đuôi, chu kỳ và độ trễ (giây).
// Chu kỳ lệch nhau nên trung bình chừng 1,5 giây lại có một vệt vụt qua.
const SHOOTS = [
  { x: 74, y: 9, a: 155, dist: 380, len: 150, dur: 11, delay: 2.5 },
  { x: 46, y: 5, a: 148, dist: 340, len: 130, dur: 17, delay: 8, cool: true },
  { x: 92, y: 22, a: 160, dist: 420, len: 170, dur: 13, delay: 5 },
  { x: 14, y: 4, a: 34, dist: 360, len: 140, dur: 15, delay: 6.5, cool: true },
  { x: 60, y: 2, a: 142, dist: 300, len: 110, dur: 9.5, delay: 1 },
  { x: 98, y: 6, a: 152, dist: 460, len: 180, dur: 14, delay: 11 },
  { x: 30, y: 16, a: 26, dist: 320, len: 120, dur: 19, delay: 13.5 },
  { x: 68, y: 21, a: 166, dist: 360, len: 140, dur: 12, delay: 15.5, cool: true },
  { x: 86, y: 3, a: 150, dist: 720, len: 300, dur: 23, delay: 9.5, big: true },
];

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

export default function Sky({ sleigh = true }) {
  return (
    <div className="sky" aria-hidden="true">
      <div className="moon" />
      {STARS.map((s, i) => (
        <svg
          key={i}
          className={`sky-star${s.gold ? " sky-star--gold" : ""}`}
          viewBox="-10 -10 20 20"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, animationDelay: `${s.d}s`, animationDuration: `${s.t}s` }}
        >
          <path d={STAR} />
        </svg>
      ))}
      {SHOOTS.map((s, i) => (
        <span
          key={i}
          className={`shoot${s.cool ? " shoot--cool" : ""}${s.big ? " shoot--big" : ""}`}
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            "--a": `${s.a}deg`,
            "--dist": `${s.dist}px`,
            "--len": `${s.len}px`,
            animationDuration: `${s.dur}s`,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}
      {sleigh && <Sleigh />}
    </div>
  );
}
