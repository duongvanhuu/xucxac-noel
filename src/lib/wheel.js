// Hình học vòng quay (không phụ thuộc React, chạy được trong `npm test`).
export const mod = (a, m) => ((a % m) + m) % m;

/*
 * Kim chỉ nằm bên phải (góc 0), ô i có tâm ở góc i * (360 / n) + rot.
 * Chữ trên ô chạy từ tâm ra vành, nên ô nào có tâm ở nửa trái (90°..270°) thì chữ bị lộn ngược:
 * trả về chuỗi "0"/"1" — "1" là ô cần lật chữ 180° cho đọc xuôi.
 */
export const flipKeyFor = (n, rot) =>
  Array.from({ length: n }, (_, i) => {
    const a = mod(i * (360 / n) + rot, 360);
    return a > 90.5 && a < 269.5 ? "1" : "0";
  }).join("");
