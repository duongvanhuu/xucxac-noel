// Cây thông linh sam (chiều cao = 1 đơn vị, gốc ở y = 0): cành mọc thành tầng quanh thân,
// mỗi cành là một chùm lá phẳng xoè ngang có nhánh bên, ngọn cành hơi cong lên; tuyết đọng trên tầng lá.
// Bản trang trí có quả châu treo ở đầu cành, chuỗi hạt vắt ngang, dây đèn ấm quấn xoắn và ngôi sao kim loại.
import * as THREE from "three";
import { ball, beadString, foliageMesh, lightSprite, mesh, seeded, shadowAll, TAU, UP } from "./common.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* cục tuyết: khối cầu méo, đáy phẳng, có thể dùng chung cho nhiều chỗ */
let blobGeo = null;
export function snowBlobGeometry() {
  if (blobGeo) return blobGeo;
  const geo = new THREE.SphereGeometry(1, 20, 12);
  const rnd = seeded(9);
  const bumps = Array.from({ length: 8 }, () => [V(rnd() - 0.5, rnd() * 0.8, rnd() - 0.5).normalize(), 0.12 + rnd() * 0.16]);
  const p = geo.attributes.position;
  const v = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let r = 1;
    for (const [d, a] of bumps) r += a * Math.pow(Math.max(0, v.dot(d)), 3);
    v.multiplyScalar(r);
    if (v.y < 0) v.y *= 0.3;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  blobGeo = geo;
  return geo;
}

/* ngôi sao 5 cánh dạng khối giác cắt (mỗi mặt phẳng phản chiếu một mảng sáng riêng) */
function starGeometry(R, r, depth) {
  const rim = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r : R;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    rim.push([Math.cos(a) * rr, Math.sin(a) * rr, 0]);
  }
  const pos = [];
  for (let i = 0; i < 10; i++) {
    const a = rim[i];
    const b = rim[(i + 1) % 10];
    pos.push(0, 0, depth, ...a, ...b);
    pos.push(0, 0, -depth, ...b, ...a);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/* quả châu giọt nước (tiện xoay quanh trục) */
let dropGeo = null;
function teardropGeometry() {
  if (dropGeo) return dropGeo;
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const y = -1.9 + t * 2.9; // đáy nhọn ở dưới, phần tròn ở trên
    const r = t < 0.62 ? Math.sin((t / 0.62) * Math.PI * 0.5) ** 1.6 * 0.95 : Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2)) * 0.95;
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  dropGeo = new THREE.LatheGeometry(pts, 28);
  return dropGeo;
}

let capGeo = null;
let threadGeo = null;

