import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import config, { MAX_TASKS, MIN_TASKS, THEMES } from "./config.js";
import { otherGame } from "./games.js";
import { HOLLY } from "./lib/art.js";
import {
  activeRule,
  availability,
  cleanList,
  draw,
  peopleLeft,
  recordSpin,
  sanitizeLimit,
  sanitizeRule,
  sanitizeAfter,
  sanitizeGap,
  sanitizeTurns,
  sanitizeWindow,
  spinPool,
  undoSpin,
  validUsed,
} from "./lib/game.js";
import { reduceMotion, useStoredState } from "./lib/hooks.js";
import { autoQuality, lighter, rememberAuto, validQuality, watchFrames } from "./lib/quality.js";
import { playChime, playMusic, setMuted as setSoundMuted, stopMusic, warmUpAudio } from "./lib/sound.js";
import { HistoryDialog, ResultDialog, SettingsDialog } from "./components/Dialogs.jsx";
import { Garland, Ground } from "./components/Scenery.jsx";
import Scene3D from "./components/Scene3D.jsx";
import Sky from "./components/Sky.jsx";
import SnowCanvas from "./components/SnowCanvas.jsx";
import ResultsPanel from "./components/ResultsPanel.jsx";
import Wheel from "./components/Wheel.jsx";

const HISTORY_MAX = 100;
// ô = { id?, title, desc, rule?, limit?, turns?, window?, pickLabel? } — rule là luật bốc người / tháng / quê, limit là số
// lần ô được trúng, turns là các lượt ô bắt buộc ra, window là khoảng lượt ô được ra (xem src/config.js); id là mã riêng của ô khi nhiều ô trùng tên;
// pickLabel là nhãn trên tên được bốc
const text = (v) => (typeof v === "string" && v.trim() ? v.trim() : "");
const cleanTask = (t, i) => {
  const rule = sanitizeRule(t?.rule);
  const limit = sanitizeLimit(t?.limit);
  const window = sanitizeWindow(t?.window);
  const gap = sanitizeGap(t?.gap);
  const turns = sanitizeTurns(t?.turns);
  const after = sanitizeAfter(t?.after);
  const id = text(t?.id);
  const pickLabel = text(t?.pickLabel);
  return {
    ...(id ? { id } : {}),
    title: String(t?.title || `Thử thách ${i + 1}`),
    desc: String(t?.desc || ""),
    ...(rule ? { rule } : {}),
    ...(limit ? { limit } : {}),
    ...(turns ? { turns } : {}),
    ...(after ? { after } : {}),
    ...(window ? { window } : {}),
    ...(gap ? { gap } : {}),
    ...(pickLabel ? { pickLabel } : {}),
  };
};

const validTasks = (v) =>
  Array.isArray(v) && v.length >= MIN_TASKS && v.length <= MAX_TASKS ? v.map(cleanTask) : undefined;
const validHistory = (v) =>
  Array.isArray(v)
    ? v
        .filter((x) => x && x.n >= 1 && x.n <= MAX_TASKS && x.t && (x.pick == null || typeof x.pick === "string"))
        .slice(0, HISTORY_MAX)
    : undefined;
// danh sách người / quê: null = dùng bản trong config.js (để sửa config.js sau này vẫn có hiệu lực)
const validList = (v) => (v === null ? null : Array.isArray(v) ? cleanList(v) : undefined);
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const validTheme = (v) => (THEMES.some((t) => t.id === v) ? v : undefined);

function toggleFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement) (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
  else (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
}

// nhãn hiện ngay khi rê chuột hoặc Tab tới nút (title của trình duyệt hiện chậm, nhỏ và không có phím tắt)
const Tip = ({ label, keys }) => (
  <span className="tip" aria-hidden="true">
    {label}
    {keys && <kbd>{keys}</kbd>}
  </span>
);

// tiêu đề tab của trang chính (trong index.html); vòng quay có pageTitle riêng thì dùng pageTitle
const HOME_TITLE = document.title;

/* nút chuyển sang vòng quay kia (trang chính ↔ /santa). Là đường link thật: Ctrl/⌘ + bấm vẫn mở tab mới.
   Đang quay / thẻ kết quả đang mở thì nút mờ đi, bấm không chuyển (lượt đang quay không bị ghi nhầm sang vòng kia). */
function SwitchButton({ to, disabled, onSwitch }) {
  return (
    <a
      className="icon-btn switch-btn"
      href={to.path}
      aria-disabled={disabled || undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        if (!disabled) onSwitch(to);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="switch-label">{to.switchLabel}</span>
      <Tip label={disabled ? "Chờ lượt quay xong để chuyển" : `Chuyển sang ${to.conf.title}`} />
    </a>
  );
}

function Toolbar({ muted, onMute, onHistory, onSettings, switchTo, canSwitch, onSwitch }) {
  return (
    <div className="toolbar">
      <SwitchButton to={switchTo} disabled={!canSwitch} onSwitch={onSwitch} />
      <button className="icon-btn" type="button" aria-pressed={muted} aria-keyshortcuts="M" onClick={onMute}>
        <svg className="ic-on" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9H4z" />
          <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <svg className="ic-off" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9H4z" />
          <path d="M17 9l5 6M22 9l-5 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span className="sr-only">Âm thanh</span>
        <Tip label={muted ? "Bật âm thanh" : "Tắt âm thanh"} keys="M" />
      </button>
      <button className="icon-btn" type="button" aria-keyshortcuts="F" onClick={toggleFullscreen}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span className="sr-only">Toàn màn hình</span>
        <Tip label="Toàn màn hình" keys="F" />
      </button>
      <button className="icon-btn" type="button" onClick={onHistory}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 6h12M8 12h12M8 18h12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="4" cy="6" r="1.4" /><circle cx="4" cy="12" r="1.4" /><circle cx="4" cy="18" r="1.4" />
        </svg>
        <span className="sr-only">Lịch sử lượt quay</span>
        <Tip label="Lịch sử lượt quay" />
      </button>
      <button className="icon-btn" type="button" onClick={onSettings}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.5 7.5 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.5 7.5 0 0 0 2.6-1.5l2.4 1 2-3.4-2-1.6z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
        <span className="sr-only">Cài đặt</span>
        <Tip label="Cài đặt vòng quay" />
      </button>
    </div>
  );
}

// tia lấp lánh nhỏ loé lên trên chữ tiêu đề
const Glint = ({ x, y, d }) => (
  <svg className="glint" viewBox="-10 -10 20 20" aria-hidden="true" style={{ left: x, top: y, animationDelay: d }}>
    <path d="M0 -10 L1.6 -1.6 L10 0 L1.6 1.6 L0 10 L-1.6 1.6 L-10 0 L-1.6 -1.6Z" />
  </svg>
);

const Holly = ({ flip }) => (
  <svg className={`holly${flip ? " holly--flip" : ""}`} aria-hidden="true">
    <use href="#holly" />
  </svg>
);

// khoá cũ không còn dùng. Đổi sang bộ 9 ô (12/2026): ô, quê, ván chơi và lịch sử theo bộ ô cũ bỏ hết.
// Trang /santa đổi từ 8 ô sang 5 ô: bỏ ô, ván chơi, lịch sử của bản 8 ô; rồi mỗi ô trò chơi chỉ ra 1 lần: bỏ bản .v2.
// Trang chính thêm ô 10 "Quà từ ông già Noel": bỏ bộ ô .v3 (ván chơi, lịch sử giữ nguyên).
const OLD_KEYS = [
  "xxnoel.theme",
  "xxnoel.tasks.v2",
  "xxnoel.tasks.v3",
  "xxnoel.tasks.v4",
  "xxnoel.tasks.v5",
  "xxnoel.tasks.v6",
  "xxnoel.tasks.v7",
  "xxnoel.hometowns.v1",
  "xxnoel.game.v1",
  "xxnoel.history.v1",
  "xxsanta.tasks.v1",
  "xxsanta.game.v1",
  "xxsanta.history.v1",
  "xxsanta.tasks.v2",
  "xxsanta.game.v2",
  "xxsanta.history.v2",
  "xxsanta.tasks.v3",
  "xxsanta.game.v3",
  "xxsanta.history.v3",
];

/*
 * game: vòng quay của trang (xem src/games.js) — { conf: nội dung trong config.js, keys: khoá lưu trình duyệt }.
 * Trang chính dùng khoá .v3 / .v2: máy từng mở bản cũ cũng nhận bộ ô mới, danh sách quê mới và vào ván sạch
 * (không mang theo người / tháng / quê đã ra lúc chạy thử với bộ ô cũ).
 */
export default function App({ game, onSwitchGame }) {
  const { conf, keys } = game;
  const defaults = useMemo(
    () => ({
      tasks: conf.tasks.slice(0, MAX_TASKS).map(cleanTask),
      players: cleanList(conf.players),
      hometowns: cleanList(conf.hometowns),
    }),
    [conf]
  );
  const [tasks, setTasks] = useStoredState(keys.tasks, () => defaults.tasks, validTasks);
  const [storedPlayers, setStoredPlayers] = useStoredState(keys.players, null, validList);
  const [storedTowns, setStoredTowns] = useStoredState(keys.towns, null, validList);
  const [used, setUsed] = useStoredState(keys.game, {}, validUsed); // những gì đã ra, theo nhóm + ô đã ra ở vòng đầu
  const [history, setHistory] = useStoredState(keys.history, [], validHistory);
  const [muted, setMuted] = useStoredState("xxnoel.muted", false, (v) => (typeof v === "boolean" ? v : undefined));
  // khoá .v2: mọi máy (kể cả máy từng chọn giao diện khác) mở lại đều vào Đêm tuyết mặc định
  const [theme, setTheme] = useStoredState("xxnoel.theme.v2", validTheme(config.theme) || "night", validTheme);
  // chất lượng đồ hoạ: người dùng chọn "auto" | "high" | "low" | "min"; "auto" tự hạ dần nếu máy chạy chậm
  const [qualitySetting, setQualitySetting] = useStoredState("xxnoel.quality", "auto", validQuality);
  const [autoQ, setAutoQ] = useState(autoQuality);
  const quality = qualitySetting === "auto" ? autoQ : qualitySetting;
  const lite = quality !== "high";
  const minimal = quality === "min"; // Siêu nhẹ: không cảnh 3D, không tuyết rơi, không sao băng
  const [result, setResult] = useState(null); // { index, pick: { type, value } | null, from: { x, y } }
  // từ lúc vòng quay dừng tới lúc thẻ kết quả mở: khung bên phải chưa hiện kết quả mới (tránh lộ trước)
  const [revealing, setRevealing] = useState(false);
  const [spinning, setSpinning] = useState(false); // từ lúc bấm QUAY tới lúc vòng quay dừng
  const [announce, setAnnounce] = useState("");
  const [dialog, setDialog] = useState(null); // "settings" | "history" | null
  const [use3D, setUse3D] = useState(true); // tắt nếu trình duyệt không chạy được WebGL
  const disable3D = useCallback(() => setUse3D(false), []);
  const show3D = use3D && !minimal; // không có cảnh 3D thì dùng bản trang trí vẽ tĩnh (SVG)
  const wheel = useRef(null);
  const snow = useRef(null);

  setSoundMuted(muted);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    document.title = conf.pageTitle || HOME_TITLE;
  }, [conf]);

  // khoá cũ không còn dùng: dọn khỏi bộ nhớ trình duyệt
  useEffect(() => {
    try {
      OLD_KEYS.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* trình duyệt chặn bộ nhớ: bỏ qua */
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.quality = quality;
  }, [quality]);

  // chế độ tự động: đo khung hình sau màn mở đầu, máy chậm thì hạ một bậc (Đẹp nhất → Nhẹ → Siêu nhẹ) và nhớ
  // cho lần sau. Hạ xong thì đo lại: ở bậc Nhẹ mà vẫn chậm thì xuống Siêu nhẹ.
  // Bậc mới chỉ áp dụng lúc rảnh: đổi chất lượng là dựng lại cảnh, làm giữa lượt quay / lúc thẻ kết quả đang mở
  // thì cả phòng thấy cảnh nền đổi khác ngay giữa chừng (trước đây trông như trang bị tải lại).
  const [nextAutoQ, setNextAutoQ] = useState(null);
  useEffect(() => {
    if (qualitySetting !== "auto" || autoQ === "min" || nextAutoQ) return undefined;
    return watchFrames(() => {
      const next = lighter(autoQ);
      rememberAuto(next);
      setNextAutoQ(next);
    });
  }, [qualitySetting, autoQ, nextAutoQ]);
  const idle = !spinning && !revealing && !result && !dialog;
  useEffect(() => {
    if (!nextAutoQ || !idle) return;
    setAutoQ(nextAutoQ);
    setNextAutoQ(null);
  }, [nextAutoQ, idle]);

  // chuẩn bị âm thanh sau màn mở đầu, lúc trang đang rảnh (tránh khựng ở lần quay đầu tiên)
  useEffect(() => {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1));
    const timer = setTimeout(() => idle(warmUpAudio, { timeout: 3000 }), 4500);
    return () => clearTimeout(timer);
  }, []);

  // nhạc nền: bấm QUAY thì dừng; vòng quay dừng, chuông kết quả kêu xong thì phát lại từ đầu (playMusic tự chờ chuông),
  // rồi chạy liền mạch qua lúc thẻ kết quả mở, đóng thẻ, mở ⚙… cho tới lần quay sau.
  useEffect(() => {
    if (spinning || muted || !config.music?.src) return undefined;
    playMusic(config.music);
    return stopMusic;
  }, [spinning, muted]);

  const lists = useMemo(
    () => ({ players: storedPlayers ?? defaults.players, hometowns: storedTowns ?? defaults.hometowns }),
    [storedPlayers, storedTowns, defaults]
  );
  const available = useMemo(() => availability(tasks, lists, used), [tasks, lists, used]);
  // vòng đầu: mọi ô ra đủ 1 lượt rồi mới quay ngẫu nhiên hoàn toàn; các ô trong firstRoundOrder ra trước, đúng thứ tự.
  // Trang /santa (firstRound: false) bỏ vòng đầu: mỗi lượt rút 1 lá thăm trong các lượt còn lại của các ô
  // (xem spinPool trong lib/game.js). Tính lại mỗi lần vẽ: nút chuyển vòng quay đổi `game` mà không dựng lại App.
  const firstRound = conf.firstRound !== false;
  const order = conf.firstRoundOrder;
  const pool = useMemo(
    () => spinPool(tasks, available, used, { firstRound, order }),
    [tasks, available, used, firstRound, order]
  );
  const anyLeft = available.some(Boolean);
  // trang /santa: khung bên phải hiện còn bao nhiêu người chưa được chọn (người đã chọn bị loại khỏi danh sách)
  const people = conf.showPeopleLeft ? peopleLeft(tasks, lists, used) : null;
  const canSpin = !result && !revealing && !dialog && anyLeft;

  const handleResult = useCallback(
    (index, geo) => {
      const task = tasks[index];
      // bốc ngay khi vòng quay dừng và lưu lại, để lỡ tải lại trang cũng không mất kết quả
      const d = draw(task, lists, used);
      const pick = d
        ? { type: activeRule(task, lists).pick, value: d.display, values: d.shown, label: task.pickLabel }
        : null;
      // ô này đã ra ở vòng đầu (lượt vẫn tính vào luật của ô); ô có limit được đếm thêm 1 lần trúng
      setUsed(recordSpin(d ? d.used : used, task));
      const t = Date.now();
      setHistory((h) => [{ n: index + 1, title: task.title, ...(d ? { pick: d.display } : {}), t }, ...h].slice(0, HISTORY_MAX));
      // đủ để bỏ lượt: trả lại danh sách "đã ra" (cả ô đã ra ở vòng đầu, số lần trúng) như trước lượt này, xoá dòng
      // lịch sử; ô có bốc thì lượt quay lại vào đúng ô này và bốc giá trị khác (undoSpin trong lib/game.js)
      const undo = { used: undoSpin(used, task, d ? d.values : []), t, again: d ? task.title : null };
      setAnnounce(`Dừng ở ô số ${index + 1}: ${task.title}.${d ? ` Kết quả: ${d.display}.` : ""}`);
      setRevealing(true);
      setSpinning(false);
      snow.current?.celebrate(geo);
      playChime();
      // giữ một nhịp cho cả phòng nhìn ô trúng sáng lên rồi mới mở thẻ; thẻ bay ra từ chỗ kim chỉ
      const from = { x: geo.pointer.x - window.innerWidth / 2, y: geo.pointer.y - window.innerHeight / 2 };
      setTimeout(
        () => {
          setResult({ index, pick, from, undo });
          setRevealing(false);
        },
        reduceMotion ? 80 : 1000
      );
    },
    [tasks, lists, used, setHistory, setUsed]
  );

  // bỏ lượt vừa rồi: ô không bị trừ lượt, người / tháng / quê vừa bốc được trả lại danh sách, lịch sử xoá dòng đó;
  // ô có bốc thì lượt quay tiếp theo vào lại đúng ô đó, chỉ bốc lại
  const undoResult = useCallback(() => {
    const undo = result?.undo;
    if (!undo) return;
    setUsed(undo.used);
    setHistory((h) => h.filter((x) => x.t !== undo.t));
    setAnnounce(
      undo.again ? `Đã bỏ lượt vừa rồi. Lượt quay lại sẽ vào ô ${undo.again} và bốc lại.` : "Đã bỏ lượt quay vừa rồi."
    );
    wheel.current?.clearWin();
    setResult(null);
  }, [result, setUsed, setHistory]);

  // Space để quay, F để bật/tắt toàn màn hình, M để bật/tắt âm thanh
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || e.metaKey || e.ctrlKey || e.altKey) return;
      // M dùng được cả lúc thẻ kết quả đang mở: nhạc nền phát cả lúc đó, MC cần tắt được để nói
      if (e.key === "m" || e.key === "M") {
        setMuted((m) => !m);
        return;
      }
      if (document.querySelector("dialog[open]")) return;
      if (e.code === "Space") {
        e.preventDefault();
        wheel.current?.spin();
      } else if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [setMuted]);

  return (
    <>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <symbol id="holly" viewBox="-50 -34 100 52" dangerouslySetInnerHTML={{ __html: HOLLY }} />
      </svg>

      {/* xe tuần lộc SVG chỉ bay khi không có cảnh 3D (cảnh 3D có xe riêng); Siêu nhẹ thì không bay */}
      <Sky sleigh={!use3D && !minimal} lite={lite} minimal={minimal} theme={theme} />
      <SnowCanvas ref={snow} lite={lite} minimal={minimal} />
      {show3D ? (
        // đổi chất lượng: Scene3D tự dựng cảnh mới chồng lên cảnh cũ rồi mới gỡ cảnh cũ (không chớp)
        <Scene3D onFail={disable3D} quality={quality} />
      ) : (
        <>
          <Ground />
          <Garland />
        </>
      )}
      <Toolbar
        muted={muted}
        onMute={() => setMuted((m) => !m)}
        onHistory={() => setDialog("history")}
        onSettings={() => setDialog("settings")}
        switchTo={otherGame(game)}
        canSwitch={idle}
        onSwitch={(to) => {
          setAnnounce(`Đã chuyển sang ${to.conf.title}.`);
          onSwitchGame?.(to);
        }}
      />

      <main className="layout">
        <div className="left">
          <header className="top">
            <div className="tags">
              <figure className="tag" style={{ "--sway": -1 }}>
                <span className="tag-string" aria-hidden="true" />
                <div className="tag-card">
                  <img src="/assets/secomus-logo.png" alt="Secomus" width="900" height="547" />
                </div>
              </figure>
              <figure className="tag" style={{ "--sway": 1 }}>
                <span className="tag-string" aria-hidden="true" />
                <div className="tag-card">
                  <div className="bogos-mark" role="img" aria-label="BOGOS" />
                </div>
              </figure>
            </div>

            <p className="merry">
              <Holly />
              <span className="merry-text">
                {conf.merry}
                <Glint x="12%" y="18%" d="3.1s" />
                <Glint x="88%" y="30%" d="5.4s" />
              </span>
              <Holly flip />
            </p>
            <h1 className="title" aria-label={conf.title}>
              <span aria-hidden="true">
                {Array.from(conf.title.normalize("NFC")).map((ch, i) => (
                  <span key={i} className="ch" style={{ "--i": i }}>
                    {ch === " " ? "\u00a0" : ch}
                  </span>
                ))}
              </span>
              <Glint x="4%" y="14%" d="2.4s" />
              <Glint x="31%" y="72%" d="3.7s" />
              <Glint x="55%" y="8%" d="4.6s" />
              <Glint x="79%" y="66%" d="2.9s" />
              <Glint x="97%" y="20%" d="5.9s" />
            </h1>
            <p className="subtitle">{conf.subtitle}</p>
          </header>

          <section className="stage" aria-label="Vòng quay">
            <Wheel
              key={game.id}
              ref={wheel}
              tasks={tasks}
              available={available}
              pool={pool}
              canSpin={canSpin}
              onSpinStart={() => setSpinning(true)}
              onResult={handleResult}
              showWreath={!show3D}
            />
            {!anyLeft && (
              <p className="game-over">Các ô đều đã hết lượt. Mở ⚙ Cài đặt → “Bắt đầu ván mới” để chơi tiếp.</p>
            )}
            <p className="sr-only" aria-live="assertive">{announce}</p>
          </section>
        </div>
        <ResultsPanel history={revealing ? history.slice(1) : history} tasks={tasks} people={people} />
      </main>

      <footer className="foot">Merry Christmas &amp; Happy New Year 2027 · Secomus × BOGOS</footer>

      <ResultDialog
        result={result}
        tasks={tasks}
        onUndo={undoResult}
        onClose={() => {
          setResult(null);
          wheel.current?.rest();
          wheel.current?.focus();
        }}
      />
      <HistoryDialog
        open={dialog === "history"}
        history={history}
        onClear={() => setHistory([])}
        onClose={() => setDialog(null)}
      />
      <SettingsDialog
        open={dialog === "settings"}
        tasks={tasks}
        lists={lists}
        used={used}
        firstRound={firstRound}
        defaults={defaults}
        theme={theme}
        onTheme={setTheme}
        quality={quality}
        qualitySetting={qualitySetting}
        onQuality={setQualitySetting}
        onSave={(next) => {
          setTasks(next.tasks);
          setStoredPlayers(sameList(next.players, defaults.players) ? null : next.players);
          setStoredTowns(sameList(next.hometowns, defaults.hometowns) ? null : next.hometowns);
          setDialog(null);
        }}
        onNewGame={() => {
          setUsed({});
          setHistory([]);
        }}
        onClose={() => setDialog(null)}
      />
    </>
  );
}
