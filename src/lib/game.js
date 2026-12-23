/*
 * Luật của từng ô trên vòng quay (logic thuần, không dùng React).
 *
 * Mỗi ô có thể có `rule`:
 *   pick:  "person" | "month" | "hometown"  — bốc người / tháng / quê
 *   count: số giá trị bốc cùng lúc (không bắt buộc, mặc định 1), ví dụ 3 = gọi tên 3 người một lượt.
 *   pool:  tên nhóm (không bắt buộc, mặc định = pick). Các ô cùng nhóm dùng chung danh sách "đã ra".
 *   max:   số lượt tối đa của nhóm (không bắt buộc).
 * Ngoài rule, mỗi ô có thể có:
 *   id:    mã riêng của ô (cần khi nhiều ô trùng tên), dùng để nhớ ô nào đã ra. Không có id thì dùng tên ô.
 *   limit: số lần tối đa vòng quay được dừng ở ô này (không bắt buộc). Đủ lần → ô hết lượt.
 *   turns: [lượt, lượt…] — ô chỉ ra ở đúng các lượt này (đếm từ lượt 1 của ván), và các lượt này bắt buộc ra ô đó.
 *   after: tên (hoặc id) một ô khác — lần đầu tiên ô này ra là NGAY lượt sau khi ô kia ra. Trước đó không ra.
 *   window: [từ lượt, tới lượt] — các lần (còn lại) của ô chỉ ra trong khoảng lượt này (đếm từ lượt 1 của ván).
 *          Cùng limit: đủ `limit` lượt chắc chắn ra trong khoảng đó, ở các lượt ngẫu nhiên (xem spinPool, windowOdds).
 *   gap:   (đi cùng window) 2 lần trúng cách nhau ít nhất gap lượt. Mặc định 2 = không liền nhau;
 *          3 = giữa 2 lần có ít nhất 2 lượt khác.
 *   Ô có turns / after / window không tính vào vòng đầu.
 * `used` lưu những gì đã ra theo nhóm, ví dụ { chosen: ["Boss Tiến"], month: [7] }.
 */

export const PICKS = ["person", "month", "hometown"];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const PICK_NOUN = { person: "người", month: "tháng", hometown: "quê" };

// rejection sampling để mỗi phần tử có xác suất đúng 1/n
export function randomIndex(n) {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / n) * n;
  let x;
  do {
    globalThis.crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % n;
}

export const poolOf = (rule) => rule.pool || rule.pick;
export const countOf = (rule) => rule.count || 1;
// khoá nhận diện ô: id nếu có (các ô trùng tên vẫn tách riêng), không thì tên ô
export const cellKey = (task) => task?.id || task?.title;
const positiveInt = (v) => (Number.isInteger(v) && v > 0 ? v : undefined);
export const sanitizeLimit = positiveInt;
// [từ lượt, tới lượt], hai số nguyên dương, từ ≤ tới; sai thì undefined
export const sanitizeWindow = (v) =>
  Array.isArray(v) && v.length === 2 && positiveInt(v[0]) && positiveInt(v[1]) && v[0] <= v[1] ? [v[0], v[1]] : undefined;
// gap: khoảng cách tối thiểu (số lượt) giữa 2 lần trúng của ô có window; mặc định 2 = không liền nhau
export const sanitizeGap = positiveInt;
export const gapOf = (task) => sanitizeGap(task?.gap) || 2;
// turns: các lượt (đếm từ lượt 1 của ván) ô bắt buộc ra; trả về mảng tăng dần, không trùng. Sai thì undefined
export const sanitizeTurns = (v) =>
  Array.isArray(v) && v.length && v.every(positiveInt) ? [...new Set(v)].sort((a, b) => a - b) : undefined;
// tên / id ô kích hoạt của `after`; sai thì undefined
export const sanitizeAfter = (v) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
// ô mà `after` của task trỏ tới (tìm theo id rồi theo tên); không thấy thì -1
export const afterIndex = (tasks, task) => {
  const key = sanitizeAfter(task?.after);
  if (!key) return -1;
  const byId = tasks.findIndex((t) => t?.id === key);
  return byId >= 0 ? byId : tasks.findIndex((t) => t?.title === key);
};

