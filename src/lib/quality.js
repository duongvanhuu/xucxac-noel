/*
 * Chất lượng đồ hoạ:
 *   "high" — đầy đủ hiệu ứng (bóng đổ, khử răng cưa, độ nét Retina).
 *   "low"  — cho laptop yếu: cảnh 3D nhẹ (không bóng đổ, độ nét 1x, ~30 hình/giây), tuyết / sao băng ít hơn,
 *            không làm mờ nền phía sau khung kết quả.
 *   "min"  — cho máy rất yếu: không cảnh 3D (dùng hình vẽ tĩnh), không tuyết rơi, không sao băng, không xe tuần lộc;
 *            đèn, chữ, sao đứng yên. Vẫn giữ vòng quay, khoảnh khắc trúng thưởng và pháo giấy (ít hơn).
 *   "auto" — bắt đầu bằng "high"; nếu đo thấy máy chạy chậm thì hạ dần "high" → "low" → "min" và nhớ cho lần mở sau.
 */
export const QUALITIES = ["auto", "high", "low", "min"];
export const validQuality = (v) => (QUALITIES.includes(v) ? v : undefined);

// bậc nhẹ hơn kế tiếp (chế độ tự động hạ dần khi máy vẫn chậm)
export const lighter = (q) => (q === "high" ? "low" : "min");

const AUTO_KEY = "xxnoel.quality.auto";
const SLOW_FRAME_MS = 20; // trung vị khoảng cách khung hình > 20 ms (dưới ~50 hình/giây) = máy đang chậm
const MAX_GAP_MS = 1000; // khoảng nghỉ dài hơn thế là máy ngủ / bị treo tạm, không phải nhịp vẽ bình thường
const MIN_SAMPLES = 5; // 3 giây mà chưa tới 5 khung hình (lúc tab đang hiện) thì đã là rất chậm

// máy có vẻ yếu ngay từ đầu: ít nhân CPU, ít RAM, hoặc bật chế độ tiết kiệm dữ liệu
export function looksWeak(nav = typeof navigator !== "undefined" ? navigator : {}) {
  return (nav.hardwareConcurrency || 8) <= 2 || (nav.deviceMemory || 8) <= 2 || !!nav.connection?.saveData;
}

// chất lượng cho chế độ "auto" lúc mở trang: bậc đã hạ xuống ở lần trước, hoặc đoán theo cấu hình máy
export function autoQuality() {
  try {
    const saved = localStorage.getItem(AUTO_KEY);
    if (saved === "low" || saved === "min") return saved;
  } catch {
    /* chế độ riêng tư */
  }
  return looksWeak() ? "low" : "high";
}

export function rememberAuto(q) {
  try {
    localStorage.setItem(AUTO_KEY, q);
  } catch {
    /* bỏ qua */
  }
}

// intervals: khoảng cách giữa các khung hình (ms), đo lúc tab đang hiện. Bỏ khoảng nghỉ rất dài (máy ngủ);
// cần vài mẫu mới kết luận. Không bỏ khung hình chậm vài trăm ms: máy rất yếu (dưới 4 hình/giây) vẽ đúng như thế.
export function isSlow(intervals, limit = SLOW_FRAME_MS) {
  const xs = intervals.filter((x) => x > 0 && x < MAX_GAP_MS).sort((a, b) => a - b);
  if (xs.length < MIN_SAMPLES) return false;
  return xs[Math.floor(xs.length / 2)] > limit;
}

/*
 * Đo khung hình trong `span` ms (sau `delay` ms, để qua màn mở đầu); máy chậm thì gọi onSlow().
 * Nếu tab bị ẩn trong lúc đo (trình duyệt ngừng vẽ, số đo không còn đúng) thì đo lại (tối đa 3 lần). Trả về hàm huỷ.
 */
export function watchFrames(onSlow, { delay = 4500, span = 3000, tries = 3 } = {}) {
  let raf = 0;
  let timer = 0;
  let stopped = false;
  let unwatch = () => {};
  const measure = (left) => {
    const intervals = [];
    let prev = 0;
    let start = 0;
    let hidden = document.hidden;
    const onVisibility = () => {
      if (document.hidden) hidden = true;
    };
    document.addEventListener("visibilitychange", onVisibility);
    unwatch = () => document.removeEventListener("visibilitychange", onVisibility);
    const tick = (now) => {
      if (stopped) return;
      if (!start) start = now;
      if (prev) intervals.push(now - prev);
      prev = now;
      if (now - start < span) {
        raf = requestAnimationFrame(tick);
        return;
      }
      unwatch();
      const enough = intervals.filter((x) => x < MAX_GAP_MS).length >= MIN_SAMPLES;
      if (!hidden && enough) {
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
    unwatch();
  };
}
