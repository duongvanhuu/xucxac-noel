import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeRule,
  cleanList,
  availability,
  candidates,
  draw,
  formatPick,
  isExhausted,
  parseList,
  poolSummary,
  randomIndex,
  ruleLabel,
  sanitizeRule,
  validUsed,
} from "./game.js";

const players = Array.from({ length: 50 }, (_, i) => `Người ${i + 1}`);
const lists = { players, hometowns: ["Bắc Ninh", "Hà Nội", "Hưng Yên", "Nghệ An", "Lào Cai"] };
const TASKS = [
  { title: "Chỉ định người mở quà", desc: "", rule: { pick: "person", pool: "chosen" } },
  { title: "Đổi quà cùng tháng sinh", desc: "", rule: { pick: "month" } },
  { title: "Chọn quà mình thích", desc: "", rule: { pick: "person", pool: "chosen" } },
  { title: "Quà từ ông già Noel", desc: "", rule: { pick: "person", pool: "santa", max: 6 } },
  { title: "Truyền quà sang phải", desc: "" },
  { title: "Đổi quà cùng quê", desc: "", rule: { pick: "hometown" } },
];

// bốc liên tiếp ở ô i cho tới khi draw trả về null hoặc đủ `times` lần
function drawMany(i, times, used = {}, l = lists) {
  const values = [];
  for (let k = 0; k < times; k++) {
    const d = draw(TASKS[i], l, used);
    if (!d) break;
    values.push(d.value);
    used = d.used;
  }
  return { values, used };
}

test("randomIndex trả về số nguyên trong [0, n)", () => {
  for (let k = 0; k < 200; k++) {
    const x = randomIndex(7);
    assert.ok(Number.isInteger(x) && x >= 0 && x < 7);
  }
});

test("ô quà ông già Noel hết lượt sau đúng 6 lần, không ai lặp", () => {
  const { values, used } = drawMany(3, 10);
  assert.equal(values.length, 6);
  assert.equal(new Set(values).size, 6);
  assert.equal(isExhausted(TASKS[3], lists, used), true);
  assert.equal(draw(TASKS[3], lists, used), null);
});

test("ô 1 và ô 3 dùng chung nhóm: không lặp tên, hết sau 50 người", () => {
  let used = {};
  const values = [];
  for (let k = 0; k < 50; k++) {
    const d = draw(TASKS[k % 2 === 0 ? 0 : 2], lists, used);
    values.push(d.value);
    used = d.used;
  }
  assert.equal(new Set(values).size, 50);
  assert.equal(draw(TASKS[0], lists, used), null);
  assert.equal(isExhausted(TASKS[0], lists, used), true);
  assert.equal(isExhausted(TASKS[2], lists, used), true);
  // nhóm santa không bị ảnh hưởng
  assert.equal(isExhausted(TASKS[3], lists, used), false);
});