export function sourceOf(pick, lists) {
  if (pick === "month") return MONTHS;
  if (pick === "person") return lists.players || [];
  if (pick === "hometown") return lists.hometowns || [];
  return [];
}

export const formatPick = (pick, value) => (pick === "month" ? `Tháng ${value}` : String(value));

export function sanitizeRule(v) {
  if (!v || typeof v !== "object" || !PICKS.includes(v.pick)) return undefined;
  const rule = { pick: v.pick };
  if (typeof v.pool === "string" && v.pool.trim()) rule.pool = v.pool.trim();
  if (Number.isInteger(v.max) && v.max > 0) rule.max = v.max;
  if (Number.isInteger(v.count) && v.count > 1) rule.count = v.count;
  return rule;
}

// luật đang có hiệu lực: null nếu ô không có luật hoặc danh sách nguồn đang trống (khi đó ô không bốc gì)
export function activeRule(task, lists) {
  const rule = sanitizeRule(task?.rule);
  if (!rule || sourceOf(rule.pick, lists).length === 0) return null;
  return rule;
}

export function candidates(rule, lists, used) {
  const taken = new Set(used[poolOf(rule)] || []);
  return sourceOf(rule.pick, lists).filter((x) => !taken.has(x));
}

// số lần vòng quay đã dừng ở ô (đếm trong nhật ký lượt quay used[HITS])
export const hitCount = (used, task) => (used[HITS] || []).filter((k) => k === cellKey(task)).length;
// số lượt đã quay trong ván. Ván cũ chưa có nhật ký: tính theo số ô đã ra ở vòng đầu (đúng khi còn trong vòng đầu)
export const spinsDone = (used) => (used[HITS] || used[SEEN] || []).length;

export function isExhausted(task, lists, used) {
  const limit = sanitizeLimit(task?.limit);
  if (limit && hitCount(used, task) >= limit) return true;
  const rule = activeRule(task, lists);
  if (!rule) return false;
  if (rule.max && (used[poolOf(rule)] || []).length >= rule.max) return true;
  // ô bốc 3 người mà danh sách chỉ còn 2 người chưa ra → hết lượt
  return candidates(rule, lists, used).length < countOf(rule);
}

export const availability = (tasks, lists, used) => tasks.map((t) => !isExhausted(t, lists, used));

/*
 * Vòng đầu: mọi ô đều ra đủ 1 lượt rồi vòng quay mới dừng ngẫu nhiên hoàn toàn (6 ô → 6 lượt đầu ra đủ 6 ô,
 * thứ tự ngẫu nhiên). Lượt ở vòng đầu vẫn bốc người / tháng / quê và trừ lượt như mọi lượt khác.
 * Ô đã ra được ghi theo tên ô trong used[SEEN], cùng chỗ với người / tháng / quê đã ra: "Bỏ lượt này" trả lại,
 * "Bắt đầu ván mới" xoá luôn. Ghi theo tên (không theo số thứ tự) để thêm / xoá ô giữa ván không làm lệch.
 * Ô hết lượt trước khi kịp ra thì bỏ qua (vòng quay không dừng ở ô hết lượt).
 * Có thể bắt vài ô ra trước theo thứ tự định sẵn (firstRoundOrder trong config.js, xem spinPool).
 * Ô có turns / after / window không thuộc vòng đầu.
 */
export const SEEN = "#cells"; // khoá riêng, không trùng tên nhóm nào trong rule.pool
// nhật ký lượt quay: mỗi lượt ghi khoá của ô vừa trúng (được lặp) → đếm số lần trúng của ô và số lượt đã quay
export const HITS = "#hits";

/*
 * Bỏ lượt ở ô có bốc (người / tháng / quê): lượt bị bỏ không tính (ô không bị trừ lượt, giá trị vừa bốc trả về
 * danh sách), và lượt quay lại BẮT BUỘC dừng đúng ô đó, chỉ bốc lại. Giá trị vừa bị bỏ không ra lại ở lượt quay lại
 * (bỏ nhiều lần liền thì tránh hết các giá trị đã bỏ), nhưng vẫn còn trong danh sách cho các lượt sau.
 * Ô không bốc gì (Truyền quà…) bỏ lượt thì quay lại bình thường.
 * Lưu trong used: REDO = [khoá ô phải quay lại], AVOID = các giá trị tránh. Lượt quay lại xong thì xoá (recordSpin).
 */
