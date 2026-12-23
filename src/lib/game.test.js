import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeRule,
  afterIndex,
  cleanList,
  availability,
  candidates,
  draw,
  firstRoundLeft,
  formatPick,
  isExhausted,
  markSeen,
  parseList,
  poolSummary,
  randomIndex,
  recordSpin,
  ruleLabel,
  sanitizeAfter,
  sanitizeRule,
  sanitizeTurns,
  sanitizeWindow,
  spinPool,
  spinsDone,
  SEEN,
  undoSpin,
  windowOdds,
  REDO,
  AVOID,
  hitCount,
  validUsed,
} from "./game.js";
import config from "../config.js";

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

test("draw trả về giá trị hiển thị và không sửa used cũ", () => {
  const used = { month: [1, 2] };
  const d = draw(TASKS[1], lists, used);
  assert.equal(d.display, `Tháng ${d.value}`);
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

// một lượt quay như trong App: chọn ô trong spinPool, bốc theo luật của ô, ghi ô đã ra
function spinOnce(used, tasks = TASKS, l = lists) {
  const pool = spinPool(tasks, availability(tasks, l, used), used);
  if (!pool.length) return null;
  const i = pool[randomIndex(pool.length)];
  const d = draw(tasks[i], l, used);
  return { i, used: markSeen(d ? d.used : used, tasks[i].title) };
}

test("vòng đầu: 6 lượt đầu ra đủ cả 6 ô (thứ tự ngẫu nhiên), sau đó mới quay ngẫu nhiên hoàn toàn", () => {
  for (let game = 0; game < 200; game++) {
    let used = {};
    const order = [];
    for (let k = 0; k < 6; k++) {
      const r = spinOnce(used);
      order.push(r.i);
      used = r.used;
    }
    assert.deepEqual([...order].sort(), [0, 1, 2, 3, 4, 5]);
    assert.deepEqual(firstRoundLeft(TASKS, availability(TASKS, lists, used), used), []);
    // vòng đầu xong: ô nào còn lượt cũng có thể trúng
    assert.deepEqual(spinPool(TASKS, availability(TASKS, lists, used), used), [0, 1, 2, 3, 4, 5]);
  }
});

test("vòng đầu vẫn tính vào luật của ô: mỗi ô có luật đã bốc 1 lượt", () => {
  let used = {};
  for (let k = 0; k < 6; k++) used = spinOnce(used).used;
  assert.equal(used.chosen.length, 2); // ô 1 và ô 3 chung nhóm
  assert.equal(used.month.length, 1);
  assert.equal(used.santa.length, 1); // còn 5 / 6 lượt
  assert.equal(used.hometown.length, 1);
  assert.equal(used[SEEN].length, 6);
});

test("vòng đầu bỏ qua ô đã hết lượt (vòng quay không dừng ở ô hết lượt)", () => {
  const tasks = [
    { title: "Một", desc: "", rule: { pick: "hometown" } },
    { title: "Hai", desc: "" },
    { title: "Ba", desc: "" },
  ];
  const l = { players, hometowns: ["Huế"] };
  let used = { hometown: ["Huế"] }; // quê duy nhất đã ra → ô "Một" hết lượt trước khi kịp ra ở vòng đầu
  assert.deepEqual(spinPool(tasks, availability(tasks, l, used), used), [1, 2]);
  for (let k = 0; k < 2; k++) used = spinOnce(used, tasks, l).used;
  assert.deepEqual(firstRoundLeft(tasks, availability(tasks, l, used), used), []); // vòng đầu xong dù "Một" chưa ra
});

test("danh sách ô đã ra ở vòng đầu được giữ khi đọc lại từ bộ nhớ trình duyệt", () => {
  assert.deepEqual(validUsed({ [SEEN]: ["Một", "Hai"], month: [7] }), { [SEEN]: ["Một", "Hai"], month: [7] });
});

test("vòng đầu: ô vừa đổi tên / thêm mới giữa ván được tính là chưa ra", () => {
  let used = {};
  for (let k = 0; k < 6; k++) used = spinOnce(used).used;
  const tasks = [...TASKS, { title: "Hát một bài", desc: "" }];
  assert.deepEqual(spinPool(tasks, availability(tasks, lists, used), used), [6]);
});

test("markSeen không sửa used cũ và không ghi trùng", () => {
  const used = { month: [3] };
  const next = markSeen(used, "Một");
  assert.deepEqual(used, { month: [3] });
  assert.deepEqual(next, { month: [3], [SEEN]: ["Một"] });
  assert.equal(markSeen(next, "Một"), next);
});

test("bỏ lượt (trả used về như trước) thì ô vừa trúng lại thành chưa ra", () => {
  const before = spinOnce({}).used;
  const r = spinOnce(before);
  assert.equal(firstRoundLeft(TASKS, availability(TASKS, lists, before), before).includes(r.i), true);
  assert.equal(firstRoundLeft(TASKS, availability(TASKS, lists, r.used), r.used).includes(r.i), false);
});

test("bộ ô trong config: 5 ô bốc 1 người + ô quà dùng chung danh sách, cả ván không ai bị gọi tên 2 lần", () => {
  const tasks = config.tasks;
  const l = { players: cleanList(config.players), hometowns: cleanList(config.hometowns) };
  const personCells = tasks.map((t, i) => (t.rule?.pick === "person" && !t.limit ? i : -1)).filter((i) => i >= 0);
  const gift = tasks.findIndex((t) => t.title === "Quà từ ông già Noel");
  assert.equal(personCells.length, 5);
  assert.equal(gift, 9, "ô quà là ô số 10");
  const others = [...personCells.slice(1), gift].map((i) => i + 1).join(", ");
  assert.equal(ruleLabel(tasks, personCells[0]), `Bốc 1 người · chung lượt với ô ${others}`);
  let used = {};
  const called = [];
  for (let k = 0; k < l.players.length; k++) {
    const i = k < 2 ? gift : personCells[k % 5]; // ô quà ra 2 lần, còn lại chia cho 5 ô bốc người
    const d = draw(tasks[i], l, used);
    called.push(d.value);
    used = recordSpin(d.used, tasks[i]);
  }
  assert.equal(new Set(called).size, l.players.length);
  for (const i of [...personCells, gift]) assert.equal(isExhausted(tasks[i], l, used), true);
});

test("danh sách quê trong config: 9 quê, không trùng, không có Hà Nội", () => {
  const towns = cleanList(config.hometowns);
  assert.equal(towns.length, 9);
  assert.ok(!towns.includes("Hà Nội"));
  assert.equal(towns.length, config.hometowns.length);
});

// một lượt quay ở trang chính, đúng như App: spinPool theo config, bốc, recordSpin
const MAIN_LISTS = { players: cleanList(config.players), hometowns: cleanList(config.hometowns) };
const MAIN_OPTS = { order: config.firstRoundOrder };
const GIFT_TITLE = "Quà từ ông già Noel";
function mainSpin(used, tasks = config.tasks, l = MAIN_LISTS) {
  const pool = spinPool(tasks, availability(tasks, l, used), used, MAIN_OPTS);
  if (!pool.length) return null;
  const i = pool[randomIndex(pool.length)];
  const d = draw(tasks[i], l, used);
  return { i, pool, used: recordSpin(d ? d.used : used, tasks[i]) };
}

// 6 lượt đầu của ván, đúng thứ tự này
const OPENING = [
  "Truyền quà",
  "Đổi quà tháng sinh",
  "Ông già Noel đổi quà",
  "Mở quà cùng quê",
  "Quà từ ông già Noel",
  "Truyền quà",
];

test("trang chính: 6 lượt đầu đúng thứ tự định sẵn, lượt 7–11 là 5 ô bốc người theo thứ tự ngẫu nhiên", () => {
  const tasks = config.tasks;
  const personTitles = tasks.filter((t) => t.rule?.pick === "person" && !t.limit).map((t) => t.title).sort();
  const seventh = new Set();
  for (let game = 0; game < 300; game++) {
    let used = {};
    const order = [];
    for (let k = 0; k < 11; k++) {
      const r = mainSpin(used);
      used = r.used;
      order.push(tasks[r.i].title);
    }
    assert.deepEqual(order.slice(0, 6), OPENING);
    assert.deepEqual([...order.slice(6)].sort(), personTitles, "lượt 7–11 là đủ 5 ô bốc người");
    assert.equal(new Set(order).size, tasks.length, "vòng đầu có đủ mọi ô");
    seventh.add(order[6]);
  }
  assert.ok(seventh.size > 1, "5 ô bốc người ra theo thứ tự ngẫu nhiên");
});

test("trang chính: bỏ lượt trong 6 lượt đầu thì vẫn giữ đúng thứ tự", () => {
  const tasks = config.tasks;
  let used = {};
  for (const title of OPENING) {
    // quay, bỏ lượt, rồi quay lại: cả hai lần đều vào đúng ô của lượt đó
    const first = mainSpin(used);
    assert.equal(tasks[first.i].title, title);
    const d = draw(tasks[first.i], MAIN_LISTS, used);
    const again = mainSpin(undoSpin(used, tasks[first.i], d ? d.values : []));
    assert.equal(tasks[again.i].title, title);
    used = again.used;
  }
  assert.equal(spinsDone(used), OPENING.length);
});

test("trang chính: ô 10 Quà từ ông già Noel ra đúng 3 lần: lượt 5 (vòng 1), lượt #2 và #8 của vòng 2", () => {
  const tasks = config.tasks;
  const gift = tasks.findIndex((t) => t.title === GIFT_TITLE);
  const round1 = 11; // 6 lượt định sẵn + 5 ô bốc người
  for (let game = 0; game < 1000; game++) {
    let used = {};
    const hits = [];
    for (let spin = 1; spin <= 30; spin++) {
      assert.equal(availability(tasks, MAIN_LISTS, used)[gift], hits.length < 3, "ra đủ 3 lần thì ô quà bị làm mờ");
      const r = mainSpin(used);
      used = r.used;
      if (r.i === gift) hits.push(spin);
    }
    assert.deepEqual(hits, [5, round1 + 2, round1 + 8]);
  }
});

test("windowOdds: mọi cách xếp các lần trong khoảng (cách nhau ít nhất gap lượt) có khả năng như nhau", () => {
  assert.deepEqual(windowOdds(1, 5), { num: 1, den: 5 });
  assert.deepEqual(windowOdds(2, 10), { num: 8, den: 36 });
  assert.deepEqual(windowOdds(2, 4), { num: 2, den: 3 });
  assert.deepEqual(windowOdds(2, 3), { num: 1, den: 1 }, "2 lần trong 3 lượt: lượt đầu và lượt cuối");
  assert.deepEqual(windowOdds(2, 7, Infinity, 3), { num: 4, den: 10 }, "lượt 14 trong khoảng 14–20, gap 3");
  assert.deepEqual(windowOdds(1, 3, 1), { num: 0, den: 1 }, "vừa ra thì lượt này nghỉ");
  assert.deepEqual(windowOdds(1, 3, 2, 3), { num: 0, den: 1 }, "gap 3: ra cách đây 2 lượt thì vẫn nghỉ");
  assert.deepEqual(windowOdds(1, 3, 3, 3), { num: 1, den: 3 });
  // không còn đủ chỗ để giữ khoảng cách: thà gần nhau còn hơn thiếu lượt
  assert.deepEqual(windowOdds(1, 1, 1), { num: 1, den: 1 });
  assert.deepEqual(windowOdds(2, 2), { num: 2, den: 2 });
  // tính đúng xác suất của từng cách xếp theo windowOdds: cách nào cũng bằng 1 / số cách xếp
  for (const gap of [1, 2, 3, 4]) {
    for (let R = 1; R <= 10; R++) {
      for (let r = 1; R - (r - 1) * (gap - 1) >= r; r++) {
        const probs = new Map();
        const walk = (slot, left, since, p, picked) => {
          if (slot > R) return left === 0 && probs.set(picked.join(","), p);
          const { num, den } = windowOdds(left, R - slot + 1, since, gap);
          const q = left ? Math.min(1, num / den) : 0;
          if (q > 0) walk(slot + 1, left - 1, 1, p * q, [...picked, slot]);
          if (q < 1) walk(slot + 1, left, since + 1, p * (1 - q), picked);
        };
        walk(1, r, Infinity, 1, []);
        const ways = [...probs.keys()];
        const spaced = (w) => w.split(",").map(Number).every((x, k, a) => k === 0 || x - a[k - 1] >= gap);
        assert.ok(ways.every(spaced), `gap=${gap} R=${R} r=${r}`);
        for (const p of probs.values()) assert.ok(Math.abs(p - 1 / ways.length) < 1e-12, `gap=${gap} R=${R} r=${r}`);
        const total = [...probs.values()].reduce((a, b) => a + b, 0);
        assert.ok(Math.abs(total - 1) < 1e-12, `gap=${gap} R=${R} r=${r}: tổng ${total}`);
      }
    }
  }
});

test("bỏ lượt ở ô có bốc: không trừ lượt, lượt quay lại vào đúng ô cũ và bốc người khác", () => {
  const tasks = config.tasks;
  const gift = tasks.findIndex((t) => t.title === GIFT_TITLE);
  // chơi tới khi ô quà ra lần 2 (lượt 13)
  let used = {};
  let before;
  let r;
  do {
    before = used;
    r = mainSpin(used);
    used = r.used;
  } while (!(r.i === gift && hitCount(used, tasks[gift]) === 2));
  const spin = spinsDone(used);
  const name = used.person[used.person.length - 1];
  assert.equal(hitCount(used, tasks[gift]), 2);
  // bỏ lượt: như App — used trước lượt đó + dấu quay lại
  const undone = undoSpin(before, tasks[gift], [name]);
  assert.equal(hitCount(undone, tasks[gift]), 1, "ô quà không bị trừ lượt");
  assert.equal(spinsDone(undone), spin - 1, "lượt bị bỏ không tính");
  assert.ok(!undone.person.includes(name), "người vừa bốc được trả về danh sách");
  // lượt quay lại: chỉ có ô quà, không bao giờ bốc lại đúng người vừa bỏ
  assert.deepEqual(spinPool(tasks, availability(tasks, MAIN_LISTS, undone), undone, MAIN_OPTS), [gift]);
  for (let k = 0; k < 200; k++) assert.notEqual(draw(tasks[gift], MAIN_LISTS, undone).value, name);
  const again = mainSpin(undone);
  assert.equal(again.i, gift);
  assert.equal(hitCount(again.used, tasks[gift]), 2, "quay lại xong mới tính lượt");
  assert.equal(again.used[REDO], undefined, "quay lại xong thì xoá dấu quay lại");
  assert.equal(again.used[AVOID], undefined);
  // lượt sau đó quay bình thường
  assert.ok(new Set(spinPool(tasks, availability(tasks, MAIN_LISTS, again.used), again.used, MAIN_OPTS)).size > 1);
});

test("bỏ lượt nhiều lần liền ở cùng ô: tránh hết những người đã bỏ; ô không bốc gì thì quay lại bình thường", () => {
  const tasks = [{ title: "A", rule: { pick: "person" } }, { title: "B" }, { title: "C" }];
  const l = { players: ["P1", "P2", "P3", "P4"], hometowns: [] };
  const all = [true, true, true];
  let used = undoSpin({}, tasks[0], ["P1"]);
  used = undoSpin(used, tasks[0], ["P2"]);
  assert.deepEqual(used[AVOID], ["P1", "P2"]);
  assert.deepEqual(spinPool(tasks, all, used, { firstRound: false }), [0]);
  for (let k = 0; k < 50; k++) assert.ok(["P3", "P4"].includes(draw(tasks[0], l, used).value));
  // tránh hết thì không còn ai: bốc trong cả danh sách còn lại
  const avoidAll = undoSpin(used, tasks[0], ["P3", "P4"]);
  assert.ok(draw(tasks[0], l, avoidAll));
  // ô đã bị xoá / hết lượt: quay bình thường
  assert.deepEqual(spinPool(tasks, [false, true, true], used, { firstRound: false }), [1, 2]);
  // ô không bốc gì: bỏ lượt chỉ trả về như trước
  const plain = { "#hits": ["B"] };
  assert.equal(undoSpin(plain, tasks[1], []), plain);
  // dấu quay lại được giữ khi tải lại trang
  assert.deepEqual(validUsed(JSON.parse(JSON.stringify(used))), used);
});

test("ô có after: chỉ ra ngay sau ô kích hoạt (kể cả giữa vòng đầu), các lần sau theo window", () => {
  const tasks = [{ title: "A" }, { title: "B" }, { title: "C" }, { title: "G", limit: 2, after: "B", window: [8, 9] }];
  const all = [true, true, true, true];
  const share = (pool, i) => pool.filter((x) => x === i).length / pool.length;
  assert.deepEqual(firstRoundLeft(tasks, all, {}), [0, 1, 2], "ô có after không thuộc vòng đầu");
  assert.deepEqual(spinPool(tasks, all, {}), [0, 1, 2]);
  let used = recordSpin({}, tasks[1]); // lượt 1: B
  assert.deepEqual(spinPool(tasks, all, used), [3], "B vừa ra → lượt 2 bắt buộc G");
  used = recordSpin(used, tasks[3]); // lượt 2: G
  assert.deepEqual(spinPool(tasks, all, used), [0, 2], "vòng đầu chạy tiếp với các ô chưa ra");
  used = recordSpin(recordSpin(used, tasks[0]), tasks[2]); // lượt 3, 4: A, C → hết vòng đầu
  assert.deepEqual(spinPool(tasks, all, used), [0, 1, 2], "chưa tới khoảng lượt 8–9 thì G không ra");
  used = recordSpin(used, tasks[1]); // lượt 5: B ra lại
  assert.deepEqual(spinPool(tasks, all, used), [0, 1, 2], "G đã ra lần đầu: B ra lại không kéo G ra nữa");
  used = recordSpin(recordSpin(used, tasks[0]), tasks[0]); // lượt 6, 7
  assert.equal(share(spinPool(tasks, all, used), 3), 1 / 2, "lượt 8: G còn 1 lần trong 2 lượt");
  used = recordSpin(used, tasks[0]); // lượt 8
  assert.deepEqual(spinPool(tasks, all, used), [3], "lượt 9: bắt buộc G");
  used = recordSpin(used, tasks[3]);
  assert.equal(isExhausted(tasks[3], lists, used), true);

  // ô kích hoạt không bao giờ ra (bị làm mờ / đổi tên): khoảng 8–9 lo đủ cả 2 lần
  const noB = [true, false, true, true];
  const log = (n) => ({ "#hits": Array.from({ length: n }, (_, k) => (k % 2 ? "C" : "A")) });
  assert.deepEqual(spinPool(tasks, noB, log(6), { firstRound: false }), [0, 2]);
  assert.deepEqual(spinPool(tasks, noB, log(7), { firstRound: false }), [3]);
  const renamed = tasks.map((t) => (t.title === "G" ? { ...t, after: "Không có ô này" } : t));
  assert.deepEqual(spinPool(renamed, all, recordSpin({}, tasks[1])), [0, 2]);
});

test("sanitizeAfter / afterIndex: tìm ô kích hoạt theo id trước, rồi theo tên", () => {
  assert.equal(sanitizeAfter("  B "), "B");
  for (const bad of [undefined, null, "", "   ", 3, ["B"]]) assert.equal(sanitizeAfter(bad), undefined);
  const tasks = [{ title: "x" }, { id: "x", title: "Một" }, { title: "G", after: "x" }];
  assert.equal(afterIndex(tasks, tasks[2]), 1);
  assert.equal(afterIndex(tasks, { after: "Một" }), 1);
  assert.equal(afterIndex(tasks, { after: "Hai" }), -1);
  assert.equal(afterIndex(tasks, { title: "y" }), -1);
});

test("ô có window: chưa tới khoảng thì không ra, không ra liền nhau, cuối khoảng thì bắt buộc ra cho đủ lượt", () => {
  const tasks = [{ title: "A" }, { title: "B" }, { title: "G", limit: 2, window: [3, 6] }];
  const all = [true, true, true];
  const log = (...cells) => ({ "#hits": cells });
  const opts = { firstRound: false };
  const share = (pool) => pool.filter((i) => i === 2).length / pool.length;
  assert.deepEqual(spinPool(tasks, all, {}, opts), [0, 1]); // lượt 1
  assert.deepEqual(spinPool(tasks, all, log("A"), opts), [0, 1]); // lượt 2
  // lượt 3: 2 lần không liền nhau trong lượt 3–6 có 3 cách (3-5, 3-6, 4-6) → lượt 3 có G ở 2/3
  assert.equal(share(spinPool(tasks, all, log("A", "B"), opts)), 2 / 3);
  // G vừa ra ở lượt 3 → lượt 4 nghỉ, lượt 5 còn 1 lần trong 2 lượt
  assert.deepEqual(spinPool(tasks, all, log("A", "B", "G"), opts), [0, 1]);
  assert.equal(share(spinPool(tasks, all, log("A", "B", "G", "A"), opts)), 1 / 2);
  // lượt 4, G chưa ra lần nào → chỉ còn cách 4-6 → bắt buộc
  assert.deepEqual(spinPool(tasks, all, log("A", "B", "A"), opts), [2]);
  // lượt 6, G vừa ra ở lượt 5 nhưng vẫn thiếu 1 lần: thà ra liền nhau còn hơn thiếu lượt
  assert.deepEqual(spinPool(tasks, all, log("A", "B", "A", "B", "G"), opts), [2]);
  // ô có window không tính vào vòng đầu
  assert.deepEqual(firstRoundLeft(tasks, all, {}), [0, 1]);
});

test("window hợp lệ: [từ, đến] là số nguyên dương, từ ≤ đến", () => {
  assert.deepEqual(sanitizeWindow([10, 15]), [10, 15]);
  assert.deepEqual(sanitizeWindow([4, 4]), [4, 4]);
  for (const bad of [undefined, null, "10-15", [10], [15, 10], [0, 5], [1.5, 3], ["10", "15"], [10, 15, 20]]) {
    assert.equal(sanitizeWindow(bad), undefined, JSON.stringify(bad));
  }
});

test("đếm lượt đã quay: theo nhật ký, ván cũ chưa có nhật ký thì đếm theo các ô đã ra", () => {
  assert.equal(spinsDone({}), 0);
  assert.equal(spinsDone({ "#hits": ["A", "A", "B"] }), 3);
  assert.equal(spinsDone({ [SEEN]: ["A", "B"] }), 2);
  // ván cũ chưa có nhật ký, 4 ô đầu đã ra (theo thứ tự cũ) → lượt tới là ô quà
  const used = { [SEEN]: ["Truyền quà", "Ông già Noel đổi quà", "Mở quà cùng quê", "Đổi quà tháng sinh"] };
  const gift = config.tasks.findIndex((t) => t.title === GIFT_TITLE);
  assert.deepEqual(spinPool(config.tasks, availability(config.tasks, MAIN_LISTS, used), used, MAIN_OPTS), [gift]);
});

test("ruleLabel ô quà trang chính ghi rõ số lần và các lượt ra; ô có after / window ghi rõ lịch", () => {
  const gift = config.tasks.findIndex((t) => t.title === GIFT_TITLE);
  assert.equal(
    ruleLabel(config.tasks, gift),
    "Bốc 1 người · chung lượt với ô 2, 3, 4, 5, 6 · ô này ra tối đa 3 lần · chỉ ra đúng ở lượt 5, 13, 19",
  );
  assert.equal(
    ruleLabel([{ title: "A" }, { title: "B" }, { title: "G", limit: 3, after: "B", window: [8, 12], gap: 3 }], 2),
    "Ô này ra tối đa 3 lần · lần đầu ra ngay sau ô 2 (B)" +
      " · các lần sau ra ngẫu nhiên trong lượt 8–12, giữa 2 lần có ít nhất 2 lượt khác · không tính vào vòng đầu",
  );
  assert.equal(
    ruleLabel([{ title: "A" }, { title: "G", limit: 2, window: [3, 5] }], 1),
    "Ô này ra tối đa 2 lần · chỉ ra ngẫu nhiên trong lượt 3–5, không liền nhau · không tính vào vòng đầu",
  );
  assert.equal(
    ruleLabel([{ title: "A" }, { title: "G", window: [3, 5] }], 1),
    "Chỉ ra ngẫu nhiên trong lượt 3–5 · không tính vào vòng đầu",
  );
});

test("firstRoundOrder: ô đã ra, hết lượt hoặc không có trên vòng quay thì bỏ qua; bỏ vòng đầu thì không áp dụng", () => {
  const tasks = [{ title: "A" }, { title: "B" }, { title: "C" }, { title: "D" }];
  const all = [true, true, true, true];
  const order = ["X", "C", "A"];
  assert.deepEqual(spinPool(tasks, all, {}, { order }), [2]);
  assert.deepEqual(spinPool(tasks, all, { [SEEN]: ["C"] }, { order }), [0]);
  assert.deepEqual(spinPool(tasks, [false, true, true, true], { [SEEN]: ["C"] }, { order }), [1, 3]);
  assert.deepEqual(spinPool(tasks, all, {}, { firstRound: false, order }), [0, 1, 2, 3]);
  // bỏ lượt (trả used về như trước) thì ô bắt buộc lại là ô duy nhất được chọn
  assert.deepEqual(spinPool(tasks, all, {}, { order: ["B"] }), [1]);
});

test("firstRoundOrder: một ô ghi 2 lần thì ra 2 lần, đúng chỗ trong thứ tự", () => {
  const tasks = [{ title: "A" }, { title: "B" }, { title: "C" }];
  const all = [true, true, true];
  const order = ["A", "B", "A"];
  let used = {};
  for (const i of [0, 1, 0]) {
    assert.deepEqual(spinPool(tasks, all, used, { order }), [i]);
    used = recordSpin(used, tasks[i]);
  }
  assert.deepEqual(spinPool(tasks, all, used, { order }), [2], "hết order thì tới ô chưa ra");
  used = recordSpin(used, tasks[2]);
  assert.deepEqual(spinPool(tasks, all, used, { order }), [0, 1, 2], "hết vòng đầu thì quay ngẫu nhiên");
});

test("ô có turns: bắt buộc ra đúng các lượt đó (kể cả giữa vòng đầu), lượt khác không bao giờ ra", () => {
  const tasks = [{ title: "A" }, { title: "B" }, { title: "G", limit: 2, turns: [2, 5] }];
  const all = [true, true, true];
  const log = (...cells) => ({ "#hits": cells, [SEEN]: [...new Set(cells)] });
  const order = ["A", "B"];
  assert.deepEqual(firstRoundLeft(tasks, all, {}), [0, 1], "không tính vào vòng đầu");
  assert.deepEqual(spinPool(tasks, all, {}, { order }), [0]);
  assert.deepEqual(spinPool(tasks, all, log("A"), { order }), [2], "lượt 2 chen vào giữa order");
  assert.deepEqual(spinPool(tasks, all, log("A", "G"), { order }), [1], "rồi order chạy tiếp");
  assert.deepEqual(spinPool(tasks, all, log("A", "G", "B"), { order }), [0, 1], "lượt 4 không ra G");
  assert.deepEqual(spinPool(tasks, all, log("A", "G", "B", "A"), { order }), [2]);
  // lỡ mất một lượt (sửa ô giữa ván): ra bù ngay lượt tới
  assert.deepEqual(spinPool(tasks, all, log("A", "B", "A"), { order }), [2]);
});

test("sanitizeTurns: các lượt là số nguyên dương, xếp tăng dần, bỏ trùng", () => {
  assert.deepEqual(sanitizeTurns([19, 5, 13, 5]), [5, 13, 19]);
  for (const bad of [undefined, null, 5, "5", [], [0, 5], [1.5], ["5"]]) {
    assert.equal(sanitizeTurns(bad), undefined, JSON.stringify(bad));
  }
});
