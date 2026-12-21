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

// luật đang có hiệu lực: null nếu ô không có luật hoặc danh sách nguồn đang trống (khi đó ô chỉ hiện mô tả)
export function activeRule(task, lists) {
  const rule = sanitizeRule(task?.rule);
  if (!rule || sourceOf(rule.pick, lists).length === 0) return null;
  return rule;
}

export function candidates(rule, lists, used) {
  const taken = new Set(used[poolOf(rule)] || []);
  return sourceOf(rule.pick, lists).filter((x) => !taken.has(x));
}

// số lần vòng quay đã dừng ở ô (chỉ đếm cho ô có limit)
export const hitCount = (used, task) => (used[HITS] || []).filter((k) => k === cellKey(task)).length;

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
 */
export const SEEN = "#cells"; // khoá riêng, không trùng tên nhóm nào trong rule.pool
// mỗi lượt dừng ở ô có limit ghi thêm 1 lần khoá của ô (được lặp) để đếm số lần đã trúng
export const HITS = "#hits";

// các ô (còn lượt) chưa ra ở vòng đầu; rỗng = vòng đầu đã xong
export function firstRoundLeft(tasks, available, used) {
  const seen = new Set(used[SEEN] || []);
  return tasks.map((_, i) => i).filter((i) => available[i] !== false && !seen.has(cellKey(tasks[i])));
}

// số lượt còn lại của ô có limit (ô không có limit: 1)
export const turnsLeft = (task, used) => {
  const limit = sanitizeLimit(task?.limit);
  return limit ? Math.max(0, limit - hitCount(used, task)) : 1;
};

/*
 * Các ô vòng quay được phép dừng ở lượt tới (vòng quay chọn đều 1 phần tử trong mảng này):
 * - firstRound (mặc định): còn ô chưa ra ở vòng đầu thì chỉ chọn trong đó.
 * - Ngoài vòng đầu, mỗi lượt còn lại của ô có limit là một "lá thăm": ô quà còn 4 lượt có mặt 4 lần trong mảng nên
 *   dễ trúng gấp 4 lần ô còn 1 lượt, như rút ngẫu nhiên 1 lá trong các lá còn lại. Ô không có limit có mặt 1 lần
 *   (trang chính không có ô nào có limit → như cũ).
 */
export function spinPool(tasks, available, used, firstRound = true) {
  const left = firstRound ? firstRoundLeft(tasks, available, used) : [];
  if (left.length) return left;
  return tasks
    .map((_, i) => i)
    .filter((i) => available[i] !== false)
    .flatMap((i) => Array(turnsLeft(tasks[i], used)).fill(i));
}

// ghi ô vừa trúng vào danh sách đã ra (trả về used mới, không sửa used cũ)
export function markSeen(used, key) {
  const seen = used[SEEN] || [];
  return seen.includes(key) ? used : { ...used, [SEEN]: [...seen, key] };
}

// ghi một lượt dừng ở ô: ô đã ra ở vòng đầu, và nếu ô có limit thì đếm thêm 1 lần trúng
export function recordSpin(used, task) {
  const next = markSeen(used, cellKey(task));
  if (!sanitizeLimit(task?.limit)) return next;
  return { ...next, [HITS]: [...(next[HITS] || []), cellKey(task)] };
}

// bốc `count` giá trị khác nhau cho ô (mặc định 1); trả về used mới (không sửa used cũ)
export function draw(task, lists, used, rand = randomIndex) {
  const rule = activeRule(task, lists);
  if (!rule || isExhausted(task, lists, used)) return null;
  const pool = candidates(rule, lists, used);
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