export const REDO = "#redo";
export const AVOID = "#avoid";

// used sau khi bỏ lượt: before = used trước lượt bị bỏ, values = giá trị đã bốc ở lượt đó (rỗng = ô không bốc gì)
export function undoSpin(before, task, values = []) {
  if (!values.length) return before;
  const key = cellKey(task);
  const avoid = before[REDO]?.[0] === key ? before[AVOID] || [] : [];
  return { ...before, [REDO]: [key], [AVOID]: [...avoid, ...values] };
}

const dropRedo = ({ [REDO]: _redo, [AVOID]: _avoid, ...rest }) => rest;

// ô có lịch riêng (turns / after / window): ra theo lịch, không thuộc vòng đầu
const scheduled = (task) => !!(sanitizeTurns(task?.turns) || sanitizeWindow(task?.window) || sanitizeAfter(task?.after));

// các ô (còn lượt) chưa ra ở vòng đầu; rỗng = vòng đầu đã xong. Ô có turns / after / window không tính vào vòng đầu.
export function firstRoundLeft(tasks, available, used) {
  const seen = new Set(used[SEEN] || []);
  return tasks
    .map((_, i) => i)
    .filter((i) => available[i] !== false && !scheduled(tasks[i]) && !seen.has(cellKey(tasks[i])));
}

// ô kế tiếp theo order: đi dọc order, bỏ qua các mục đã ra (ô ghi 2 lần trong order thì phải ra 2 lần), ô hết lượt
// hoặc không có trên vòng quay. Không còn mục nào thì undefined.
function nextInOrder(tasks, available, log, order) {
  const played = new Map(); // số lần đã ra còn chưa trừ vào order
  for (const key of log) played.set(key, (played.get(key) || 0) + 1);
  for (const key of order) {
    const n = played.get(key) || 0;
    if (n) {
      played.set(key, n - 1);
      continue;
    }
    const i = tasks.findIndex((t, k) => available[k] !== false && !scheduled(t) && cellKey(t) === key);
    if (i >= 0) return i;
  }
  return undefined;
}

// số lượt còn lại của ô có limit (ô không có limit: 1)
export const turnsLeft = (task, used) => {
  const limit = sanitizeLimit(task?.limit);
  return limit ? Math.max(0, limit - hitCount(used, task)) : 1;
};

/*
 * Các ô vòng quay được phép dừng ở lượt tới (vòng quay chọn đều 1 phần tử trong mảng này):
 * - Vừa bỏ lượt ở ô có bốc (REDO): chỉ ô đó — lượt quay lại vào đúng ô cũ, chỉ bốc lại.
 * - firstRound (mặc định true): còn ô chưa ra ở vòng đầu thì chỉ chọn trong đó.
 *   order: tên (hoặc id) các ô phải ra trước ở vòng đầu, đúng thứ tự này. Ô đầu tiên trong order còn chưa ra (và còn
 *   lượt) là ô duy nhất được chọn; order xong thì các ô còn lại của vòng đầu ra theo thứ tự ngẫu nhiên.
 *   Một ô ghi 2 lần trong order thì ra 2 lần.
 *   Ô trong order đã ra / hết lượt / không có trên vòng quay thì bỏ qua.
 * - Ngoài vòng đầu, mỗi lượt còn lại của ô có limit là một "lá thăm": ô quà còn 4 lượt có mặt 4 lần trong mảng nên
 *   dễ trúng gấp 4 lần ô còn 1 lượt, như rút ngẫu nhiên 1 lá trong các lá còn lại. Ô không có limit có mặt 1 lần.
 * - Ô có turns: tới đúng lượt trong turns thì bắt buộc trúng (kể cả giữa vòng đầu, order chạy tiếp ở lượt sau), các lượt
 *   khác không bao giờ trúng. Lỡ mất một lượt (sửa ô giữa ván…) thì ra bù ngay lượt tới.
 * - Ô có after (chưa ra lần nào): không trúng cho tới khi ô kích hoạt vừa ra ở lượt trước → lượt này bắt buộc trúng
 *   ô có after (kể cả giữa vòng đầu).
 * - Ô có window [từ, tới]: trước lượt "từ" không bao giờ trúng. Trong khoảng, r lượt còn lại của ô rơi ngẫu nhiên vào
 *   các lượt còn lại của khoảng, 2 lần cách nhau ít nhất `gap` lượt (xem windowOdds); hết chỗ thì bắt buộc trúng, nên cả r lượt
 *   chắc chắn ra trước khi hết khoảng. Sau khoảng (chỉ khi lỡ còn lượt, ví dụ do bỏ lượt) thì ô quay như ô thường.
 *   Khoảng này áp dụng cả khi vòng đầu chưa xong.
 *   Ô có cả after và window: lần đầu theo after, các lần còn lại theo window (after chưa kịp ra thì window lo đủ).
 */
