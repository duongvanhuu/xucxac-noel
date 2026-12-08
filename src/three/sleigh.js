// Ông già Noel trên xe trượt sơn mài đỏ viền vàng, kéo bởi 5 tuần lộc (2 cặp + Rudolph mũi đỏ dẫn đầu),
// bay ngang bầu trời theo chu kỳ, chân tuần lộc phi nước đại, để lại vệt bụi sao lấp lánh.
// Đơn vị: cả đoàn dài ≈ 2.8 (xe ở x 0..1.2, tuần lộc dẫn đầu ở x ≈ 2.7), mặt hướng về +x.
import * as THREE from "three";
import { additive, ball, clamp, mesh, TAU } from "./common.js";

export const FLY = { start: 2.8, period: 32, duration: 14.7 };
const TEAM_LEN = 3.25;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// khối thuôn (capsule) nối hai điểm a → b
function limb(geo, mat, a, b) {
  const m = new THREE.Mesh(geo, mat);
  const dir = b.clone().sub(a);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
  return m;
}

function tube(points, r, mat, seg = 40) {
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, r, 8, false), mat);
}

function materials(S) {
  const fur = (color, sheenColor) =>
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.92, sheen: 1, sheenColor: new THREE.Color(sheenColor), sheenRoughness: 0.55 });
  return {
    lacquer: new THREE.MeshPhysicalMaterial({ color: "#b10f1f", roughness: 0.35, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.5 }),
    velvet: fur("#b3121f", "#ff8a8a"),
    white: fur("#fbf6ee", "#ffffff"),
    skin: new THREE.MeshStandardMaterial({ color: "#f0c3a0", roughness: 0.7 }),
    rosy: new THREE.MeshStandardMaterial({ color: "#e98078", roughness: 0.6 }),
    black: new THREE.MeshStandardMaterial({ color: "#16161b", roughness: 0.45 }),
    leather: new THREE.MeshStandardMaterial({ color: "#3a2416", roughness: 0.6 }),
    mitten: fur("#14532f", "#7fd3a0"),
    deer: fur("#7a5134", "#d9b48c"),
    deerDark: fur("#4d3220", "#a07850"),
    cream: fur("#eadcc4", "#ffffff"),
    antler: new THREE.MeshStandardMaterial({ color: "#d9c39b", roughness: 0.65 }),
    hoof: new THREE.MeshStandardMaterial({ color: "#2a1d14", roughness: 0.5 }),
    sack: fur("#8a6440", "#e0c08a"),
    gold: S.gold,
    redNose: new THREE.MeshStandardMaterial({ color: "#ff2a2a", emissive: "#ff1a1a", emissiveIntensity: 1.6, roughness: 0.3 }),
    lantern: new THREE.MeshStandardMaterial({ color: "#fff2c4", emissive: "#ffc65a", emissiveIntensity: 2.2 }),
  };
}

