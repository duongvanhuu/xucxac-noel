import { test } from "node:test";
import assert from "node:assert/strict";
import {
  availability,
  cellKey,
  cleanList,
  draw,
  hitCount,
  isExhausted,
  limitSummary,
  peopleLeft,
  randomIndex,
  recordSpin,
  ruleLabel,
  sanitizeRule,
  spinPool,
  SEEN,
  validUsed,
} from "./game.js";
import config, { santa } from "../config.js";
import { gameForPath, MAIN, otherGame, SANTA } from "../games.js";

const players = Array.from({ length: 50 }, (_, i) => `Người ${i + 1}`);
const lists = { players, hometowns: [] };
const TASKS = santa.tasks;
const GIFT = 0; // ô quà ở vị trí 1
const FIRST_ROUND = santa.firstRound !== false; // như App: trang /santa bỏ vòng đầu
const pool = (used, tasks = TASKS) => spinPool(tasks, availability(tasks, lists, used), used, FIRST_ROUND);

// một lượt quay như trong App: chọn ô trong spinPool, bốc theo luật của ô, ghi lượt quay
function spinOnce(used, { tasks = TASKS, l = lists, firstRound = FIRST_ROUND } = {}) {
  const pool = spinPool(tasks, availability(tasks, l, used), used, firstRound);
  if (!pool.length) return null;
  const i = pool[randomIndex(pool.length)];
  const d = draw(tasks[i], l, used);
  return { i, d, used: recordSpin(d ? d.used : used, tasks[i]) };
}

// chơi tới khi mọi ô hết lượt
function playToEnd() {
  let used = {};
  const spins = [];
  for (let k = 0; k < 1000; k++) {
    const r = spinOnce(used);
    if (!r) break;
    spins.push(r);
    used = r.used;
  }
  return { used, spins };
}

test("bộ ô trang /santa: 5 ô, ô quà (4 lượt) ở vị trí 1, mỗi ô trò chơi 1 lượt", () => {
  assert.deepEqual(
    TASKS.map((t) => t.title),
    ["Quà từ ông già Noel", "Santa Ho Ho Ho", "Đấu mắt", "Santa says", "Đọc nhanh không vấp"]
  );
  assert.equal(TASKS[GIFT].desc, "Chúc mừng bạn đã nhận được món quà từ ông già Noel!");
  assert.deepEqual(TASKS.map((t) => t.limit), [4, 1, 1, 1, 1], "ô quà 4 lượt, mỗi ô trò chơi 1 lượt");
  assert.equal(new Set(TASKS.map(cellKey)).size, 5, "mỗi ô một id riêng");
  assert.deepEqual(TASKS.map((t) => t.rule?.count || 1), [1, 3, 2, 3, 3]);
  assert.ok(TASKS.every((t) => t.rule?.pick === "person" && !t.rule.pool), "mọi ô dùng chung 1 danh sách người");
});

test("draw bốc đúng count người khác nhau, ghi hết vào danh sách đã ra", () => {
  const d = draw(TASKS[1], lists, {});
  assert.equal(d.values.length, 3);
  assert.equal(new Set(d.values).size, 3);
  assert.deepEqual(d.used.person, d.values);
  assert.equal(d.display, d.values.join(", "));
  assert.deepEqual(d.shown, d.values);
});

test("ô bốc 3 người hết lượt khi chỉ còn 2 người chưa ra; ô bốc 2 người vẫn còn", () => {
  const used = { person: players.slice(0, 48) };
  assert.equal(isExhausted(TASKS[1], lists, used), true);
  assert.equal(draw(TASKS[1], lists, used), null);
  assert.equal(isExhausted(TASKS[2], lists, used), false);
  assert.deepEqual(draw(TASKS[2], lists, used).values.sort(), ["Người 49", "Người 50"]);
});

test("ô quà có limit 4: trúng 4 lần (4 người nhận khác nhau) là hết lượt, ô khác vẫn còn", () => {
  let used = {};
  const got = [];
  for (let k = 0; k < 4; k++) {
    assert.equal(isExhausted(TASKS[GIFT], lists, used), false);
    const d = draw(TASKS[GIFT], lists, used);
    got.push(d.value);
    used = recordSpin(d.used, TASKS[GIFT]);
  }
  assert.equal(new Set(got).size, 4);
  assert.equal(hitCount(used, TASKS[GIFT]), 4);
  assert.deepEqual(availability(TASKS, lists, used), [false, true, true, true, true]);
  assert.equal(draw(TASKS[GIFT], lists, used), null);
});

// số "lá thăm" của từng ô trong lượt tới
const tickets = (used) => TASKS.map((_, i) => pool(used).filter((x) => x === i).length);