// số cách chọn k trong n (0 khi không chọn được)
function choose(n, k) {
  if (k < 0 || n < k) return 0;
  let c = 1;
  for (let j = 1; j <= k; j++) c = (c * (n - k + j)) / j;
  return c;
}

/*
 * Khả năng (num / den) ô có window trúng ở lượt này: ô còn r lượt, khoảng còn R lượt (tính cả lượt này),
 * since = số lượt kể từ lần ô trúng gần nhất (1 = vừa trúng ở lượt trước, Infinity = chưa trúng),
 * gap = hai lần trúng cách nhau ít nhất gap lượt (2 = không liền nhau, 3 = có ít nhất 2 lượt khác xen giữa…).
 * Mọi cách xếp r lượt cách nhau ≥ gap vào R lượt có khả năng như nhau. Có N = R − (r−1)(gap−1) "chỗ" thì có C(N, r)
 * cách xếp, lượt này trúng ở C(N−1, r−1) cách. Lượt còn quá gần lần trúng trước thì nghỉ.
 * Khoảng không còn đủ chỗ để xếp cách nhau như vậy (lỡ bỏ lượt, sửa ô giữa ván…) thì bỏ điều kiện đó: r / R.
 * num ≥ den = bắt buộc trúng.
 */
export function windowOdds(r, R, since = Infinity, gap = 2) {
  const blocked = Math.max(0, gap - since); // số lượt tới (tính cả lượt này) còn quá gần lần trúng trước
  const N = R - blocked - (r - 1) * (gap - 1);
  if (N >= r) return blocked ? { num: 0, den: 1 } : { num: choose(N - 1, r - 1), den: choose(N, r) };
  return { num: Math.min(r, R), den: R };
}

export function spinPool(tasks, available, used, { firstRound = true, order = [] } = {}) {
  const log = used[HITS] || used[SEEN] || [];
  const spin = log.length + 1; // lượt sắp quay
  const last = log[log.length - 1]; // ô vừa trúng ở lượt trước
  const all = tasks.map((_, i) => i).filter((i) => available[i] !== false);
  // vừa bỏ lượt ở ô có bốc: lượt quay lại vào đúng ô đó (ô không còn trên vòng quay / hết lượt thì quay bình thường)
  const redo = used[REDO]?.[0];
  const again = redo === undefined ? undefined : all.find((i) => cellKey(tasks[i]) === redo);
  if (again !== undefined) return [again];
  const due = []; // ô có turns tới lượt / ô có after vừa được kích hoạt: bắt buộc trúng lượt này
  // ô có window đang trong khoảng: { i, num, den } — khả năng trúng ở lượt này (windowOdds)
  const timed = [];
  const waiting = new Set(); // ô có lịch chưa tới lượt, hoặc đang trong khoảng (tính riêng ở dưới)
  for (const i of all) {
    const t = tasks[i];
    const turns = sanitizeTurns(t.turns);
    if (turns) {
      waiting.add(i);
      if (hitCount(used, t) < turns.filter((n) => n <= spin).length) due.push(i);
      continue;
    }
    if (sanitizeAfter(t.after) && hitCount(used, t) === 0) {
      waiting.add(i);
      const trigger = afterIndex(tasks, t);
      if (trigger >= 0 && trigger !== i && last !== undefined && last === cellKey(tasks[trigger])) due.push(i);
    }
    const w = sanitizeWindow(t.window);
    if (!w || spin > w[1]) continue;
    waiting.add(i);
    if (spin < w[0]) continue;
    const lastHit = log.lastIndexOf(cellKey(t));
    const since = lastHit >= 0 ? log.length - lastHit : Infinity;
    timed.push({ i, ...windowOdds(turnsLeft(t, used), w[1] - spin + 1, since, gapOf(t)) });
  }
  if (due.length) return due;

  // phần thường: vòng đầu (theo order) hoặc rút thăm theo số lượt còn lại; không gồm ô có window chưa hết khoảng
  const left = firstRound ? firstRoundLeft(tasks, available, used) : [];
  const next = firstRound ? nextInOrder(tasks, available, log, order) : undefined;
  const base =
    next !== undefined
      ? [next]
      : left.length
        ? left
        : all.filter((i) => !waiting.has(i)).flatMap((i) => Array(turnsLeft(tasks[i], used)).fill(i));
  if (!timed.length) return base;

  const forced = timed.filter((t) => t.num >= t.den);
  if (forced.length) return forced.map((t) => t.i);
  // trọng số nguyên để mỗi ô có window trúng với xác suất đúng num / den, phần còn lại chia đều cho các lá thường
  const prod = timed.reduce((p, t) => p * t.den, 1);
  const weight = (t) => t.num * (prod / t.den);
  const rest = prod - timed.reduce((s, t) => s + weight(t), 0);
  if (!base.length || rest <= 0) {
    const only = timed.flatMap((t) => Array(weight(t)).fill(t.i));
    return only.length ? only : timed.map((t) => t.i); // không còn ô nào khác: thà ra liền nhau còn hơn kẹt vòng quay
  }
  return [...base.flatMap((i) => Array(rest).fill(i)), ...timed.flatMap((t) => Array(weight(t) * base.length).fill(t.i))];
}

