// Quà rơi từ xe tuần lộc: hộp quà nhỏ toả sáng nhẹ, lộn vòng khi rơi, nảy một cái khi chạm tuyết
// (tung bụi tuyết), nằm lại một lúc rồi lún dần xuống tuyết. Toạ độ thế giới (pixel), y hướng lên.
import * as THREE from "three";
import { additive, clamp } from "./common.js";
import { giftMaterials, makeBox, makeHatbox } from "./gifts.js";

const GRAVITY = 520;
const REST = 8; // giây nằm trên tuyết trước khi lún xuống
const SINK = 1.4;
const POOL = 36;

export function makeDrops(S) {
  const M = giftMaterials(S);
  const group = new THREE.Group();
  const wraps = [
    [M.redFoil, S.satinGold],
    [M.plaid, S.satinRed],
    [M.goldFoil, S.satinRed],
    [M.cream, S.satinGreen],
    [M.kraft, S.satinRed],
    [M.redFoil, S.satinGreen],
    [M.velvet, S.satinGold],
    [M.goldFoil, S.satinGreen],
  ];
  // nhiều cỡ và dáng: hộp dẹt, hộp vuông, hộp cao, hộp tròn
  const shapes = [
    [36, 28],
    [44, 34],
    [30, 40],
    [52, 26],
    [40, 40],
  ];
  const items = Array.from({ length: POOL }, (_, i) => {
    const [paper, ribbon] = wraps[i % wraps.length];
    let box, h, w;
    if (i % 6 === 5) {
      w = 34 + (i % 3) * 4;
      h = 26 + (i % 2) * 8;
      box = makeHatbox(S, { r: w / 2, h, paper: i % 12 === 5 ? M.velvet : M.cream, ribbon });
    } else {
      [w, h] = shapes[i % shapes.length];
      box = makeBox(S, { w, h, d: w * (0.8 + (i % 4) * 0.07), paper, ribbon, loops: 6 });
    }
    box.position.y = -(h + 3) / 2; // xoay quanh tâm hộp
    const holder = new THREE.Group();
    holder.add(box);
    const glow = new THREE.Sprite(additive(new THREE.SpriteMaterial({ map: S.glow, color: "#ffd98a" })));
    glow.scale.setScalar(w * 2.6);
    glow.position.z = -40;
    holder.add(glow);
    holder.visible = false;
    group.add(holder);
    return { obj: holder, glow, half: (h + 3) / 2, state: "idle", t: 0, v: new THREE.Vector3(), spin: new THREE.Vector3(), rest: new THREE.Euler(), bounced: false, base: 1 };
  });

  // bụi tuyết tung lên khi quà chạm đất
  const COUNT = 420;
  const pos = new Float32Array(COUNT * 3);
  const vel = new Float32Array(COUNT * 3);
  const life = new Float32Array(COUNT);
  const size = new Float32Array(COUNT);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aLife", new THREE.BufferAttribute(life, 1));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  const puff = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { uMap: { value: S.glow }, uPx: S.pixelRatio },
      vertexShader: `attribute float aLife; attribute float aSize; varying float vLife; uniform float uPx;
        void main() { vLife = aLife; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uPx * (1.4 - 0.5 * aLife); }`,
      fragmentShader: `uniform sampler2D uMap; varying float vLife;
        void main() { float a = texture2D(uMap, gl_PointCoord).a * min(1.0, vLife * 1.6) * 0.9; gl_FragColor = vec4(vec3(0.97, 0.98, 1.0), a); }`,
      transparent: true,
      depthWrite: false,
    })
  );
  puff.frustumCulled = false;
  group.add(puff);
  let nextPuff = 0;

  function burst(x, y, z, scale) {
    for (let k = 0; k < 14; k++) {
      const i = nextPuff;
      nextPuff = (nextPuff + 1) % COUNT;
      pos[i * 3] = x + (Math.random() - 0.5) * 30 * scale;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z + 30;
      vel[i * 3] = (Math.random() - 0.5) * 160 * scale;
      vel[i * 3 + 1] = (50 + Math.random() * 110) * scale;
      life[i] = 0.6 + Math.random() * 0.4;
      size[i] = (8 + Math.random() * 12) * scale;
    }
  }

  let model = null;
  let W = 0;
  return {
    group,
    // gọi lại khi bố cục đổi: quà đang nằm trên tuyết thì ẩn đi
    setGround(m) {
      model = m;
      W = m.W;
      for (const it of items) {
        it.state = "idle";
        it.obj.visible = false;
      }
    },
    // thả một hộp quà tại (x, y) với vận tốc ngang vx (pixel/giây)
    spawn(x, y, vx, scale = 1) {
      if (!model) return;
      // chọn ngẫu nhiên một hộp đang rảnh để các kiểu quà xen kẽ nhau
      const start = Math.floor(Math.random() * items.length);
      let it = null;
      for (let k = 0; k < items.length && !it; k++) {
        const c = items[(start + k) % items.length];
        if (c.state === "idle") it = c;
      }
      if (!it) return;
      it.state = "fall";
      it.t = 0;
      it.bounced = false;
      it.base = scale * (0.85 + Math.random() * 0.35);
      it.obj.position.set(x, y, 420 + Math.random() * 460);
      it.obj.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      it.obj.scale.setScalar(it.base);
      it.v.set(vx, 40 + Math.random() * 50, 0);
      it.spin.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6);
      it.rest.set((Math.random() - 0.5) * 0.25, Math.random() * 6, (Math.random() - 0.5) * 0.3);
      it.glow.material.opacity = 0.9;
      it.obj.visible = true;
    },
    update(dt) {
      if (!model) return false;
      let busy = false;
      for (const it of items) {
        if (it.state === "idle") continue;
        busy = true;
        const o = it.obj;
        it.t += dt;
        if (it.state === "fall") {
          it.v.y -= GRAVITY * dt;
          it.v.x *= 1 - 0.35 * dt;
          o.position.x += it.v.x * dt;
          o.position.y += it.v.y * dt;
          o.rotation.x += it.spin.x * dt;
          o.rotation.y += it.spin.y * dt;
          o.rotation.z += it.spin.z * dt;
          const floor = model.surfaceY(o.position.x, o.position.z) + it.half * it.base * 0.55;
          if (o.position.x < -120 || o.position.x > W + 120) {
            it.state = "idle";
            o.visible = false;
          } else if (o.position.y <= floor) {
            o.position.y = floor;
            burst(o.position.x, floor - it.half * it.base * 0.4, o.position.z, it.base);
            if (!it.bounced && it.v.y < -160) {
              it.bounced = true;
              it.v.y *= -0.26;
              it.spin.multiplyScalar(0.4);
            } else {
              // chuẩn hoá góc để khi lật về tư thế nằm không bị xoay thêm nhiều vòng
              const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
              o.rotation.x = wrap(o.rotation.x);
              o.rotation.z = wrap(o.rotation.z);
              it.state = "rest";
              it.t = 0;
            }
          }
        } else if (it.state === "rest") {
          // lật về tư thế nằm yên trên tuyết
          const k = 1 - Math.exp(-dt * 9);
          o.rotation.x += (it.rest.x - o.rotation.x) * k;
          o.rotation.z += (it.rest.z - o.rotation.z) * k;
          it.glow.material.opacity = Math.max(0, it.glow.material.opacity - dt * 0.8);
          if (it.t > REST) {
            it.state = "sink";
            it.t = 0;
          }
        } else {
          const f = clamp(it.t / SINK, 0, 1);
          o.position.y -= dt * it.half * it.base * 1.2;
          o.scale.setScalar(it.base * (1 - f * f));
          if (f >= 1) {
            it.state = "idle";
            o.visible = false;
          }
        }
      }
      let alive = false;
      for (let i = 0; i < COUNT; i++) {
        if (life[i] <= 0) continue;
        alive = true;
        life[i] = Math.max(0, life[i] - dt * 1.3);
        vel[i * 3 + 1] -= 300 * dt;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      }
      puff.visible = alive;
      if (alive) {
        geo.attributes.position.needsUpdate = true;
        geo.attributes.aLife.needsUpdate = true;
        geo.attributes.aSize.needsUpdate = true;
      }
      return busy || alive;
    },
  };
}