/* ---------- Xe trượt + ông già Noel ---------- */
function makeSled(S, M) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(0.07, 0.13);
  s.lineTo(0.8, 0.13);
  s.bezierCurveTo(0.93, 0.13, 1.01, 0.2, 0.99, 0.31);
  s.bezierCurveTo(0.97, 0.41, 0.88, 0.44, 0.83, 0.38);
  s.lineTo(0.7, 0.3);
  s.lineTo(0.37, 0.3);
  s.bezierCurveTo(0.3, 0.3, 0.27, 0.37, 0.23, 0.5);
  s.bezierCurveTo(0.19, 0.61, 0.1, 0.65, 0.03, 0.61);
  s.bezierCurveTo(-0.03, 0.57, -0.01, 0.5, 0.04, 0.51);
  s.bezierCurveTo(0.07, 0.51, 0.07, 0.3, 0.07, 0.13);
  const body = new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 3, curveSegments: 20 });
  body.translate(0, 0, -0.2);
  g.add(new THREE.Mesh(body, M.lacquer));

  // viền vàng chạy dọc mép trên + hoa văn cuộn ở hông xe
  const rim = [V(0.985, 0.3), V(0.93, 0.405), V(0.85, 0.385), V(0.7, 0.315), V(0.37, 0.315), V(0.25, 0.47), V(0.16, 0.6), V(0.04, 0.6)];
  for (const z of [-0.222, 0.222]) {
    g.add(tube(rim.map((p) => p.clone().setZ(z)), 0.011, M.gold, 60));
    g.add(tube([V(0.12, 0.16, z), V(0.8, 0.16, z), V(0.95, 0.22, z)], 0.008, M.gold));
    const curl = [];
    for (let i = 0; i <= 30; i++) {
      const a = (i / 30) * TAU * 1.6;
      const r = 0.07 * (1 - i / 36);
      curl.push(V(0.5 + Math.cos(a) * r * 1.4, 0.225 + Math.sin(a) * r, z * 1.02));
    }
    g.add(tube(curl, 0.006, M.gold, 60));
  }
  // càng trượt vàng cong lên ở mũi + thanh chống
  for (const z of [-0.15, 0.15]) {
    g.add(tube([V(-0.04, 0.0, z), V(0.4, 0, z), V(0.92, 0, z), V(1.1, 0.02, z), V(1.2, 0.1, z), V(1.19, 0.2, z), V(1.12, 0.22, z), V(1.09, 0.17, z)], 0.015, M.gold, 60));
    for (const x of [0.16, 0.5, 0.84]) g.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.13, 8), M.gold, x, 0.065, z));
  }
  // đèn lồng nhỏ ở đầu xe
  g.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 6), M.gold, 0.9, 0.44, 0.2));
  g.add(ball(S, M.lantern, 0.022, 0.9, 0.48, 0.2));

  // bao quà phía sau
  const sack = ball(S, M.sack, 1, 0.2, 0.47, 0);
  sack.scale.set(0.13, 0.16, 0.15);
  g.add(sack);
  for (const [x, y, z, s, mat, rz] of [
    [0.17, 0.64, -0.05, 0.07, S.satinRed, 0.3],
    [0.24, 0.62, 0.06, 0.055, S.satinGold, -0.25],
    [0.12, 0.6, 0.08, 0.05, S.satinGreen, 0.5],
  ]) {
    const b = mesh(new THREE.BoxGeometry(s, s, s), mat, x, y, z);
    b.rotation.set(0.3, 0.4, rz);
    g.add(b);
  }

  // ông già Noel
  const santa = new THREE.Group();
  const coat = ball(S, M.velvet, 1, 0.43, 0.43, 0);
  coat.scale.set(0.15, 0.17, 0.15);
  santa.add(coat);
  santa.add(mesh(new THREE.TorusGeometry(0.135, 0.032, 10, 32), M.white, 0.43, 0.3, 0).rotateX(Math.PI / 2));
  santa.add(mesh(new THREE.CylinderGeometry(0.149, 0.149, 0.034, 32), M.black, 0.43, 0.41, 0));
  santa.add(mesh(new THREE.BoxGeometry(0.02, 0.04, 0.05), M.gold, 0.58, 0.41, 0));
  santa.add(ball(S, M.skin, 0.068, 0.46, 0.62, 0));
  const beard = ball(S, M.white, 1, 0.5, 0.565, 0);
  beard.scale.set(0.072, 0.09, 0.078);
  santa.add(beard);
  for (const z of [-0.026, 0.026]) {
    const m = ball(S, M.white, 1, 0.518, 0.6, z);
    m.scale.set(0.022, 0.016, 0.03);
    santa.add(m, ball(S, M.black, 0.008, 0.512, 0.648, z * 1.05), ball(S, M.rosy, 0.016, 0.505, 0.62, z * 1.7));
  }
  santa.add(ball(S, M.rosy, 0.015, 0.527, 0.622, 0));
  const hat = new THREE.Group();
  hat.position.set(0.45, 0.67, 0);
  hat.rotation.z = 0.75;
  hat.add(mesh(new THREE.ConeGeometry(0.066, 0.17, 24), M.velvet, 0, 0.085, 0));
  hat.add(mesh(new THREE.TorusGeometry(0.064, 0.021, 10, 28), M.white).rotateX(Math.PI / 2));
  hat.add(ball(S, M.white, 0.026, 0, 0.175, 0));
  santa.add(hat);
  // tay cầm dây cương, găng xanh
  const arm = new THREE.CapsuleGeometry(0.034, 0.12, 4, 10);
  for (const z of [-0.11, 0.11]) {
    const hand = V(0.63, 0.43, z * 1.05);
    santa.add(limb(arm, M.velvet, V(0.45, 0.51, z), hand.clone().add(V(-0.03, 0.01, 0))));
    santa.add(mesh(new THREE.TorusGeometry(0.03, 0.012, 8, 20), M.white, 0.592, 0.44, z * 1.05).rotateY(Math.PI / 2));
    santa.add(ball(S, M.mitten, 0.032, hand.x, hand.y, hand.z));
  }
  g.add(santa);
  g.userData.hands = [V(0.64, 0.43, -0.115), V(0.64, 0.43, 0.115)];
  return g;
}