// ghi ô vừa trúng vào danh sách đã ra (trả về used mới, không sửa used cũ)
export function markSeen(used, key) {
  const seen = used[SEEN] || [];
  return seen.includes(key) ? used : { ...used, [SEEN]: [...seen, key] };
}

// ghi một lượt dừng ở ô: ô đã ra ở vòng đầu, và thêm vào nhật ký lượt quay (đếm số lần trúng, số lượt đã quay).
// Ván cũ chưa có nhật ký: bắt đầu nhật ký từ các ô đã ra ở vòng đầu (mỗi lượt vòng đầu là một ô mới).
// Lượt quay lại sau khi bỏ lượt cũng đi qua đây: xoá dấu quay lại (REDO / AVOID).
export function recordSpin(used, task) {
  const log = used[HITS] || used[SEEN] || [];
  return { ...markSeen(dropRedo(used), cellKey(task)), [HITS]: [...log, cellKey(task)] };
}

// bốc `count` giá trị khác nhau cho ô (mặc định 1); trả về used mới (không sửa used cũ)
export function draw(task, lists, used, rand = randomIndex) {
  const rule = activeRule(task, lists);
  if (!rule || isExhausted(task, lists, used)) return null;
  let pool = candidates(rule, lists, used);
  // lượt quay lại sau khi bỏ lượt ở ô này: tránh các giá trị vừa bị bỏ (không đủ thì thôi, bốc trong cả danh sách)
  if (used[REDO]?.[0] === cellKey(task)) {
    const avoid = new Set(used[AVOID] || []);
    const fresh = pool.filter((x) => !avoid.has(x));
    if (fresh.length >= countOf(rule)) pool = fresh;
  }
  const values = Array.from({ length: countOf(rule) }, () => pool.splice(rand(pool.length), 1)[0]);
  const shown = values.map((v) => formatPick(rule.pick, v));
  const key = poolOf(rule);
  return {
    value: values[0],
    values,
    shown,
    display: shown.join(", "),
    used: { ...used, [key]: [...(used[key] || []), ...values] },
  };
}

// tách danh sách dán vào: mỗi dòng một mục, bỏ dòng trống và mục trùng.
// Chuẩn hoá dấu tiếng Việt (NFC) và khoảng trắng để tên dán từ nguồn khác vẫn khớp với tên đã ra.
export const parseList = (text) => [
  ...new Set(
    String(text)
      .split(/\r?\n/)
      .map((s) => s.normalize("NFC").replace(/\s+/g, " ").trim())
      .filter(Boolean)
  ),
];

// làm sạch một mảng tên (trong config.js hoặc localStorage)
export const cleanList = (arr) =>
  parseList((Array.isArray(arr) ? arr : []).filter((x) => typeof x === "string").join("\n"));

