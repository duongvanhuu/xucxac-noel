import { StrictMode, useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { gameForPath } from "./games.js";
import "./styles.css";
import "./game.css";

// "/" → vòng quay đổi quà, "/santa" → vòng quay thử thách Ông già Noel (xem src/games.js)
// Nút chuyển vòng quay đổi ngay trong trang, không tải lại: giữ toàn màn hình, cảnh 3D và tuyết đang chạy.
// replaceState chỉ đổi đường dẫn (tải lại trang vẫn mở đúng vòng quay), không thêm bước cho nút Back.
function Root() {
  const [game, setGame] = useState(() => gameForPath(window.location.pathname));
  const switchGame = useCallback((next) => {
    window.history.replaceState(null, "", next.path);
    setGame(next);
  }, []);
  return <App game={game} onSwitchGame={switchGame} />;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
