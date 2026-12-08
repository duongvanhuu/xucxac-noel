# Luật đổi quà — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mỗi ô của vòng quay mang một luật (bốc người / tháng / quê, nhóm dùng chung, giới hạn lượt); ô hết lượt bị làm mờ và không bao giờ trúng.

**Architecture:** Logic thuần trong `src/lib/game.js` (không React, test bằng `node:test`). `App.jsx` giữ state ván chơi trong localStorage, bốc giá trị khi vòng quay dừng, truyền `available` cho `Wheel` và `pick` cho thẻ kết quả.

**Tech Stack:** React 19, Vite 8, Node 22 (`node --test`), không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-08-luat-doi-qua-design.md`

## Global Constraints

- Ngẫu nhiên dùng `crypto.getRandomValues` (rejection sampling, xác suất đều).
- localStorage keys: `xxnoel.tasks.v2`, `xxnoel.players.v1`, `xxnoel.hometowns.v1`, `xxnoel.game.v1`.
- Danh sách người/quê chỉ lưu khi khác mặc định trong `config.js` (lưu `null` = dùng config) để sửa `config.js` sau này vẫn có hiệu lực.
- Quê tạm thời: Bắc Ninh, Hà Nội, Hưng Yên, Nghệ An, Lào Cai.
- Không sửa `Sky.jsx`, `ShootingStars.jsx`, `styles.css` (có thay đổi chưa commit của người dùng); CSS mới ở `src/game.css`.
- Không commit trừ khi người dùng yêu cầu.

## Review Focus

- Danh sách nguồn rỗng (chưa có quê / xoá hết người) → ô chỉ hiện luật, không bốc, không bị làm mờ.
- Sửa danh sách người giữa ván → tên đã ra nhưng không còn trong danh sách bị bỏ qua; `max` vẫn đếm theo số lượt đã ra.
- Tất cả ô hết lượt → nút QUAY khoá, có lời nhắc "Bắt đầu ván mới".
- Dữ liệu localStorage hỏng/kiểu sai → bỏ qua, dùng mặc định.
- Tên trùng/dòng trống khi dán danh sách → bỏ dòng trống, gộp tên trùng.

---

### Task 1: Logic luật (`src/lib/game.js`) + test

**Files:** Create `src/lib/game.js`, `src/lib/game.test.js`; Modify `package.json` (script `"test": "node --test src/lib/"`).

**Produces:**
- `randomIndex(n: number): number`
- `poolOf(rule): string` — `rule.pool || rule.pick`
- `sourceOf(pick, lists): (string|number)[]` — `lists = { players, hometowns }`; month → `[1..12]`
- `activeRule(task, lists): rule|null` — null khi không có rule, `pick` lạ, hoặc nguồn rỗng
- `candidates(rule, lists, used): value[]`
- `isExhausted(task, lists, used): boolean` — `max` đạt (`used[pool].length >= max`) hoặc hết ứng viên
- `availability(tasks, lists, used): boolean[]`
- `draw(task, lists, used, rand = randomIndex): { value, display, reel: string[], used } | null` — `used` mới (không mutate), `reel` = display của các ứng viên trước khi bốc
- `formatPick(pick, value): string` — month → `"Tháng 7"`
- `parseList(text): string[]` — tách dòng, trim, bỏ rỗng, gộp trùng
- `sanitizeRule(v): rule|undefined`, `validUsed(v): object|undefined`
- `ruleLabel(tasks, i): string` — ví dụ `"Bốc 1 người · chung lượt với ô 3"`, `"Bốc 1 người · tối đa 6 lượt"`
- `poolSummary(tasks, lists, used): { pool, pick, cells: number[], shown: string[], count, total }[]`

- [ ] Test: ô 4 (`max: 6`) hết sau đúng 6 lần `draw`; không ai lặp trong 6 lần.
- [ ] Test: bốc ở ô 1 rồi ô 3 cùng `pool: "chosen"` → không lặp; 50 lần thì hết, lần 51 trả `null`, `isExhausted` true.
- [ ] Test: 12 lần bốc tháng ra đủ 1..12 không lặp; `formatPick("month", 7) === "Tháng 7"`.
- [ ] Test: `hometowns: []` → `activeRule` null, `isExhausted` false, `draw` null.
- [ ] Test: `availability` với ô 4 hết → `[true,true,true,false,true,true]`.
- [ ] Test: `parseList(" A \n\nB\nA\n")` → `["A","B"]`; `validUsed({a:[1],b:"x"})` → `{a:[1]}`; `validUsed(null)` → undefined.
- [ ] Test: tên đã ra không còn trong `players` không làm sai `candidates`; `max` vẫn tính theo `used[pool].length`.
- [ ] Chạy `npm test` → FAIL, viết code, chạy lại → PASS.

### Task 2: Config + App state

**Files:** Modify `src/config.js`, `src/App.jsx`, `src/main.jsx` (import `./game.css`), Create `src/game.css`.

- [ ] `config.js`: thêm `players` (50 tên), `hometowns` (5 quê), 6 ô mới với `rule` theo spec.
- [ ] `App.jsx`: key `xxnoel.tasks.v2`; `validTasks` giữ `rule` qua `sanitizeRule`; state `players`/`hometowns` (null = config), `used` (`xxnoel.game.v1`, `{}`); `lists` + `available` qua `useMemo`.
- [ ] `handleResult`: `draw` → `setUsed`, history entry thêm `pick` (display string), `setResult({ index, pick: { type, value, reel } | null })`, announce có kết quả.
- [ ] `canSpin` thêm điều kiện còn ô; khi hết hiện `.game-over` dưới vòng quay.
- [ ] `onNewGame`: `setUsed({})`, `setHistory([])`.
- [ ] `validHistory` giữ `pick` dạng string.

### Task 3: Wheel

**Files:** Modify `src/components/Wheel.jsx`.

- [ ] Prop `available?: boolean[]`; `spin()` chọn `pool[randomIndex(pool.length)]` trong các ô còn lượt; không quay nếu rỗng. `randomIndex` import từ `game.js`.
- [ ] Ô hết lượt: phủ lớp tối, chữ mờ, con dấu "HẾT LƯỢT" xoay nghiêng (co theo bề rộng ô).

### Task 4: Dialogs + ResultsPanel + CSS

**Files:** Modify `src/components/Dialogs.jsx`, `src/components/ResultsPanel.jsx`, `src/game.css`.

- [ ] `ResultDialog`: kicker `Ô số N`; `PickReel` chạy 18 bước (45 ms × 1.1 mỗi bước, ~2 s) với `playTick`, dừng ở `value` + `playChime`; giảm chuyển động → hiện thẳng; giá trị có bản `sr-only`.
- [ ] `HistoryDialog` + `ResultsPanel`: hiện `pick`.
- [ ] `SettingsForm`: nhãn luật mỗi ô (`ruleLabel`), mục "Người chơi" + "Danh sách quê" (textarea, đếm), "Tình hình ván" (`poolSummary`) + nút "Bắt đầu ván mới" (confirm). `onSave({ tasks, players, hometowns })`; "Khôi phục mặc định" lấy lại cả người/quê.
- [ ] README: thêm mục luật đổi quà.

### Task 5: Kiểm tra

- [ ] `npm test` PASS, `npm run build` OK.
- [ ] Mở app trên trình duyệt: quay nhiều lượt, xem ô 4 mờ sau 6 lần, thẻ kết quả, lịch sử, cài đặt, ván mới.
