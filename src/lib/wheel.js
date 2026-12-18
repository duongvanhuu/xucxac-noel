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

// chia tên ô thành 2 dòng sao cho dòng dài hơn ngắn nhất có thể; tên 1 chữ hoặc ≤ 9 ký tự thì giữ 1 dòng
export function splitTitle(title) {
  const text = title.trim();
  const words = text.split(/\s+/);
  if (words.length < 2 || text.length <= 9) return [text];
  let best = null;
  for (let k = 1; k < words.length; k++) {
    const a = words.slice(0, k).join(" ");
    const b = words.slice(k).join(" ");
    const score = Math.max(a.length, b.length);
    if (!best || score < best.score) best = { score, lines: [a, b] };
  }
  return best.lines;
}

/*
 * Cỡ chữ tên ô: vừa chiều dài ô (avail, từ tâm ra vành) và vừa bề ngang ô ở chỗ hẹp nhất (halfWidth).
 * Thử cả 1 dòng lẫn 2 dòng, cách nào chữ to hơn thì dùng (bằng nhau thì 2 dòng, đỡ dài).
 * Trước đây chỉ cho 2 dòng khi có ≤ 8 ô, nên 9–12 ô thì tên dài như "Chỉ định người mở quà" bị nhỏ xíu.
 */
export function labelLayout(title, avail, halfWidth) {
  const size = (lines) => {
    const longest = Math.max(...lines.map((l) => l.length), 1);
    return Math.max(4.2, Math.min(11, avail / (longest * 0.55), (halfWidth * 2 * 0.92) / (lines.length * 1.15)));
  };
  const one = [title.trim()];
  const two = splitTitle(title);
  const fsOne = size(one);
  if (two.length < 2) return { lines: one, fs: fsOne };
  const fsTwo = size(two);
  return fsTwo >= fsOne ? { lines: two, fs: fsTwo } : { lines: one, fs: fsOne };
}
