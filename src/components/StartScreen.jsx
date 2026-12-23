// Màn "Bắt đầu": chỉ hiện khi trình duyệt chặn tiếng lúc mở trang (xem main.jsx). Cả màn hình là một nút: bấm chỗ nào,
// hay gõ Space / Enter, cũng vào trang và mở khoá âm thanh (lib/sound.js nghe lần bấm này).
export default function StartScreen({ conf, onStart }) {
  return (
    <button type="button" className="start" autoFocus onClick={onStart}>
      <span className="start-merry">{conf.merry}</span>
      <span className="start-title">{conf.title}</span>
      <span className="roll-btn start-cta">Bắt đầu</span>
    </button>
  );
}
