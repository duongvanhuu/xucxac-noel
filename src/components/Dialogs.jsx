import { useEffect, useRef, useState } from "react";
import config, { MAX_TASKS, MIN_TASKS, THEMES } from "../config.js";
import { SANTA } from "../lib/art.js";
import { colorIndex } from "./Wheel.jsx";

/* <dialog> gốc của trình duyệt: có sẵn bẫy focus, phím Esc và lớp nền */
function Modal({ open, onClose, className = "", labelledBy, children }) {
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

export function ResultDialog({ result, tasks, onClose }) {
  const task = result ? tasks[result.index] : null;
  return (
    <Modal open={!!task} onClose={onClose} className="result" labelledBy="resultTitle">
      {task && (
        <div className="result-wrap">
          <svg className="santa" viewBox="0 0 220 132" aria-hidden="true" dangerouslySetInnerHTML={{ __html: SANTA }} />
          <div className="candy">
            <div className="result-inner">
              <Num index={result.index} total={tasks.length} className="result-num" bauble />
              <p className="result-kicker">
                {result.name ? `${result.name} · ` : ""}Thử thách của bạn
              </p>
              <h2 className="result-title" id="resultTitle">{task.title}</h2>
              <p className="result-desc">{task.desc}</p>
              <form method="dialog">
                <button className="roll-btn roll-btn--sm" autoFocus>Tiếp tục</button>
              </form>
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

function SettingsForm({ tasks, theme, onTheme, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => tasks.map((t) => ({ ...t })));
  const lastInput = useRef(null);
  const focusLast = useRef(false);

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
        onSave(
          draft.map((t, i) => ({ title: t.title.trim() || `Thử thách ${i + 1}`, desc: t.desc.trim() }))
        );
      }}
    >
      <div className="settings-head">
        <h2 id="settingsTitle">Cài đặt vòng quay</h2>
        <p>Thay đổi được lưu trên trình duyệt của máy này.</p>
      </div>

      <div className="settings-fields">
        <p className="settings-section" style={{ marginTop: 0 }}>Giao diện</p>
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
                placeholder="Mô tả (không bắt buộc)"
                aria-label={`Mô tả thử thách ô ${i + 1}`}
                value={t.desc}
                onChange={(e) => update(i, { desc: e.target.value })}
              />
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
          onClick={() => setDraft(config.tasks.slice(0, MAX_TASKS).map((t) => ({ ...t })))}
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

export function SettingsDialog({ open, tasks, theme, onTheme, onSave, onClose }) {
  return (
    <Modal open={open} onClose={onClose} className="settings" labelledBy="settingsTitle">
      <div className="candy">
        <SettingsForm tasks={tasks} theme={theme} onTheme={onTheme} onSave={onSave} onCancel={onClose} />
      </div>
    </Modal>
  );
}