export function validUsed(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const out = {};
  for (const [k, arr] of Object.entries(v)) {
    if (!Array.isArray(arr)) continue;
    out[k] = arr.filter((x) => typeof x === "string" || (typeof x === "number" && Number.isFinite(x)));
  }
  return out;
}

export function ruleLabel(tasks, i) {
  const parts = [];
  const rule = sanitizeRule(tasks[i]?.rule);
  if (rule) {
    parts.push(`Bốc ${countOf(rule)} ${PICK_NOUN[rule.pick]}`);
    const key = poolOf(rule);
    const shared = tasks
      .map((t, j) => (j !== i && sanitizeRule(t.rule) && poolOf(sanitizeRule(t.rule)) === key ? j + 1 : 0))
      .filter(Boolean);
    if (shared.length) parts.push(`chung lượt với ô ${shared.join(", ")}`);
    if (rule.max) parts.push(`tối đa ${rule.max} lượt`);
  }
  const limit = sanitizeLimit(tasks[i]?.limit);
  if (limit) parts.push(`${parts.length ? "ô" : "Ô"} này ra tối đa ${limit} lần`);
  const cap = (s) => (parts.length ? s : s[0].toUpperCase() + s.slice(1));
  const turns = sanitizeTurns(tasks[i]?.turns);
  if (turns) return [...parts, cap(`chỉ ra đúng ở lượt ${turns.join(", ")}`)].join(" · ");
  const after = sanitizeAfter(tasks[i]?.after);
  const w = sanitizeWindow(tasks[i]?.window);
  if (after) {
    const j = afterIndex(tasks, tasks[i]);
    parts.push(cap(`lần đầu ra ngay sau ô ${j >= 0 ? `${j + 1} (${tasks[j].title})` : `"${after}"`}`));
  }
  if (w) {
    const inWindow = (limit || 1) - (after ? 1 : 0); // số lần ra trong khoảng
    const lead = after ? (inWindow > 1 ? "các lần sau ra" : "lần sau ra") : "chỉ ra";
    const gap = gapOf(tasks[i]);
    const apart = inWindow > 1 && gap > 1 ? (gap === 2 ? ", không liền nhau" : `, giữa 2 lần có ít nhất ${gap - 1} lượt khác`) : "";
    parts.push(cap(`${lead} ngẫu nhiên trong lượt ${w[0]}–${w[1]}${apart}`));
  }
  if (after || w) parts.push("không tính vào vòng đầu");
  return parts.join(" · ");
}

// các ô có limit, gom theo tên ô (ví dụ 4 ô "Quà từ ông già Noel" × 1 lần → 1 dòng "Ô 1, 5, 7, 8 · 0/4")
export function limitSummary(tasks, used) {
  const groups = new Map();
  tasks.forEach((t, i) => {
    const limit = sanitizeLimit(t.limit);
    if (!limit) return;
    if (!groups.has(t.title)) groups.set(t.title, { title: t.title, cells: [], count: 0, total: 0 });
    const g = groups.get(t.title);
    g.cells.push(i + 1);
    g.count += Math.min(hitCount(used, t), limit);
    g.total += limit;
  });
  return [...groups.values()];
}

// số người chưa được gọi tên (theo ô bốc người đầu tiên); null nếu không có ô nào bốc người
export function peopleLeft(tasks, lists, used) {
  const rule = tasks.map((t) => activeRule(t, lists)).find((r) => r?.pick === "person");
  if (!rule) return null;
  return { left: candidates(rule, lists, used).length, total: lists.players.length };
}

// tình hình ván theo từng nhóm (theo thứ tự xuất hiện trên vòng quay)
export function poolSummary(tasks, lists, used) {
  const groups = new Map();
  tasks.forEach((t, i) => {
    const rule = activeRule(t, lists);
    if (!rule) return;
    const key = poolOf(rule);
    if (!groups.has(key)) {
      const size = sourceOf(rule.pick, lists).length;
      const done = used[key] || [];
      groups.set(key, {
        pool: key,
        pick: rule.pick,
        cells: [],
        shown: done.map((v) => formatPick(rule.pick, v)),
        count: done.length,
        total: rule.max ? Math.min(rule.max, size) : size,
      });
    }
    groups.get(key).cells.push(i + 1);
  });
  return [...groups.values()];
}
