# Trời đêm + Ngân Hà Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Giao diện Đêm tuyết có trời đêm như ảnh chụp: Ngân Hà lõi vàng, mây sao, bụi tối, tinh vân, Orion, trăng lưỡi liềm, núi tuyết xa; Đêm tuyết là mặc định cho mọi máy.

**Architecture:** Một module thuần `src/lib/galaxy.js` (không DOM, có test) tính sẵn hai bộ điểm ảnh RGBA ở độ phân giải thiết bị: lớp trời (quầng Ngân Hà + sao li ti) và lớp núi, cùng danh sách sao sáng. `galaxy.worker.js` chạy nó ngoài luồng chính. `NightSky.jsx` đặt ảnh lên canvas và vẽ sao sáng lấp lánh trên một canvas riêng. Thứ tự lớp trong `.sky`: trời → trăng → sao lấp lánh → sao băng → xe tuần lộc → núi.

**Tech Stack:** React 19, Vite 8 (module worker), Canvas 2D, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-08-troi-dem-ngan-ha-design.md`

## Global Constraints
- Chỉ giao diện `night` dùng trời mới; `noel` / `pine` giữ `Starfield` cũ.
- Đồ hoạ Nhẹ (`lite`): dpr 1, mật độ sao ×0.6, sao sáng không lấp lánh.
- `prefers-reduced-motion`: sao sáng không lấp lánh (vẽ một lần).
- Không vân ô vuông: không chồng gradient canvas mờ lên trời; cộng điểm ảnh bằng số thực + nhiễu dither ±0.5.
- Không đổi `ShootingStars.jsx`, xe tuần lộc, cảnh 3D, vòng quay.

## Review Focus
1. Đổi cỡ cửa sổ liên tục → kết quả worker cũ về sau không được đè kết quả mới (bỏ kết quả có id cũ).
2. Trình duyệt không tạo được module worker → vẫn vẽ được (tính ngay trên luồng chính).
3. Đổi giao diện night ↔ noel → worker và vòng lặp lấp lánh dừng hẳn, không rò.
4. Màn hình hẹp (≤ 1100, ≤ 860) → lõi Ngân Hà / Orion không chui hết sau vòng quay; trăng không đè lõi.
5. Tab ẩn → vòng lặp lấp lánh dừng (rAF tự dừng; không dùng setInterval).

---

### Task 1: `galaxy.js` — tính trời, núi, sao (thuần, có test)

**Files:**
- Create: `src/lib/galaxy.js`
- Test: `src/lib/galaxy.test.js`

**Interfaces:**
- Produces:
  - `skyLayout(W, H) → { core:{x,y}, top:{x,y}, sigma, orion:{x,y,h,rot}, horizon }` (CSS px)
  - `renderNightSky(W, H, { dpr = 1, lite = false, seed = 1225 } = {}) → { sky:{width,height,data:Uint8ClampedArray}, land:{y0,width,height,data}, ridge:Float32Array(W), bright:Float32Array (stride 6: x, y, size, alpha, tint, phase), stats:{ stars } }`; `sky.width = round(W*dpr)`; `land.y0` theo pixel thiết bị; `ridge[x]` = đỉnh núi (CSS px) tại cột x; `tint` là chỉ số vào `STAR_TINTS`.
  - `STAR_TINTS` (mảng chuỗi `"r,g,b"`), `BRIGHT_STRIDE = 6`.

- [ ] **Step 1: Viết test hỏng** — `galaxy.test.js`:
  - `deterministic`: hai lần `renderNightSky(240,150)` cho `sky.data` giống hệt.
  - `sizes`: `renderNightSky(200,120,{dpr:2})` → `sky.data.length === 400*240*4`; `land.y0 + land.height === 240`; `land.y0 > 0`.
  - `stars above ridge`: mọi sao sáng có `y < ridge[floor(x)]`.
  - `band where intended`: alpha trung bình quanh `skyLayout.core` (ô 10% cạnh, phía trên ridge) > 3 × alpha trung bình ô góc trên trái.
  - `lite fewer`: `stats.stars` lite < 0.7 × thường.
  - `orion`: có sao sáng tint cam cách điểm Betelgeuse chiếu ra < 2px.
- [ ] **Step 2:** `npm test` → FAIL (module chưa có).
- [ ] **Step 3: Cài đặt** — value noise băm số nguyên + fbm + ridged fbm. Toạ độ dải: s (0 tại lõi → 1 ở đầu trên), d (khoảng cách vuông góc, có độ cong). Độ sáng = dải Gauss × mây sao (fbm dị hướng dọc dải) + quầng rộng + phình lõi ấm; nhân truyền qua `exp(-k·bụi)` với bụi = ridged fbm dị hướng + khe tối lớn dọc giữa, đậm gần lõi; 5 tinh vân hồng + 1 xanh. Màu: lõi (255,205,150) → giữa (226,224,236) → rìa (170,190,240). Airglow xanh lục rất nhạt sát chân trời. Lưới quầng ở bước 2 CSS px (lite 3), nội suy song tuyến lên pixel thiết bị. Sao li ti: ~W·H/55 lấy mẫu loại bỏ theo mật độ dải; sao nền W·H/520 cấp sao luỹ thừa; mờ dần về chân trời; bỏ sao dưới `ridge`. Núi: 3 lớp đường sống núi fbm 1D (xa → gần cao dần, tối dần), tuyết theo độ cao + nhiễu, sáng sườn hướng trăng (trái), sương phủ chân núi, mép khử răng cưa theo độ phủ.
- [ ] **Step 4:** `npm test` → PASS toàn bộ (kể cả test cũ).

### Task 2: worker + `NightSky.jsx` + trăng lưỡi liềm + nối vào `Sky`

**Files:**
- Create: `src/lib/galaxy.worker.js`, `src/components/NightSky.jsx`
- Modify: `src/lib/nightsky.js` (`drawMoon(g, S, { crescent })`), `src/components/Sky.jsx`, `src/App.jsx`, `src/styles.css`

**Interfaces:**
- Consumes: `renderNightSky`, `BRIGHT_STRIDE`, `STAR_TINTS` từ Task 1.
- Produces: `<NightSky lite />` (canvas `.nightsky` + `.twinkle`), `<NightLand />` qua cùng component (canvas `.nightland` đặt cuối `.sky`); `Sky({ sleigh, lite, theme })`.

- [ ] **Step 1:** Worker: `onmessage({id,W,H,dpr,lite})` → `postMessage({id, ...result}, [buffers])`.
- [ ] **Step 2:** `NightSky`: tạo worker `new Worker(new URL("../lib/galaxy.worker.js", import.meta.url), { type: "module" })`, lỗi → `import("../lib/galaxy.js")` chạy trên luồng chính; gửi lại khi resize (chờ 250 ms), bỏ kết quả id cũ; putImageData vào canvas trời và canvas núi; sao sáng: sprite lõi + quầng + 4 tia theo tint, lấp lánh ~24 hình/giây bằng rAF (biên độ tăng về chân trời); lite / reduceMotion → vẽ một lần. Dọn worker + rAF khi unmount.
- [ ] **Step 3:** `drawMoon` thêm `crescent`: pháp tuyến cầu từng điểm ảnh, ánh sáng mặt trời góc pha ~115°, phía sáng bên trái hơi xuống; phần tối = ánh tro xanh ~9%.
- [ ] **Step 4:** `Sky` nhận `theme`; night → `NightSky` + trăng lưỡi liềm, không có `.sky-star` DOM; khác → như cũ. `App`: `<Sky theme={theme} …/>`, khoá giao diện `xxnoel.theme.v2`.
- [ ] **Step 5:** CSS night: canvas phủ toàn màn hình, fade-in; trăng không box-shadow, quầng nhỏ; ≤ 1100px trăng vẫn bên trái (lõi ở phải).
- [ ] **Step 6:** `npm test` và `npm run build` → PASS / build xong không lỗi.

### Task 3: Chỉnh bằng mắt

- [ ] Chụp 1600×900, 1920×1080, 1280×800, 1024×768 (có / không 3D, lite); chỉnh hằng số `skyLayout` / độ sáng / bụi tới khi: Ngân Hà nhận ra ngay, lõi không bị vòng quay che, tiêu đề + khung kết quả dễ đọc, không vân ô vuông.
- [ ] Đo thời gian worker ở 1920×1080 dpr 2 (< 1.5 s trên máy dev) và lite.
- [ ] Ảnh trước / sau cho người dùng.
