// Hàm toán nhỏ dùng chung cho các phần vẽ trời (nightsky.js, galaxy.js).
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// chuyển mượt từ 0 (tại e0) lên 1 (tại e1); e0 > e1 thì đảo chiều
export const smooth = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