test("bốc tháng ra đủ 1..12 không lặp rồi hết", () => {
  const { values, used } = drawMany(1, 20);
  assert.deepEqual([...values].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.equal(isExhausted(TASKS[1], lists, used), true);
});

test("formatPick hiển thị tháng là 'Tháng N', còn lại giữ nguyên", () => {
  assert.equal(formatPick("month", 7), "Tháng 7");
  assert.equal(formatPick("person", "Boss Tiến"), "Boss Tiến");
  assert.equal(formatPick("hometown", "Hà Nội"), "Hà Nội");
});

test("draw trả về display, reel là các ứng viên trước khi bốc, không sửa used cũ", () => {
  const used = { month: [1, 2] };
  const d = draw(TASKS[1], lists, used);
  assert.equal(d.display, `Tháng ${d.value}`);
  assert.equal(d.reel.length, 10);
  assert.ok(d.reel.includes(d.display));
  assert.deepEqual(used, { month: [1, 2] });
  assert.deepEqual(d.used.month.slice(0, 2), [1, 2]);
  assert.equal(d.used.month.length, 3);
});

test("chưa có danh sách quê: ô 6 chỉ hiện luật, không bốc, không bị làm mờ", () => {
  const noTowns = { players, hometowns: [] };
  assert.equal(activeRule(TASKS[5], noTowns), null);
  assert.equal(isExhausted(TASKS[5], noTowns, {}), false);
  assert.equal(draw(TASKS[5], noTowns, {}), null);
});

test("ô không có luật hoặc luật lạ thì không bốc", () => {
  assert.equal(activeRule(TASKS[4], lists), null);
  assert.equal(activeRule({ title: "x", rule: { pick: "dog" } }, lists), null);
  assert.equal(draw(TASKS[4], lists, {}), null);
});

test("availability làm mờ ô 4 khi đã đủ 6 lượt", () => {
  const { used } = drawMany(3, 6);
  assert.deepEqual(availability(TASKS, lists, used), [true, true, true, false, true, true]);
});

test("tên đã ra mà bị xoá khỏi danh sách: bị bỏ qua, nhưng max vẫn tính theo số lượt đã ra", () => {
  const used = { santa: ["Người đã nghỉ", "Người 1"] };
  const c = candidates(TASKS[3].rule, lists, used);
  assert.equal(c.length, 49);
  assert.ok(!c.includes("Người 1"));
  const { values } = drawMany(3, 10, used);
  assert.equal(values.length, 4);
});

test("parseList bỏ dòng trống, khoảng trắng và tên trùng", () => {
  assert.deepEqual(parseList(" A \n\nB\r\nA\n  \n"), ["A", "B"]);
  assert.deepEqual(parseList(""), []);
});

test("validUsed chỉ giữ mảng chuỗi/số, dữ liệu hỏng trả undefined", () => {
  assert.deepEqual(validUsed({ a: [1, "x"], b: "x", c: [null, 2] }), { a: [1, "x"], c: [2] });
  assert.equal(validUsed(null), undefined);
  assert.equal(validUsed([1, 2]), undefined);
});

test("sanitizeRule giữ luật hợp lệ, bỏ luật hỏng", () => {
  assert.deepEqual(sanitizeRule({ pick: "person", pool: "santa", max: 6, junk: 1 }), {
    pick: "person",
    pool: "santa",
    max: 6,
  });
  assert.deepEqual(sanitizeRule({ pick: "month" }), { pick: "month" });
  assert.equal(sanitizeRule({ pick: "dog" }), undefined);
  assert.equal(sanitizeRule(null), undefined);
  assert.deepEqual(sanitizeRule({ pick: "person", max: -2 }), { pick: "person" });
});

test("ruleLabel mô tả luật của từng ô", () => {
  assert.equal(ruleLabel(TASKS, 0), "Bốc 1 người · chung lượt với ô 3");
  assert.equal(ruleLabel(TASKS, 1), "Bốc 1 tháng");
  assert.equal(ruleLabel(TASKS, 3), "Bốc 1 người · tối đa 6 lượt");
  assert.equal(ruleLabel(TASKS, 4), "");
  assert.equal(ruleLabel(TASKS, 5), "Bốc 1 quê");
});

test("poolSummary gom theo nhóm, kèm ô, số đã ra và tổng", () => {
  const used = { chosen: ["Người 2"], santa: ["Người 1", "Người 3"], month: [7, 3] };
  const s = poolSummary(TASKS, lists, used);
  assert.deepEqual(
    s.map((p) => [p.pool, p.cells, p.count, p.total]),
    [
      ["chosen", [1, 3], 1, 50],
      ["month", [2], 2, 12],
      ["santa", [4], 2, 6],
      ["hometown", [6], 0, 5],
    ]
  );
  assert.deepEqual(s[1].shown, ["Tháng 7", "Tháng 3"]);
});

test("parseList gộp tên trùng khác dạng mã hoá dấu (NFD/NFC) và khoảng trắng thừa", () => {
  const nfd = "Hà Nội".normalize("NFD");
  assert.deepEqual(parseList(`Hà Nội\n${nfd}\nBoss  Tiến\nBoss Tiến`), ["Hà Nội", "Boss Tiến"]);
  // tên đã ra (NFC) vẫn được nhận ra sau khi dán lại danh sách dạng NFD
  const l = { players: parseList(`Boss Tiến\n${"Mai Diệu Ly".normalize("NFD")}`), hometowns: [] };
  const c = candidates({ pick: "person" }, l, { person: ["Mai Diệu Ly"] });
  assert.deepEqual(c, ["Boss Tiến"]);
});

test("cleanList làm sạch danh sách trong config (khoảng trắng, trùng, kiểu sai)", () => {
  assert.deepEqual(cleanList(["Hà Nội ", "Hà Nội", "Bắc  Ninh", 5, null]), ["Hà Nội", "Bắc Ninh"]);
  assert.deepEqual(cleanList(undefined), []);
});