/* ---------- Tuần lộc (gốc ở giữa thân) ---------- */
let deerGeo = null;
function deerGeometry() {
  if (deerGeo) return deerGeo;
  const antler = (side) => {
    const z = side * 0.022;
    const pts = [V(-0.01, 0.03, z), V(-0.025, 0.08, z * 1.8), V(-0.055, 0.12, z * 2.6), V(-0.05, 0.165, z * 2.8), V(-0.025, 0.19, z * 2.4)];
    const parts = [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0065, 6, false)];
    for (const [a, b] of [
      [pts[1], V(0.02, 0.11, z * 1.9)],
      [pts[2], V(-0.015, 0.15, z * 3.2)],
      [pts[3], V(-0.09, 0.19, z * 3)],
    ]) {
      parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().lerp(b, 0.5).add(V(0, 0.01, 0)), b]), 6, 0.0045, 5, false));
    }
    return parts;
  };
  deerGeo = {
    body: new THREE.CapsuleGeometry(0.072, 0.2, 6, 16),
    neck: new THREE.CapsuleGeometry(0.038, 0.1, 4, 12),
    head: new THREE.CapsuleGeometry(0.036, 0.05, 4, 12),
    snout: new THREE.CapsuleGeometry(0.024, 0.035, 4, 10),
    ear: new THREE.ConeGeometry(0.012, 0.045, 8),
    lower: new THREE.CapsuleGeometry(0.012, 0.08, 4, 8),
    hoof: new THREE.CylinderGeometry(0.012, 0.015, 0.022, 8),
    tail: new THREE.ConeGeometry(0.018, 0.05, 8),
    collar: new THREE.TorusGeometry(0.043, 0.011, 8, 24),
    antlers: [...antler(-1), ...antler(1)],
  };
  return deerGeo;
}