// decorated: quả châu + chuỗi hạt + dây đèn + sao; lights / star: chỉ dây đèn / ngôi sao (cây ngoài trời)
// clump: hệ số kích thước cục tuyết (cây lớn dùng nhỏ hơn để cục tuyết không to theo cây)
export function makeTree(S, { seed, decorated = false, lights = decorated, star = decorated, snow = 0.3, clump = 1 }) {
  const rnd = seeded(seed);
  const g = new THREE.Group();
  const twinkles = [];
  const crown0 = 0.085;
  const crownH = 0.87;
  const Rmax = 0.235;
  const radiusAt = (v) => Rmax * Math.pow(1 - v, 1.04) + 0.012;
  const yAt = (v) => crown0 + v * crownH;

  g.add(mesh(new THREE.CylinderGeometry(0.005, 0.034, 0.93, 10), S.bark, 0, 0.465, 0));
  // lõi tối bên trong để không nhìn xuyên qua tán
  g.add(mesh(new THREE.ConeGeometry(Rmax * 0.52, crownH * 0.9, 20), S.darkGreen, 0, crown0 + crownH * 0.45, 0));

  const items = [];
  const branches = [];
  const tiers = decorated ? 20 : 17;
  for (let k = 0; k < tiers; k++) {
    const v = Math.min(0.95, (k / tiers) * 0.97 + (rnd() - 0.5) * 0.02);
    const R = radiusAt(v);
    const count = Math.max(4, Math.round(5 + 6 * (1 - v)));
    const base = k * 2.39996;
    const tierShade = 0.6 + 0.42 * v; // tầng dưới bị tầng trên che nên tối hơn
    const snowP = snow * (0.95 + 0.8 * (1 - v));
    for (let b = 0; b < count; b++) {
      const th = base + (b / count) * TAU + (rnd() - 0.5) * 0.45;
      const L = R * (0.84 + rnd() * 0.28);
      const radial = V(Math.cos(th), 0, Math.sin(th));
      const perp = V(-Math.sin(th), 0, Math.cos(th));
      const d = radial.clone().setY(-0.2 + 0.42 * v + (rnd() - 0.5) * 0.1).normalize();
      const o = V(0, yAt(v) + (rnd() - 0.5) * 0.03 * (1 - v), 0).addScaledVector(radial, 0.012);
      const normal = radial.clone().setY(0.62).normalize();
      // tấm lá nằm gần ngang, hơi nghiêng về phía trước cho thấy mặt trên
      const shelf = perp.clone().addScaledVector(UP, 0.55).normalize();
      const add = (pos, dir, len, shade, snowy) =>
        items.push({ pos, dir, side: shelf, normal, roll: (rnd() - 0.5) * 0.9, len, w: len * 0.7, shade, snowy });

      add(o.clone(), d.clone(), L, tierShade * (0.85 + rnd() * 0.25), rnd() < snowP);
      for (let s = 0.16; s < 0.88; s += 0.14 + rnd() * 0.04) {
        const p = o.clone().addScaledVector(d, L * s);
        for (const sgn of [-1, 1]) {
          const beta = 0.55 + rnd() * 0.35;
          const dir = d.clone().multiplyScalar(Math.cos(beta)).addScaledVector(perp, sgn * Math.sin(beta));
          dir.y = d.y + (rnd() - 0.45) * 0.28;
          dir.normalize();
          add(p, dir, L * (0.62 - 0.4 * s) * (0.85 + rnd() * 0.3), tierShade * (0.55 + 0.6 * s) * (0.85 + rnd() * 0.3), rnd() < snowP * 0.8);
        }
      }
      // ngọn cành cong lên, màu chồi non sáng hơn
      add(o.clone().addScaledVector(d, L * 0.78), d.clone().setY(d.y + 0.5).normalize(), L * 0.32, tierShade * 1.18, rnd() < snowP * 0.5);
      branches.push({ th, v, L, o, d, radial });
    }
  }
  // cành con lấp đầy phía trong
  for (let i = 0; i < (decorated ? 420 : 320); i++) {
    const v = rnd() * 0.95;
    const th = rnd() * TAU;
    const rho = radiusAt(v) * (0.2 + rnd() * 0.5);
    const radial = V(Math.cos(th), 0, Math.sin(th));
    const len = radiusAt(v) * 0.6 + 0.025;
    items.push({
      pos: V(radial.x * rho, yAt(v), radial.z * rho),
      dir: radial.clone().setY(-0.1 + rnd() * 0.5).normalize(),
      normal: radial.clone().setY(0.5).normalize(),
      roll: rnd() * TAU,
      len,
      w: len * 0.7,
      shade: 0.32 + rnd() * 0.2,
      snowy: false,
    });
  }
  // ngọn cây
  const topY = yAt(0.965);
  for (const roll of [0.25, 1.85]) {
    items.push({ pos: V(0, topY - 0.1, 0), dir: UP.clone(), normal: V(0, 0.35, 1).normalize(), roll, len: 0.15, w: 0.075, shade: 1.08, snowy: snow > 0.4 });
  }
  g.add(foliageMesh(S, items));

  // tuyết đọng thành cục trên mặt cành (chỉ nửa nhìn thấy được)
  const clumps = [];
  for (const b of branches) {
    if (b.radial.z < -0.35 || b.v > 0.9) continue;
    const n = Math.floor((snow * 3.5 + rnd() * snow * 3) / clump);
    for (let i = 0; i < n; i++) {
      const s = 0.15 + rnd() * 0.75;
      const p = b.o.clone().addScaledVector(b.d, b.L * s);
      p.addScaledVector(V(-Math.sin(b.th), 0, Math.cos(b.th)), (rnd() - 0.5) * b.L * 0.35 * (1 - s));
      p.y += 0.003 + 0.004 * (1 - s);
      const r = (0.007 + rnd() * 0.009) * (1 - 0.35 * b.v) * (1.15 - 0.55 * s) * clump;
      clumps.push({ p, r, th: b.th + (rnd() - 0.5) * 0.7 });
    }
  }
  if (clumps.length) {
    const inst = new THREE.InstancedMesh(snowBlobGeometry(), S.snow, clumps.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    clumps.forEach((c, i) => {
      q.setFromAxisAngle(UP, -c.th);
      m.compose(c.p, q, V(c.r * 1.9, c.r * 0.85, c.r * 1.35));
      inst.setMatrixAt(i, m);
    });
    if (S.shadows) inst.castShadow = inst.receiveShadow = true;
    g.add(inst);
  }

  const ctx = { branches, radiusAt, yAt, twinkles };
  if (decorated) decorate(S, g, rnd, ctx);
  if (lights) stringLights(S, g, rnd, ctx, decorated ? { count: 120, turns: 6.2, size: 0.05 } : { count: 170, turns: 8, size: 0.034 });
  if (star) topStar(S, g, ctx);

  g.userData.twinkles = twinkles;
  g.rotation.x = 0.09; // nhìn hơi từ trên xuống
  return shadowAll(S, g);
}

function decorate(S, g, rnd, { branches, radiusAt, yAt, twinkles }) {
  capGeo ||= new THREE.CylinderGeometry(0.3, 0.36, 0.42, 12);
  threadGeo ||= new THREE.CylinderGeometry(0.0009, 0.0009, 1, 4).translate(0, -0.5, 0);

  // quả châu treo ở đầu cành phía trước
  const front = branches.filter((b) => b.radial.z > 0.12 && b.v < 0.86);
  for (let i = front.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [front[i], front[j]] = [front[j], front[i]];
  }
  front.slice(0, 50).forEach((b, i) => {
    const r = (0.0175 + rnd() * 0.008) * (1 - 0.3 * b.v);
    const hook = b.o.clone().addScaledVector(b.d, b.L * (0.6 + rnd() * 0.22));
    hook.y -= 0.004;
    const drop = 0.008 + rnd() * 0.012;
    const holder = new THREE.Group();
    holder.position.copy(hook);
    const thread = mesh(threadGeo, S.gold);
    thread.scale.y = drop;
    holder.add(thread);
    const mat = S.baubles[i % S.baubles.length];
    const teardrop = i % 6 === 5;
    const top = -drop;
    const cap = mesh(capGeo, S.gold, 0, top - r * 0.12, 0);
    cap.scale.setScalar(r);
    holder.add(cap);
    if (teardrop) {
      const tear = mesh(teardropGeometry(), mat, 0, top - r * 1.05, 0);
      tear.scale.setScalar(r * 1.05);
      holder.add(tear);
    } else {
      holder.add(ball(S, mat, r, 0, top - r * 1.15, 0));
    }
    holder.rotation.z = (rnd() - 0.5) * 0.15;
    g.add(holder);
  });

  // chuỗi hạt vắt ngang mặt trước, chùng xuống ở giữa
  [[0.2, S.gold], [0.37, S.satinCream], [0.53, S.gold], [0.69, S.satinCream]].forEach(([v0, mat], k) => {
    const pts = [];
    const th1 = 0.12 * Math.PI + (k % 2) * 0.1;
    const th2 = 0.88 * Math.PI - (k % 2) * 0.1;
    for (let j = 0; j <= 14; j++) {
      const f = j / 14;
      const th = th1 + (th2 - th1) * f;
      const v = v0 + 0.05 * (f - 0.5) * (k % 2 ? -1 : 1) - 0.045 * Math.sin(Math.PI * f) * (1 - 0.4 * v0);
      const rr = radiusAt(v) * 0.9 + 0.01;
      pts.push(V(Math.cos(th) * rr, yAt(v), Math.sin(th) * rr));
    }
    g.add(beadString(S, mat, pts, 0.0042, 0.0112));
  });
}

// ngôi sao kim loại trên ngọn + quầng sáng
function topStar(S, g, { yAt, twinkles }) {
  const starMat = S.gold.clone();
  starMat.emissive = new THREE.Color("#ffae2a");
  starMat.emissiveIntensity = 0.5;
  starMat.roughness = 0.16;
  const starY = yAt(1) + 0.055;
  const star = mesh(starGeometry(0.072, 0.03, 0.026), starMat, 0, starY, 0);
  g.add(star);
  g.userData.star = star;
  const halo = lightSprite(S, twinkles, 0, 0.32, 0, starY, -0.05, "#ffd27a");
  halo.material.opacity = 0.75;
  twinkles.pop(); // quầng sáng của sao không nhấp nháy
  g.add(halo);
  g.userData.halo = halo;
}

// dây đèn ấm quấn xoắn từ gốc lên ngọn
function stringLights(S, g, rnd, { radiusAt, yAt, twinkles }, { count, turns, size }) {
  let idx = 0;
  for (let i = 0; i < count; i++) {
    const u = i / count;
    const v = 0.03 + u * 0.88;
    const th = u * TAU * turns + 0.4 + (rnd() - 0.5) * 0.25;
    if (Math.sin(th) < -0.25) continue; // nửa sau bị tán che
    const rr = radiusAt(v) * (0.86 + rnd() * 0.14) + 0.008;
    g.add(lightSprite(S, twinkles, idx++, size * (1 - 0.3 * u), Math.cos(th) * rr, yAt(v), Math.sin(th) * rr));
  }
  twinkles.forEach((tw, i) => (tw.on = 1.5 + i * 0.016));
}
