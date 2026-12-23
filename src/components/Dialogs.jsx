import { useEffect, useRef, useState } from "react";
import { MAX_TASKS, MIN_TASKS, THEMES } from "../config.js";
import { SANTA } from "../lib/art.js";
import { availability, cellKey, firstRoundLeft, limitSummary, parseList, poolSummary, ruleLabel, SEEN } from "../lib/game.js";
import { colorIndex } from "./Wheel.jsx";

/* <dialog> gốc của trình duyệt: có sẵn bẫy focus, phím Esc và lớp nền */
function Modal({ open, onClose, className = "", labelledBy, style, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dlg = ref.current;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`card-dialog ${className}`}
      aria-labelledby={labelledBy}
      style={style}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close(); // bấm ra ngoài thẻ để đóng
      }}
    >
      {open && children}
    </dialog>
  );
}

// số thứ tự ô (dùng trong phần cài đặt); bauble = quả châu cùng màu ô, không hiện số
export function Num({ index, total, className = "", bauble = false }) {
  const cls = `num c${colorIndex(index, total)} ${className}`;
  if (bauble) return <span className={`${cls} bauble`} aria-hidden="true" />;
  return <span className={cls}>{index + 1}</span>;
}

const PICK_LABEL = { person: "Người được chọn", month: "Tháng sinh", hometown: "Quê" };
const PICK_MANY = { person: "người được chọn", month: "tháng", hometown: "quê" };

