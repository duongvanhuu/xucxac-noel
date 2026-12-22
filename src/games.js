/*
 * Các vòng quay của trang, chọn theo đường dẫn:
 *   /        → vòng quay đổi quà (config mặc định trong src/config.js)
 *   /santa   → vòng quay thử thách Ông già Noel (`santa` trong src/config.js)
 * Mỗi vòng quay có khoá lưu trình duyệt riêng (ô, người chơi, ván chơi, lịch sử) nên chơi trang này
 * không làm ảnh hưởng trang kia. Âm thanh, giao diện, đồ hoạ là cài đặt của máy, dùng chung.
 * Thêm đường dẫn mới ở đây thì nhớ thêm vào vercel.json để Vercel trả về index.html.
 */
import config, { santa } from "./config.js";

export const MAIN = {
  id: "main",
  path: "/",
  conf: config,
  switchLabel: "Vòng đổi quà", // chữ trên nút chuyển sang vòng quay này (ở thanh công cụ của trang kia)
  // giữ nguyên các khoá cũ: máy đang chơi dở ván đổi quà không bị mất gì.
  // tasks .v7: ô 10 "Quà từ ông già Noel" ra 3 lần (lần 2, 3 trong lượt 14–20) — máy từng mở bản trước cũng nhận bộ ô mới
  keys: {
    tasks: "xxnoel.tasks.v7",
    players: "xxnoel.players.v1",
    towns: "xxnoel.hometowns.v2",
    game: "xxnoel.game.v2",
    history: "xxnoel.history.v2",
  },
};

// .v2: đổi từ 8 ô (4 ô quà) sang 5 ô (1 ô quà × 4 lượt).
// .v3: mỗi ô trò chơi chỉ ra 1 lần — máy từng mở bản trước cũng nhận bộ ô mới (kể cả bộ ô đã sửa trong ⚙)
// và vào ván sạch, để ô trò chơi đã ra ở ván cũ không được quay lại thêm lần nữa
// .v4: bỏ bốc tên, thẻ kết quả chỉ hiện tên ô — vào ván sạch để lịch sử không còn tên người của các lượt cũ
export const SANTA = {
  id: "santa",
  path: "/santa",
  conf: santa,
  switchLabel: "Vòng Santa",
  keys: {
    tasks: "xxsanta.tasks.v4",
    players: "xxsanta.players.v1",
    towns: "xxsanta.hometowns.v1",
    game: "xxsanta.game.v4",
    history: "xxsanta.history.v4",
  },
};

const GAMES = [MAIN, SANTA];

// nút chuyển vòng quay trên thanh công cụ: trang chính ↔ /santa
export const otherGame = (game) => (game.id === SANTA.id ? MAIN : SANTA);

// "/santa", "/santa/", "/Santa" đều ra vòng quay santa; đường dẫn lạ thì về trang chính
export function gameForPath(pathname) {
  const path = String(pathname || "/").replace(/\/+$/, "").toLowerCase() || "/";
  return GAMES.find((g) => g.path === path) || MAIN;
}
