import { StrictMode, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import StartScreen from "./components/StartScreen.jsx";
import config from "./config.js";
import { gameForPath } from "./games.js";
import { openAudio } from "./lib/sound.js";
import "./styles.css";
import "./game.css";

// "/" → vòng quay đổi quà, "/santa" → vòng quay thử thách Ông già Noel (xem src/games.js)
// Nút chuyển vòng quay đổi ngay trong trang, không tải lại: giữ toàn màn hình, cảnh 3D và tuyết đang chạy.
// replaceState chỉ đổi đường dẫn (tải lại trang vẫn mở đúng vòng quay), không thêm bước cho nút Back.
//
// Nhạc nền phải có ngay khi vào trang, nhưng trình duyệt chặn tiếng cho tới khi người dùng bấm lần đầu. Bị chặn thì hiện
// màn "Bắt đầu" trước: bấm một cái là vào trang cùng nhạc. Trang được phép tự phát, đang tắt âm thanh (phím M) hoặc
// không có nhạc nền thì vào thẳng.
const BLOCKED_AFTER = 400; // ms: quá chừng này mà chưa phát được tiếng thì coi như bị chặn
function needsAudio() {
  try {
    return !!config.music?.src && localStorage.getItem("xxnoel.muted") !== "true";
  } catch {
    return !!config.music?.src;
  }
}

function Root() {
  const [game, setGame] = useState(() => gameForPath(window.location.pathname));
  const [phase, setPhase] = useState(() => (needsAudio() ? "checking" : "open")); // "checking" | "blocked" | "open"
  const open = useCallback(() => setPhase("open"), []);
  useEffect(() => {
    if (phase !== "checking") return undefined;
    openAudio(config.music).then(open);
    const timer = setTimeout(() => setPhase((p) => (p === "checking" ? "blocked" : p)), BLOCKED_AFTER);
    return () => clearTimeout(timer);
  }, [phase, open]);
  const switchGame = useCallback((next) => {
    window.history.replaceState(null, "", next.path);
    setGame(next);
  }, []);
  if (phase === "checking") return null;
  if (phase === "blocked") return <StartScreen conf={game.conf} onStart={open} />;
  return <App game={game} onSwitchGame={switchGame} />;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
