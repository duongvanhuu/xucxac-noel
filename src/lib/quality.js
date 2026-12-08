/*
 * Chất lượng đồ hoạ:
 *   "high" — đầy đủ hiệu ứng (bóng đổ, khử răng cưa, độ nét Retina).
 *   "low"  — cho laptop yếu: cảnh 3D nhẹ (không bóng đổ, độ nét 1x, ~30 hình/giây), tuyết / sao băng ít hơn,
 *            không làm mờ nền phía sau khung kết quả.
 *   "auto" — bắt đầu bằng "high"; nếu đo thấy máy chạy chậm thì tự chuyển "low" và nhớ cho lần mở sau.
 */
export const QUALITIES = ["auto", "high", "low"];
export const validQuality = (v) => (QUALITIES.includes(v) ? v : undefined);

const AUTO_KEY = "xxnoel.quality.auto";
const SLOW_FRAME_MS = 20; // trung vị khoảng cách khung hình > 20 ms (dưới ~50 hình/giây) = máy đang chậm

// máy có vẻ yếu ngay từ đầu: ít nhân CPU, ít RAM, hoặc bật chế độ tiết kiệm dữ liệu
export function looksWeak(nav = typeof navigator !== "undefined" ? navigator : {}) {
  return (nav.hardwareConcurrency || 8) <= 2 || (nav.deviceMemory || 8) <= 2 || !!nav.connection?.saveData;
}

// chất lượng cho chế độ "auto" lúc mở trang
export function autoQuality() {
  try {
    if (localStorage.getItem(AUTO_KEY) === "low") return "low";
  } catch {
    /* chế độ riêng tư */
  }
  return looksWeak() ? "low" : "high";
}

export function rememberLow() {
  try {
    localStorage.setItem(AUTO_KEY, "low");
  } catch {
    /* bỏ qua */
  }
}

// intervals: khoảng cách giữa các khung hình (ms). Bỏ các khoảng nghỉ dài (tab ẩn, máy ngủ); cần đủ mẫu mới kết luận.
export function isSlow(intervals, limit = SLOW_FRAME_MS) {
  const xs = intervals.filter((x) => x > 0 && x < 250).sort((a, b) => a - b);
  if (xs.length < 30) return false;
  return xs[Math.floor(xs.length / 2)] > limit;
}

/*
 * Đo khung hình trong `span` ms (sau `delay` ms, để qua màn mở đầu); máy chậm thì gọi onSlow().
 * Nếu tab bị ẩn nên không đủ mẫu thì đo lại (tối đa 3 lần). Trả về hàm huỷ.
 */
export function watchFrames(onSlow, { delay = 4500, span = 3000, tries = 3 } = {}) {
  let raf = 0;
  let timer = 0;
  let stopped = false;
  const measure = (left) => {
    const intervals = [];
    let prev = 0;
    let start = 0;
    const tick = (now) => {
      if (stopped) return;
      if (!start) start = now;
      if (prev) intervals.push(now - prev);
      prev = now;
      if (now - start < span) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const enough = intervals.filter((x) => x < 250).length >= 30;
      if (enough) {
        if (isSlow(intervals)) onSlow();
      } else if (left > 1) {
        timer = setTimeout(() => measure(left - 1), delay);
      }
    };
    raf = requestAnimationFrame(tick);
  };
  timer = setTimeout(() => measure(tries), delay);
  return () => {
    stopped = true;
    clearTimeout(timer);
    cancelAnimationFrame(raf);
  };
}
