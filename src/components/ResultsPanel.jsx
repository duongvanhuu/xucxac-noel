import { colorIndex } from "./Wheel.jsx";

const fmtTime = (ts) => new Date(ts).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

/* Khung nhỏ bên phải: các kết quả đã quay, mới nhất ở trên cùng */
export default function ResultsPanel({ history, tasks }) {
  const n = tasks.length;
  return (
    <aside className="results" aria-labelledby="resultsTitle">
      <div className="results-head">
        <h2 id="resultsTitle">Kết quả đã quay</h2>
        {history.length > 0 && <span className="results-count">{history.length}</span>}
      </div>
      {history.length === 0 ? (
        <p className="results-empty">Chưa có lượt quay nào.<br />Bấm QUAY để bắt đầu nhé!</p>
      ) : (
        <ol className="results-list">
          {history.map((h, i) => (
            <li key={h.t}>
              <span className={`r-n bauble c${colorIndex(h.n - 1, n)}`} aria-hidden="true" />
              <span className="r-task">
                {h.title}
                {h.pick && <span className="r-pick">{h.pick}</span>}
              </span>
              <span className="r-meta">
                <span className="r-turn">#{history.length - i}</span>
                <time dateTime={new Date(h.t).toISOString()}>{fmtTime(h.t)}</time>
              </span>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
