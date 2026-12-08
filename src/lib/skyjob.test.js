import assert from "node:assert/strict";
import { test } from "node:test";
import { createSkyJobs } from "./skyjob.js";

// worker giả: ghi lại tin nhắn, trả lời khi test gọi reply()
function fakeWorkers() {
  const made = [];
  const make = () => {
    const w = {
      posted: [],
      terminated: false,
      postMessage(m) {
        this.posted.push(m);
      },
      terminate() {
        this.terminated = true;
      },
      reply(m) {
        this.onmessage({ data: { id: m.id, value: `worker:${m.W}` } });
      },
    };
    made.push(w);
    return w;
  };
  return { make, made };
}

const setup = (makeWorker) => {
  const results = [];
  const computed = [];
  const jobs = createSkyJobs({
    makeWorker,
    compute: (msg) => {
      computed.push(msg.W);
      return { value: `main:${msg.W}` };
    },
    onResult: (r, msg) => results.push([r.value, msg.W]),
    defer: (fn) => fn(),
  });
  return { jobs, results, computed };
};

test("đổi cỡ liên tục: việc cũ đang tính bị dừng, chỉ dùng kết quả của yêu cầu mới nhất", () => {
  const F = fakeWorkers();
  const { jobs, results } = setup(F.make);
  jobs.request({ W: 100, H: 50 });
  const first = F.made[0];
  const msgA = first.posted[0];
  jobs.request({ W: 200, H: 50 });
  assert.equal(first.terminated, true, "worker đang tính việc cũ phải dừng");
  const second = F.made[1];
  first.reply(msgA); // kết quả cũ về muộn
  second.reply(second.posted[0]);
  assert.deepEqual(results, [["worker:200", 200]]);
});

test("worker rảnh thì yêu cầu sau dùng lại chính worker đó", () => {
  const F = fakeWorkers();
  const { jobs, results } = setup(F.make);
  jobs.request({ W: 100, H: 50 });
  F.made[0].reply(F.made[0].posted[0]);
  jobs.request({ W: 120, H: 50 });
  assert.equal(F.made.length, 1);
  assert.equal(F.made[0].terminated, false);
  F.made[0].reply(F.made[0].posted[1]);
  assert.deepEqual(results, [["worker:100", 100], ["worker:120", 120]]);
});

test("worker lỗi thì tính yêu cầu mới nhất trên luồng chính, và từ đó không dùng worker nữa", () => {
  const F = fakeWorkers();
  const { jobs, results, computed } = setup(F.make);
  jobs.request({ W: 100, H: 50 });
  F.made[0].onerror({ preventDefault() {} });
  assert.deepEqual(results, [["main:100", 100]]);
  jobs.request({ W: 300, H: 50 });
  assert.equal(F.made.length, 1, "không tạo worker mới sau khi worker lỗi");
  assert.deepEqual(computed, [100, 300]);
});

test("không tạo được worker thì tính trên luồng chính", () => {
  const { jobs, results } = setup(() => {
    throw new Error("không hỗ trợ module worker");
  });
  jobs.request({ W: 100, H: 50 });
  assert.deepEqual(results, [["main:100", 100]]);
});

test("dọn dẹp: dừng worker và bỏ kết quả về sau đó", () => {
  const F = fakeWorkers();
  const { jobs, results } = setup(F.make);
  jobs.request({ W: 100, H: 50 });
  const msg = F.made[0].posted[0];
  jobs.dispose();
  assert.equal(F.made[0].terminated, true);
  F.made[0].reply(msg);
  jobs.request({ W: 200, H: 50 });
  assert.deepEqual(results, []);
});