function makeReindeer(S, M, { rudolph = false }) {
  const G = deerGeometry();
  const g = new THREE.Group();
  const blob = (mat, x, y, z, sx, sy, sz) => {
    const b = ball(S, mat, 1, x, y, z);
    b.scale.set(sx, sy, sz);
    g.add(b);
    return b;
  };
  // thân: ngực sâu, u vai, eo thon, mông tròn; bụng và mông màu kem
  const body = new THREE.Mesh(G.body, M.deer);
  body.rotation.z = Math.PI / 2;
  body.scale.set(0.86, 1, 0.78);
  g.add(body);
  blob(M.deer, 0.1, -0.005, 0, 0.088, 0.09, 0.07);
  blob(M.deerDark, 0.06, 0.04, 0, 0.075, 0.05, 0.05);
  blob(M.deer, -0.13, 0.008, 0, 0.082, 0.08, 0.07);
  blob(M.cream, 0.0, -0.048, 0, 0.12, 0.028, 0.052);
  blob(M.cream, -0.19, 0.02, 0, 0.03, 0.055, 0.056);
  g.add(limb(G.neck, M.deer, V(0.12, 0.03, 0), V(0.22, 0.15, 0)));
  // bờm trắng xù dưới cổ
  blob(M.cream, 0.165, 0.025, 0, 0.05, 0.068, 0.046);
  blob(M.cream, 0.2, 0.08, 0, 0.034, 0.048, 0.036);
  const collar = mesh(G.collar, S.satinRed, 0.165, 0.075, 0);
  collar.quaternion.setFromUnitVectors(V(0, 0, 1), V(0.1, 0.12, 0).normalize()); // vòng cổ vuông góc với cổ
  g.add(collar);
  for (const z of [-0.036, 0, 0.036]) g.add(ball(S, M.gold, 0.0105, 0.19, 0.045, z));

  const head = new THREE.Group();
  head.position.set(0.23, 0.17, 0);
  head.add(limb(G.head, M.deer, V(-0.02, 0.0, 0), V(0.04, -0.02, 0)));
  head.add(limb(G.snout, M.deerDark, V(0.04, -0.02, 0), V(0.085, -0.045, 0)));
  for (const z of [-0.028, 0.028]) {
    head.add(ball(S, M.black, 0.0075, 0.03, 0.012, z));
    const ear = mesh(G.ear, M.deer, -0.022, 0.028, z * 1.25);
    ear.rotation.set(z > 0 ? 0.9 : -0.9, 0, 0.5);
    head.add(ear);
  }
  for (const a of G.antlers) head.add(new THREE.Mesh(a, M.antler));
  if (rudolph) {
    head.add(ball(S, M.redNose, 0.019, 0.105, -0.05, 0));
    const glow = new THREE.Sprite(additive(new THREE.SpriteMaterial({ map: S.glow, color: "#ff4a3a" })));
    glow.position.set(0.11, -0.05, 0.02);
    glow.scale.setScalar(0.12);
    head.add(glow);
    g.userData.noseGlow = glow;
  } else {
    head.add(ball(S, M.black, 0.012, 0.1, -0.052, 0));
  }
  head.rotation.z = -0.1;
  g.add(head);

  const tail = mesh(G.tail, M.cream, -0.215, 0.04, 0);
  tail.rotation.z = 1.1;
  g.add(tail);

  // chân: khớp hông → đùi (bắp to) → khớp gối → cẳng mảnh → móng
  const legs = [];
  for (const [x, z, front] of [
    [0.11, 0.04, true],
    [0.11, -0.04, true],
    [-0.13, 0.045, false],
    [-0.13, -0.045, false],
  ]) {
    const hip = new THREE.Group();
    hip.position.set(x, -0.02, z);
    const thigh = ball(S, M.deer, 1, 0, -0.04, 0);
    thigh.scale.set(front ? 0.03 : 0.042, front ? 0.065 : 0.072, front ? 0.026 : 0.03);
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.088;
    knee.add(mesh(G.lower, M.deerDark, 0, -0.045, 0));
    knee.add(mesh(G.hoof, M.hoof, 0, -0.098, 0));
    hip.add(knee);
    g.add(hip);
    legs.push({ hip, knee, front, side: z > 0 ? 0 : 0.3 });
  }
  g.userData.legs = legs;
  return g;
}