test("trang /santa rút thăm ngẫu nhiên hoàn toàn: 8 lá (4 lá quà + 1 lá mỗi trò chơi), trúng ô nào bớt 1 lá ô đó", () => {
  assert.equal(santa.firstRound, false, "trang /santa không có vòng đầu");
  assert.notEqual(config.firstRound, false, "trang chính vẫn giữ vòng đầu");
  assert.deepEqual(tickets({}), [4, 1, 1, 1, 1]);
  let used = recordSpin(draw(TASKS[GIFT], lists, {}).used, TASKS[GIFT]);
  assert.deepEqual(tickets(used), [3, 1, 1, 1, 1]);
  used = recordSpin(draw(TASKS[2], lists, used).used, TASKS[2]);
  assert.deepEqual(tickets(used), [3, 1, 0, 1, 1]);
});

test("quà rải ngẫu nhiên trong cả ván: lượt nào (kể cả lượt đầu và lượt cuối) cũng ~1/2 cơ hội ra quà", () => {
  const GAMES = 4000;
  const giftAt = Array(8).fill(0);
  let last3Gift = 0;
  for (let game = 0; game < GAMES; game++) {
    const order = playToEnd().spins.map((s) => s.i);
    order.forEach((i, k) => (giftAt[k] += i === GIFT ? 1 : 0));
    if (order.slice(5).every((i) => i === GIFT)) last3Gift++;
  }
  // 8 lá xáo ngẫu nhiên: mỗi lượt có 4/8 khả năng là quà
  for (const n of giftAt) assert.ok(n / GAMES > 0.44 && n / GAMES < 0.56, `tỉ lệ ra quà ${n / GAMES}`);
  // 3 lượt cuối đều là quà chỉ khoảng 4/56 ≈ 7% số ván (có vòng đầu thì 100%)
  assert.ok(last3Gift / GAMES < 0.12, `3 lượt cuối đều là quà ở ${last3Gift / GAMES} số ván`);
});

test("ô trùng tên nhưng khác id: vòng đầu tính riêng từng ô", () => {
  const tasks = [
    { id: "a", title: "Quà", rule: { pick: "person" }, limit: 1 },
    { id: "b", title: "Quà", rule: { pick: "person" }, limit: 1 },
    { id: "c", title: "Hát", rule: { pick: "person", count: 2 } },
  ];
  let used = {};
  const order = [];
  for (let k = 0; k < 3; k++) {
    const r = spinOnce(used, { tasks, firstRound: true });
    order.push(r.i);
    used = r.used;
  }
  assert.deepEqual(order.sort(), [0, 1, 2]);
  assert.deepEqual(availability(tasks, lists, used), [false, false, true]);
});

test("cả ván: đúng 8 lượt, quà 4 lần, mỗi ô trò chơi đúng 1 lần, không ai bị gọi tên 2 lần", () => {
  for (let game = 0; game < 500; game++) {
    const { used, spins } = playToEnd();
    assert.equal(spins.length, 8);
    const times = TASKS.map((_, i) => spins.filter((s) => s.i === i).length);
    assert.deepEqual(times, [4, 1, 1, 1, 1]);
    const called = spins.flatMap((s) => s.d.values);
    assert.equal(called.length, 15, "4 người nhận quà + 3 + 2 + 3 + 3 người chơi");
    assert.equal(new Set(called).size, called.length, "không ai bị gọi lại");
    assert.deepEqual(used.person, called);
    assert.ok(availability(TASKS, lists, used).every((a) => a === false), "hết ván thì mọi ô mờ");
    assert.deepEqual(pool(used), []);
  }
});

test("ô đã hết lượt không bao giờ được quay vào nữa", () => {
  for (let game = 0; game < 200; game++) {
    let used = {};
    for (let k = 0; k < 8; k++) {
      const out = availability(TASKS, lists, used)
        .map((a, i) => (a ? -1 : i))
        .filter((i) => i >= 0);
      const r = spinOnce(used);
      assert.ok(!out.includes(r.i), `lượt ${k + 1} dừng ở ô ${r.i + 1} đã hết lượt`);
      used = r.used;
    }
  }
});

test("bỏ lượt (trả used về như trước): người vừa bốc được trả lại, ô quà lấy lại lượt", () => {
  const before = { "#hits": ["qua", "qua", "qua"] };
  const d = draw(TASKS[GIFT], lists, before);
  const after = recordSpin(d.used, TASKS[GIFT]);
  assert.equal(isExhausted(TASKS[GIFT], lists, after), true);
  assert.equal(isExhausted(TASKS[GIFT], lists, before), false);
  assert.equal(peopleLeft(TASKS, lists, before).left, 50);
  assert.equal(peopleLeft(TASKS, lists, after).left, 49);
});

