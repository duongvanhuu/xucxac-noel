/*
 * Điều phối việc tính ảnh trời (xem galaxy.js): luôn chỉ dùng kết quả của yêu cầu mới nhất.
 *   - Có yêu cầu mới trong lúc worker còn tính yêu cầu cũ (đổi cỡ cửa sổ liên tục, bật toàn màn hình):
 *     dừng worker đó ngay và tạo worker mới, khỏi chờ việc cũ tính xong.
 *   - Không tạo được worker, hoặc worker lỗi: tính trên luồng chính, và từ đó không dùng worker nữa.
 *
 * makeWorker(): đối tượng kiểu Worker ({ postMessage, terminate, onmessage, onerror }); ném lỗi nếu không được
 * compute(msg): tính trên luồng chính, trả về kết quả như worker
 * onResult(result, msg): kết quả của yêu cầu mới nhất
 * defer(fn): lên lịch chạy sau (mặc định setTimeout 0) để không tính ngay trong sự kiện resize
 */
export function createSkyJobs({ makeWorker, compute, onResult, defer = (fn) => setTimeout(fn, 0) }) {
  let worker = null;
  let busy = false;
  let usable = true;
  let alive = true;
  let last = null;
  let seq = 0;

  const direct = (msg) =>
    defer(() => {
      if (alive && last === msg) onResult({ id: msg.id, ...compute(msg) }, msg);
    });

  const spawn = () => {
    if (!usable) return null;
    let w;
    try {
      w = makeWorker();
    } catch {
      usable = false;
      return null;
    }
    w.onmessage = (e) => {
      if (worker !== w) return; // worker đã bị thay
      busy = false;
      if (alive && last && e.data.id === last.id) onResult(e.data, last);
    };
    w.onerror = (e) => {
      e?.preventDefault?.();
      w.terminate();
      if (worker !== w) return;
      worker = null;
      busy = false;
      usable = false;
      if (alive && last) direct(last);
    };
    return w;
  };

  return {
    request(view) {
      if (!alive) return;
      last = { id: ++seq, ...view };
      if (worker && busy) {
        worker.terminate();
        worker = null;
      }
      if (!worker) worker = spawn();
      if (worker) {
        busy = true;
        worker.postMessage(last);
      } else {
        direct(last);
      }
    },
    dispose() {
      alive = false;
      worker?.terminate();
      worker = null;
    },
  };
}