/* ---------- Cả đoàn ---------- */
export function makeSleigh(S) {
  const M = materials(S);
  const team = new THREE.Group();
  const inner = new THREE.Group(); // nhún lên xuống, nghiêng theo hướng bay
  team.add(inner);
  const sled = makeSled(S, M);
  inner.add(sled);

  const deer = [];
  const spots = [
    [1.6, 0.32, 0.2], [1.6, 0.32, -0.2],
    [2.25, 0.38, 0.2], [2.25, 0.38, -0.2],
    [2.9, 0.44, 0, true],
  ];
  spots.forEach(([x, y, z, rudolph], i) => {
    const d = makeReindeer(S, M, { rudolph });
    d.position.set(x, y, z);
    d.scale.setScalar(1.4);
    d.userData.base = d.position.clone();
    d.userData.phase = i * 0.55 + (z < 0 ? 0.25 : 0);
    inner.add(d);
    deer.push(d);
  });

  // dây cương: từ tay ông già Noel tới vòng cổ từng cặp tuần lộc; dây kéo từ mũi xe tới thân cặp đầu
  const reinMat = new THREE.LineBasicMaterial({ color: "#c9a14a", transparent: true, opacity: 0.9 });
  const rein = (n) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const line = new THREE.Line(geo, reinMat);
    line.frustumCulled = false;
    inner.add(line);
    return line;
  };
  const reins = [rein(4), rein(4), rein(2), rein(2)];

  // vệt bụi sao (toạ độ thế giới, không đi theo nhóm)
  const COUNT = 160;
  const trailGeo = new THREE.BufferGeometry();
  const tPos = new Float32Array(COUNT * 3);
  const tLife = new Float32Array(COUNT);
  const tSize = new Float32Array(COUNT);
  const tVel = new Float32Array(COUNT * 3);
  trailGeo.setAttribute("position", new THREE.BufferAttribute(tPos, 3));
  trailGeo.setAttribute("aLife", new THREE.BufferAttribute(tLife, 1));
  trailGeo.setAttribute("aSize", new THREE.BufferAttribute(tSize, 1));
  const trail = new THREE.Points(
    trailGeo,
    new THREE.ShaderMaterial({
      uniforms: { uMap: { value: S.glow }, uPx: S.pixelRatio },
      vertexShader: `attribute float aLife; attribute float aSize; varying float vLife; uniform float uPx;
        void main() { vLife = aLife; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uPx * (0.35 + 0.65 * aLife); }`,
      fragmentShader: `uniform sampler2D uMap; varying float vLife;
        void main() { float a = texture2D(uMap, gl_PointCoord).a * vLife; gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.32), vec3(1.0, 0.97, 0.86), vLife) * a * 1.3, a); }`,
    })
  );
  additive(trail.material, true);
  trail.frustumCulled = false;
  let next = 0;
  let emitAcc = 0;

  team.userData.trail = trail;
  team.visible = false;
  trail.visible = false;

  const hands = sled.userData.hands;
  const tmp = V();
  const writeLine = (line, pts) => {
    const a = line.geometry.attributes.position;
    pts.forEach((p, i) => a.setXYZ(i, p.x, p.y, p.z));
    a.needsUpdate = true;
  };
  const collar = (d) => tmp.copy(d.position).add(V(0.23, 0.1, 0));
  const chest = (d) => d.position.clone().add(V(-0.17, 0.0, 0));

  let lastT = 0;
  let dropT = 0.8; // đếm ngược tới lần thả quà kế tiếp
  // el: giây kể từ lúc cảnh hiện ra; trả về true khi đoàn đang bay trên màn hình
  team.userData.update = (el, t, W, H) => {
    const dt = Math.min(0.05, Math.max(0, t - lastT));
    lastT = t;
    const cyc = el - FLY.start;
    const p = cyc >= 0 ? (cyc % FLY.period) / FLY.duration : -1;
    const flying = p >= 0 && p <= 1;

    // hạt bụi sao vẫn trôi và tắt dần sau khi đoàn bay khỏi màn hình
    let alive = false;
    for (let i = 0; i < COUNT; i++) {
      if (tLife[i] <= 0) continue;
      tLife[i] = Math.max(0, tLife[i] - dt / 1.7);
      tVel[i * 3 + 1] -= dt * 14;
      tPos[i * 3] += tVel[i * 3] * dt;
      tPos[i * 3 + 1] += tVel[i * 3 + 1] * dt;
      alive = true;
    }

    team.visible = flying;
    if (!flying) dropT = 0.8;
    if (flying) {
      const mobile = W <= 860;
      // bay xa phía sau: cắt ngang mặt trăng bên trái, khuất sau vòng nguyệt quế ở giữa,
      // không bay qua tiêu đề và logo phía trên (trên điện thoại bay thấp hơn tiêu đề)
      const px = mobile ? 190 : clamp(W * 0.22, 250, 420);
      const scale = px / TEAM_LEN;
      const x0 = -px - 80;
      const x1 = W + 80;
      const y0 = -H * (mobile ? 0.5 : 0.53);
      const y1 = -H * (mobile ? 0.34 : 0.3);
      const x = x0 + (x1 - x0) * p;
      const y = y0 + (y1 - y0) * p + Math.sin(p * Math.PI * 2) * H * 0.025;
      const climb = Math.atan2(y1 - y0 + Math.cos(p * Math.PI * 2) * H * 0.025 * Math.PI * 2, x1 - x0);
      team.position.set(x, y, -1500);
      team.scale.setScalar(scale);
      team.rotation.set(0, -0.2, climb * 0.9);

      // cả đoàn nhún theo nhịp phi, từng con lệch pha
      inner.position.y = Math.sin(t * 2.3) * 0.03;
      inner.rotation.x = Math.sin(t * 1.1) * 0.05;
      for (const d of deer) {
        const ph = t * TAU * 1.5 + d.userData.phase * TAU;
        d.position.y = d.userData.base.y + Math.sin(ph) * 0.03;
        d.rotation.z = Math.sin(ph + 0.6) * 0.09;
        for (const L of d.userData.legs) {
          const q = ph + L.side;
          // tư thế phóng: chân trước co gập về phía trước, chân sau duỗi ra sau
          if (L.front) {
            L.hip.rotation.z = 0.95 + 0.45 * Math.sin(q);
            L.knee.rotation.z = -(1.45 + 0.4 * Math.sin(q + 1.1));
          } else {
            L.hip.rotation.z = -0.8 + 0.42 * Math.sin(q + Math.PI);
            L.knee.rotation.z = 0.3 + 0.35 * Math.sin(q + Math.PI + 1.1);
          }
        }
        if (d.userData.noseGlow) d.userData.noseGlow.material.opacity = 0.75 + 0.25 * Math.sin(t * 6);
      }
      // dây cương
      const [l1, r1, l2, r2] = [deer[0], deer[1], deer[2], deer[3]];
      const rud = deer[4];
      writeLine(reins[0], [hands[1], collar(l1).clone(), collar(l2).clone(), collar(rud).clone()]);
      writeLine(reins[1], [hands[0], collar(r1).clone(), collar(r2).clone(), collar(rud).clone()]);
      writeLine(reins[2], [V(1.0, 0.27, 0.15), chest(l1)]);
      writeLine(reins[3], [V(1.0, 0.27, -0.15), chest(r1)]);

      // thả quà từ bao quà sau xe khi đoàn bay qua giữa màn hình
      dropT -= dt;
      if (dropT <= 0 && team.userData.onDrop && x > W * 0.02 && x < W * 0.93) {
        dropT = 0.4 + Math.random() * 0.45;
        team.updateMatrixWorld(true);
        const sack = sled.localToWorld(V(0.2, 0.55, 0));
        const vx = ((x1 - x0) / FLY.duration) * 0.5;
        const s = clamp(px / 480, 0.6, 1);
        // mỗi lần rơi 1–3 hộp, toả nhẹ ra hai bên
        const r = Math.random();
        const n = r < 0.4 ? 1 : r < 0.85 ? 2 : 3;
        for (let k = 0; k < n; k++) {
          const spread = (k - (n - 1) / 2) * 26 * s;
          team.userData.onDrop(sack.x + spread, sack.y + Math.random() * 10, vx * (0.75 + Math.random() * 0.5) + spread * 1.6, s);
        }
      }

      // thả bụi sao từ đuôi xe
      emitAcc += dt * 70;
      team.updateMatrixWorld(true);
      while (emitAcc >= 1) {
        emitAcc -= 1;
        const i = next;
        next = (next + 1) % COUNT;
        tmp.set(-0.05 + Math.random() * 0.25, 0.05 + Math.random() * 0.35, (Math.random() - 0.5) * 0.3);
        sled.localToWorld(tmp);
        tPos[i * 3] = tmp.x;
        tPos[i * 3 + 1] = tmp.y;
        tPos[i * 3 + 2] = -1400;
        tVel[i * 3] = (Math.random() - 0.5) * 30;
        tVel[i * 3 + 1] = (Math.random() - 0.5) * 30;
        tLife[i] = 0.6 + Math.random() * 0.4;
        tSize[i] = 6 + Math.random() * 12;
        alive = true;
      }
    }
    trail.visible = alive;
    if (alive) {
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.aLife.needsUpdate = true;
      trailGeo.attributes.aSize.needsUpdate = true;
    }
    return flying || alive;
  };
  return team;
}