test("số lần trúng của ô có limit được giữ khi đọc lại từ bộ nhớ trình duyệt", () => {
  const used = recordSpin(recordSpin({}, TASKS[GIFT]), TASKS[GIFT]);
  assert.deepEqual(validUsed(JSON.parse(JSON.stringify(used))), used);
  assert.deepEqual(used[SEEN], ["qua"]);
  assert.equal(hitCount(used, TASKS[GIFT]), 2);
});

test("recordSpin không đếm lần trúng cho ô không có limit (ván đổi quà ở trang chính giữ nguyên dữ liệu cũ)", () => {
  const used = recordSpin({}, config.tasks[0]);
  assert.deepEqual(used, { [SEEN]: [config.tasks[0].title] });
});

test("sanitizeRule giữ count > 1, bỏ count hỏng", () => {
  assert.deepEqual(sanitizeRule({ pick: "person", count: 3 }), { pick: "person", count: 3 });
  assert.deepEqual(sanitizeRule({ pick: "person", count: 1 }), { pick: "person" });
  assert.deepEqual(sanitizeRule({ pick: "person", count: "3" }), { pick: "person" });
  assert.deepEqual(sanitizeRule({ pick: "person", count: 0 }), { pick: "person" });
});

test("ruleLabel ghi số người bốc và số lần tối đa của ô", () => {
  assert.equal(ruleLabel(TASKS, 0), "Bốc 1 người · chung lượt với ô 2, 3, 4, 5 · ô này ra tối đa 4 lần");
  assert.equal(ruleLabel(TASKS, 1), "Bốc 3 người · chung lượt với ô 1, 3, 4, 5 · ô này ra tối đa 1 lần");
  assert.equal(ruleLabel([{ title: "A", limit: 2 }, { title: "B" }], 0), "Ô này ra tối đa 2 lần");
});

test("limitSummary: ô quà đã ra mấy / 4 lượt, mỗi ô trò chơi mấy / 1 lượt", () => {
  let used = recordSpin(recordSpin({}, TASKS[GIFT]), TASKS[2]);
  assert.deepEqual(limitSummary(TASKS, used), [
    { title: "Quà từ ông già Noel", cells: [1], count: 1, total: 4 },
    { title: "Santa Ho Ho Ho", cells: [2], count: 0, total: 1 },
    { title: "Đấu mắt", cells: [3], count: 1, total: 1 },
    { title: "Santa says", cells: [4], count: 0, total: 1 },
    { title: "Đọc nhanh không vấp", cells: [5], count: 0, total: 1 },
  ]);
  for (let k = 0; k < 5; k++) used = recordSpin(used, TASKS[GIFT]); // lỡ ghi thừa cũng không vượt quá limit
  assert.equal(limitSummary(TASKS, used)[0].count, 4);
});

test("peopleLeft: null khi không có ô bốc người", () => {
  assert.equal(peopleLeft([{ title: "A" }], lists, {}), null);
  assert.deepEqual(peopleLeft(TASKS, lists, { person: ["Người 1", "Người 2"] }), { left: 48, total: 50 });
});

test("trang /santa dùng cùng 50 người với trang chính", () => {
  assert.equal(cleanList(santa.players).length, 50);
  assert.deepEqual(santa.players, config.players);
});

test("gameForPath chọn vòng quay theo đường dẫn, khoá lưu trình duyệt không trùng nhau", () => {
  assert.equal(gameForPath("/santa"), SANTA);
  assert.equal(gameForPath("/santa/"), SANTA);
  assert.equal(gameForPath("/Santa"), SANTA);
  assert.equal(gameForPath("/"), MAIN);
  assert.equal(gameForPath(""), MAIN);
  assert.equal(gameForPath("/khac"), MAIN);
  const main = Object.values(MAIN.keys);
  assert.ok(Object.values(SANTA.keys).every((k) => !main.includes(k)));
  assert.equal(MAIN.keys.game, "xxnoel.game.v2", "ván đang chơi ở trang chính không bị mất");
});

test("nút chuyển vòng quay: trang chính ↔ /santa, mỗi bên có nhãn riêng", () => {
  assert.equal(otherGame(MAIN), SANTA);
  assert.equal(otherGame(SANTA), MAIN);
  assert.equal(otherGame(otherGame(MAIN)), MAIN);
  assert.equal(gameForPath(otherGame(MAIN).path), SANTA, "đường dẫn của nút mở đúng vòng quay");
  assert.equal(gameForPath(otherGame(SANTA).path), MAIN);
  for (const g of [MAIN, SANTA]) assert.ok(g.switchLabel && g.switchLabel.length <= 16, "nhãn nút ngắn, vừa thanh công cụ");
  assert.notEqual(MAIN.switchLabel, SANTA.switchLabel);
});