/* Kết quả bốc (người / tháng / quê) hiện ngay khi thẻ mở; bốc nhiều người thì mỗi tên một dòng, lần lượt hiện ra */
function PickValue({ pick }) {
  const many = pick.values?.length > 1 ? pick.values : null;
  return (
    <div className={`pick pick--${pick.type}${many ? " pick--many" : ""}`}>
      <p className="pick-label">{pick.label || (many ? `${many.length} ${PICK_MANY[pick.type]}` : PICK_LABEL[pick.type])}</p>
      {many ? (
        <ol className="pick-names">
          {many.map((v, k) => (
            <li key={k}>
              <span style={{ "--k": k }}>{v}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="pick-value">
          <span>{pick.value}</span>
        </p>
      )}
    </div>
  );
}

/* Bỏ lượt: bấm một lần thì hỏi lại ngay trên nút, bấm lần nữa (trong 4 giây) mới bỏ lượt.
   Ô có bốc (again): ô không bị trừ lượt, lượt quay lại vào đúng ô này và bốc lại — nhãn nút nói rõ điều đó. */
function UndoButton({ onUndo, again }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return undefined;
    const timer = setTimeout(() => setAsking(false), 4000);
    return () => clearTimeout(timer);
  }, [asking]);
  return (
    <button
      type="button"
      className={`undo-btn${asking ? " is-asking" : ""}`}
      onClick={() => (asking ? onUndo() : setAsking(true))}
    >
      {asking ? "Bấm lần nữa để bỏ lượt này" : again ? "Bỏ lượt này, quay lại để bốc lại" : "Quay nhầm? Bỏ lượt này"}
    </button>
  );
}

export function ResultDialog({ result, tasks, onClose, onUndo }) {
  const task = result ? tasks[result.index] : null;
  return (
    <Modal
      open={!!task}
      onClose={onClose}
      className={`result${result?.pick ? " has-pick" : ""}${result?.pick?.values?.length > 1 ? " has-many" : ""}`}
      labelledBy="resultTitle"
      // thẻ bay ra từ chỗ kim chỉ (toạ độ so với giữa màn hình)
      style={result?.from ? { "--fx": `${Math.round(result.from.x)}px`, "--fy": `${Math.round(result.from.y)}px` } : undefined}
    >
      {task && (
        <div className="result-wrap">
          <svg className="santa" viewBox="0 0 220 132" aria-hidden="true" dangerouslySetInnerHTML={{ __html: SANTA }} />
          <div className="candy">
            <div className="result-inner">
              <Num index={result.index} total={tasks.length} className="result-num" bauble />
              <p className="result-kicker">Ô số {result.index + 1}</p>
              <h2 className="result-title" id="resultTitle">{task.title}</h2>
              {result.pick && <PickValue pick={result.pick} />}
              {/* mô tả luật (desc) không hiện trên thẻ: MC tự nói luật, mô tả chỉ là ghi chú trong ⚙ */}
              <form method="dialog">
                <button className="roll-btn roll-btn--sm" autoFocus>Tiếp tục</button>
              </form>
              {result.undo && onUndo && <UndoButton key={result.undo.t} onUndo={onUndo} again={!!result.undo.again} />}
            </div>
          </div>
          <span className="mitt mitt-l" aria-hidden="true" />
          <span className="mitt mitt-r" aria-hidden="true" />
        </div>
      )}
    </Modal>
  );
}

const fmtTime = (ts) => new Date(ts).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

export function HistoryDialog({ open, history, onClear, onClose }) {
  return (
    <Modal open={open} onClose={onClose} className="history-dlg" labelledBy="historyTitle">
      <div className="candy">
        <div className="history-inner">
          <div className="history-head">
            <h2 id="historyTitle">Lượt quay gần đây</h2>
            <span className="history-count">{history.length ? `${history.length} lượt` : ""}</span>
          </div>
          <ul className="history-list">
            {history.length === 0 && <li className="history-empty">Chưa có lượt nào — ai sẽ là người mở màn?</li>}
            {history.map((h) => (
              <li key={h.t}>
                <span className={`h-n bauble c${(h.n - 1) % 3}`} aria-hidden="true" />
                <span>
                  {h.name && <span className="h-name">{h.name} · </span>}
                  <span className="h-task">{h.title}</span>
                  {h.pick && <span className="h-pick"> · {h.pick}</span>}
                </span>
                <time dateTime={new Date(h.t).toISOString()}>{fmtTime(h.t)}</time>
              </li>
            ))}
          </ul>
          <div className="settings-actions">
            <button
              type="button"
              className="ghost-btn"
              disabled={!history.length}
              onClick={() => {
                if (window.confirm("Xoá toàn bộ lịch sử lượt quay?")) onClear();
              }}
            >
              Xoá lịch sử
            </button>
            <span className="spacer" />
            <form method="dialog">
              <button className="roll-btn roll-btn--sm">Đóng</button>
            </form>
          </div>
        </div>
      </div>
    </Modal>
  );
}

// vòng đầu: bao nhiêu ô đã ra, còn ô nào chưa ra
function FirstRound({ tasks, lists, used }) {
  const left = firstRoundLeft(tasks, availability(tasks, lists, used), used);
  const seen = new Set(used[SEEN] || []);
  const done = tasks.filter((t) => seen.has(cellKey(t))).length;
  return (
    <li>
      <span className="gs-cells">Vòng đầu</span>
      <span className="gs-count">
        {done}/{done + left.length}
      </span>
      <span className="gs-list">
        {left.length
          ? `Mỗi ô ra 1 lượt trước rồi mới quay ngẫu nhiên. Chưa ra: ô ${left.map((i) => i + 1).join(", ")}`
          : "Mọi ô đã ra đủ 1 lượt, giờ quay ngẫu nhiên."}
      </span>
    </li>
  );
}

// firstRound = false (trang /santa): không có vòng đầu nên không hiện dòng "Vòng đầu"
function GameStatus({ tasks, lists, used, firstRound = true, onNewGame }) {
  const summary = poolSummary(tasks, lists, used);
  const limits = limitSummary(tasks, used);
  return (
    <>
      <p className="settings-section" style={{ marginTop: 0 }}>Tình hình ván</p>
      <ul className="game-status">
        {firstRound && <FirstRound tasks={tasks} lists={lists} used={used} />}
        {summary.map((g) => (
          <li key={g.pool}>
            <span className="gs-cells">Ô {g.cells.join(", ")}</span>
            <span className="gs-count">
              {g.count}/{g.total}
            </span>
            <span className="gs-list">{g.shown.length ? g.shown.join(", ") : "Chưa ra lượt nào"}</span>
          </li>
        ))}
        {limits.map((g) => (
          <li key={g.title}>
            <span className="gs-cells">Ô {g.cells.join(", ")}</span>
            <span className="gs-count">
              {g.count}/{g.total}
            </span>
            <span className="gs-list">
              {g.title}: {g.count < g.total ? `còn ${g.total - g.count} lần` : "đã ra đủ số lần"}
            </span>
          </li>
        ))}
      </ul>
      <div>
        <button
          type="button"
          className="ghost-btn"
          onClick={() => {
            if (window.confirm("Bắt đầu ván mới? Danh sách người, tháng, quê đã ra, các ô đã ra ở vòng đầu và lịch sử quay sẽ bị xoá.")) onNewGame();
          }}
        >
          Bắt đầu ván mới
        </button>
      </div>
    </>
  );
}

const QUALITY_OPTIONS = [
  { id: "auto", label: "Tự động" },
  { id: "high", label: "Đẹp nhất" },
  { id: "low", label: "Nhẹ (máy yếu)" },
  { id: "min", label: "Siêu nhẹ (máy rất yếu)" },
];
const QUALITY_NAMES = { high: "Đẹp nhất", low: "Nhẹ", min: "Siêu nhẹ" };
const QUALITY_HINTS = {
  high: "Đầy đủ hiệu ứng: bóng đổ, khử răng cưa, độ nét cao.",
  low: "Cho laptop yếu hoặc máy chiếu: tắt bóng đổ, giảm độ nét cảnh 3D, ít tuyết và sao băng hơn.",
  min: "Ít hiệu ứng nhất: không cảnh 3D (dùng hình vẽ tĩnh), không tuyết rơi, không sao băng; đèn và chữ đứng yên. Vòng quay và pháo giấy khi trúng vẫn giữ.",
};
const qualityHint = (setting, quality) =>
  setting === "auto"
    ? `Đang dùng: ${QUALITY_NAMES[quality]}. Máy chạy chậm sẽ tự giảm hiệu ứng (Nhẹ, rồi Siêu nhẹ).`
    : QUALITY_HINTS[setting];

function SettingsForm({ tasks, lists, used, firstRound, defaults, theme, onTheme, quality, qualitySetting, onQuality, onSave, onNewGame, onCancel }) {
  const [draft, setDraft] = useState(() => tasks.map((t) => ({ ...t })));
  const [playersText, setPlayersText] = useState(() => lists.players.join("\n"));
  const [townsText, setTownsText] = useState(() => lists.hometowns.join("\n"));
  const playerCount = parseList(playersText).length;
  const townCount = parseList(townsText).length;
  // vòng quay không có ô bốc quê (trang /santa) thì không cần ô nhập danh sách quê
  const showTowns = lists.hometowns.length > 0 || draft.some((t) => t.rule?.pick === "hometown");
  // không ô nào bốc người (trang /santa chỉ hiện tên ô) thì cũng không cần ô nhập danh sách người chơi
  const showPlayers = draft.some((t) => t.rule?.pick === "person");
  const lastInput = useRef(null);
  const focusLast = useRef(false);
  const fields = useRef(null);

  // vùng cuộn: đánh dấu còn nội dung phía trên / phía dưới để CSS làm mờ mép tương ứng
  // (không có dấu hiệu này, hàng bị cắt ngang ở mép dưới trông như lỗi giao diện)
  useEffect(() => {
    const el = fields.current;
    if (!el) return undefined;
    const update = () => {
      el.dataset.above = el.scrollTop > 2 ? "1" : "0";
      el.dataset.below = el.scrollTop + el.clientHeight < el.scrollHeight - 2 ? "1" : "0";
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  });

  useEffect(() => {
    if (focusLast.current) {
      focusLast.current = false;
      lastInput.current?.focus();
    }
  }, [draft.length]);

  const update = (i, patch) => setDraft((d) => d.map((t, k) => (k === i ? { ...t, ...patch } : t)));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          tasks: draft.map((t, i) => ({
            ...(t.id ? { id: t.id } : {}),
            title: t.title.trim() || `Thử thách ${i + 1}`,
            desc: t.desc.trim(),
            ...(t.rule ? { rule: t.rule } : {}),
            ...(t.limit ? { limit: t.limit } : {}),
            ...(t.turns ? { turns: t.turns } : {}),
            ...(t.after ? { after: t.after } : {}),
            ...(t.window ? { window: t.window } : {}),
            ...(t.gap ? { gap: t.gap } : {}),
            ...(t.pickLabel ? { pickLabel: t.pickLabel } : {}),
          })),
          players: parseList(playersText),
          hometowns: parseList(townsText),
        });
      }}
    >
      <div className="settings-head">
        <h2 id="settingsTitle">Cài đặt vòng quay</h2>
        <p>Thay đổi được lưu trên trình duyệt của máy này.</p>
      </div>

      <div className="settings-fields" ref={fields}>
        <GameStatus tasks={tasks} lists={lists} used={used} firstRound={firstRound} onNewGame={onNewGame} />

        <p className="settings-section">Giao diện</p>
        <div className="themes">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className="theme-btn"
              aria-pressed={theme === t.id}
              onClick={() => onTheme(t.id)}
            >
              <i style={{ background: t.swatch }} />
              {t.label}
            </button>
          ))}
        </div>

        <p className="settings-section">Đồ hoạ</p>
        <div className="themes">
          {QUALITY_OPTIONS.map((q) => (
            <button
              key={q.id}
              type="button"
              className="theme-btn quality-btn"
              aria-pressed={qualitySetting === q.id}
              onClick={() => onQuality(q.id)}
            >
              {q.label}
            </button>
          ))}
        </div>
        <p className="s-hint">{qualityHint(qualitySetting, quality)}</p>

        <p className="settings-section">Các ô thử thách</p>
        {draft.map((t, i) => (
          <div className="s-row" key={i}>
            <Num index={i} total={draft.length} />
            <div className="s-inputs">
              <input
                ref={i === draft.length - 1 ? lastInput : null}
                type="text"
                maxLength={40}
                required
                placeholder="Tên thử thách"
                aria-label={`Tên thử thách ô ${i + 1}`}
                value={t.title}
                onChange={(e) => update(i, { title: e.target.value })}
              />
              <textarea
                rows={2}
                maxLength={240}
                placeholder="Ghi chú luật cho MC (không hiện trên thẻ kết quả)"
                aria-label={`Ghi chú luật ô ${i + 1}`}
                value={t.desc}
                onChange={(e) => update(i, { desc: e.target.value })}
              />
              {(t.rule || t.limit || t.turns || t.after || t.window) && <p className="s-rule">{ruleLabel(draft, i)}</p>}
            </div>
            <button
              type="button"
              className="s-del"
              title="Xoá ô này"
              aria-label={`Xoá ô ${i + 1}`}
              disabled={draft.length <= MIN_TASKS}
              onClick={() => setDraft((d) => d.filter((_, k) => k !== i))}
            >
              ✕
            </button>
          </div>
        ))}

        {showPlayers && (
          <>
            <label className="settings-section" htmlFor="playersList">
              Người chơi <span className="s-count">· {playerCount} người</span>
            </label>
            <textarea
              id="playersList"
              className="s-list s-list--tall"
              rows={8}
              placeholder="Mỗi dòng một người"
              value={playersText}
              onChange={(e) => setPlayersText(e.target.value)}
            />
          </>
        )}

        {showTowns && (
          <>
            <label className="settings-section" htmlFor="townsList">
              Danh sách quê <span className="s-count">· {townCount} quê</span>
            </label>
            <textarea
              id="townsList"
              className="s-list"
              rows={4}
              placeholder="Mỗi dòng một quê. Để trống thì ô mở quà cùng quê chỉ hiện luật."
              value={townsText}
              onChange={(e) => setTownsText(e.target.value)}
            />
          </>
        )}
      </div>

      <div className="settings-actions">
        <button
          type="button"
          className="ghost-btn"
          disabled={draft.length >= MAX_TASKS}
          onClick={() => {
            focusLast.current = true;
            setDraft((d) => [...d, { title: "", desc: "" }]);
          }}
        >
          + Thêm ô
        </button>
        <button
          type="button"
          className="ghost-btn"
          onClick={() => {
            setDraft(defaults.tasks.map((t) => ({ ...t })));
            setPlayersText(defaults.players.join("\n"));
            setTownsText(defaults.hometowns.join("\n"));
          }}
        >
          Khôi phục mặc định
        </button>
        <span className="spacer" />
        <button type="button" className="ghost-btn" onClick={onCancel}>Huỷ</button>
        <button type="submit" className="roll-btn roll-btn--sm">Lưu</button>
      </div>
      <p className="settings-credit">
        Mô hình người tuyết 3D:{" "}
        <a href="https://greyfroggames.itch.io/winter-snowman" target="_blank" rel="noopener noreferrer">
          “Winter Snowman”
        </a>{" "}
        © 2024 GreyFrogGames, giấy phép{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
          CC BY 4.0
        </a>
        . Đã nén lại và đổi màu mũ, khăn của người tuyết nhỏ.
      </p>
    </form>
  );
}

export function SettingsDialog({ open, tasks, lists, used, firstRound, defaults, theme, onTheme, quality, qualitySetting, onQuality, onSave, onNewGame, onClose }) {
  return (
    <Modal open={open} onClose={onClose} className="settings" labelledBy="settingsTitle">
      <div className="candy">
        <SettingsForm
          tasks={tasks}
          lists={lists}
          used={used}
          firstRound={firstRound}
          defaults={defaults}
          theme={theme}
          onTheme={onTheme}
          quality={quality}
          qualitySetting={qualitySetting}
          onQuality={onQuality}
          onSave={onSave}
          onNewGame={onNewGame}
          onCancel={onClose}
        />
      </div>
    </Modal>
  );
}
