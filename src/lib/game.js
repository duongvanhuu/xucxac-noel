/*
 * Luật của từng ô trên vòng quay (logic thuần, không dùng React).
 *
 * Mỗi ô có thể có `rule`:
 *   pick: "person" | "month" | "hometown"  — bốc 1 người / 1 tháng / 1 quê
 *   pool: tên nhóm (không bắt buộc, mặc định = pick). Các ô cùng nhóm dùng chung danh sách "đã ra".
 *   max:  số lượt tối đa của nhóm (không bắt buộc).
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

export function isExhausted(task, lists, used) {
  const rule = activeRule(task, lists);
  if (!rule) return false;
  if (rule.max && (used[poolOf(rule)] || []).length >= rule.max) return true;
  return candidates(rule, lists, used).length === 0;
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

// các ô (còn lượt) chưa ra ở vòng đầu; rỗng = vòng đầu đã xong
export function firstRoundLeft(tasks, available, used) {
  const seen = new Set(used[SEEN] || []);
  return tasks.map((_, i) => i).filter((i) => available[i] !== false && !seen.has(tasks[i].title));
}

// các ô vòng quay được phép dừng ở lượt tới: còn ô chưa ra ở vòng đầu thì chỉ chọn trong đó
export function spinPool(tasks, available, used) {
  const left = firstRoundLeft(tasks, available, used);
  return left.length ? left : tasks.map((_, i) => i).filter((i) => available[i] !== false);
}

// ghi ô vừa trúng vào danh sách đã ra (trả về used mới, không sửa used cũ)
export function markSeen(used, title) {
  const seen = used[SEEN] || [];
  return seen.includes(title) ? used : { ...used, [SEEN]: [...seen, title] };
}

// bốc 1 giá trị cho ô; trả về used mới (không sửa used cũ)
export function draw(task, lists, used, rand = randomIndex) {
  const rule = activeRule(task, lists);
  if (!rule || isExhausted(task, lists, used)) return null;
  const pool = candidates(rule, lists, used);
  const value = pool[rand(pool.length)];
  const key = poolOf(rule);
  return {
    value,
    display: formatPick(rule.pick, value),
    used: { ...used, [key]: [...(used[key] || []), value] },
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
  const rule = sanitizeRule(tasks[i]?.rule);
  if (!rule) return "";
  const parts = [`Bốc 1 ${PICK_NOUN[rule.pick]}`];
  const key = poolOf(rule);
  const shared = tasks
    .map((t, j) => (j !== i && sanitizeRule(t.rule) && poolOf(sanitizeRule(t.rule)) === key ? j + 1 : 0))
    .filter(Boolean);
  if (shared.length) parts.push(`chung lượt với ô ${shared.join(", ")}`);
  if (rule.max) parts.push(`tối đa ${rule.max} lượt`);
  return parts.join(" · ");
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
