import { useCallback, useEffect, useState } from "react";

export const reduceMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// state lưu vào localStorage; validate(value) trả về giá trị hợp lệ hoặc undefined
export function useStoredState(key, fallback, validate) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        const ok = validate ? validate(parsed) : parsed;
        if (ok !== undefined) return ok;
      }
    } catch {
      /* dữ liệu hỏng hoặc chế độ riêng tư */
    }
    return typeof fallback === "function" ? fallback() : fallback;
  });
  const set = useCallback(
    (next) => {
      setValue((prev) => {
        const resolved = typeof next === "function" ? next(prev) : next;
        try {
          localStorage.setItem(key, JSON.stringify(resolved));
        } catch {
          /* bỏ qua */
        }
        return resolved;
      });
    },
    [key]
  );
  return [value, set];
}

// bề rộng khung nhìn không tính thanh cuộn. Không dùng innerWidth: trên điện thoại innerWidth nở theo nội dung,
// dây kim tuyến rộng theo nó sẽ giữ trang rộng hơn màn hình (phải cuộn ngang, trang bị thu nhỏ)
const viewWidth = () => document.documentElement.clientWidth || window.innerWidth;

export function useWindowWidth() {
  const [width, setWidth] = useState(viewWidth);
  useEffect(() => {
    let timer;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setWidth(viewWidth()), 120);
    };
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);
  return width;
}
