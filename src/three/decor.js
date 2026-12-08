// Người tuyết, vòng nguyệt quế quanh vòng quay và dây thông chạy ngang phía trên trang.
import * as THREE from "three";
import { ball, foliageMesh, lightSprite, makeBow, mesh, seeded, shadowAll, TAU } from "./common.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import snowmanUrl from "../assets/models/snowman.glb?url";
import { snowMaterial } from "./snowground.js";

/* ---------- Người tuyết (chiều cao ≈ 1.15 đơn vị) ---------- */
// Quả cầu tuyết vón cục: cầu bị méo nhẹ bằng nhiễu, đáy hơi bẹt, màu đỉnh trắng ngà, dưới đáy xanh lam (khuất sáng).
function lumpySnow(rnd, { flat = 0.88, lump = 1 } = {}) {
  const WS = 48;
  const HS = 32;
  const geo = new THREE.SphereGeometry(1, WS, HS);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  const col = new Float32Array(p.count * 3);
  const ph = Array.from({ length: 8 }, () => rnd() * TAU);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n =
      lump *
      (0.03 * Math.sin(2.6 * x + ph[0]) * Math.sin(2.3 * y + ph[1]) * Math.sin(2.1 * z + ph[2]) +
        0.018 * Math.sin(5.1 * z + 2.3 * x + ph[3]) * Math.sin(4.4 * y + ph[4]) +
        0.009 * Math.sin(11 * x + ph[5]) * Math.sin(10 * y + 3 * z + ph[6]));
    const r = 1 + n;
    // đáy bẹt chỗ đè lên quả dưới / mặt tuyết
    const yy = Math.max(y, -flat);
    p.setXYZ(i, x * r, yy * r, z * r);
    let t = Math.min(1, Math.max(0, (-y - 0.15) / 0.8));
    t = t * t * (3 - 2 * t);
    const top = Math.max(0, y) * 0.06;
    col[i * 3] = 0.6 + top - 0.25 * t;
    col[i * 3 + 1] = 0.645 + top - 0.22 * t;
    col[i * 3 + 2] = 0.75 + top - 0.14 * t;
    uv.setXY(i, uv.getX(i) * 2.2, uv.getY(i) * 1.2);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  // hàn đường nối kinh tuyến và hai cực để không lộ vệt sáng
  const nrm = geo.attributes.normal;
  const v = new THREE.Vector3();
  for (let iy = 0; iy <= HS; iy++) {
    const a = iy * (WS + 1);
    const b = a + WS;
    v.set(nrm.getX(a) + nrm.getX(b), nrm.getY(a) + nrm.getY(b), nrm.getZ(a) + nrm.getZ(b)).normalize();
    nrm.setXYZ(a, v.x, v.y, v.z);
    nrm.setXYZ(b, v.x, v.y, v.z);
  }
  for (const iy of [0, HS]) {
    v.set(0, 0, 0);
    for (let ix = 0; ix <= WS; ix++) {
      const k = iy * (WS + 1) + ix;
      v.x += nrm.getX(k);
      v.y += nrm.getY(k);
      v.z += nrm.getZ(k);
    }
    v.normalize();
    for (let ix = 0; ix <= WS; ix++) nrm.setXYZ(iy * (WS + 1) + ix, v.x, v.y, v.z);
  }
  return geo;
}

// cành cây khô làm tay: nhánh chính + vài nhánh con ở đầu, gốc ở vai
function twigArm(S, rnd, len) {
  const arm = new THREE.Group();
  const seg = (r0, r1, l, x, y, rz) => {
    const geo = new THREE.CylinderGeometry(r1, r0, l, 6);
    geo.translate(0, l / 2, 0);
    const m = new THREE.Mesh(geo, S.bark);
    m.position.set(x, y, 0);
    m.rotation.z = rz;
    return m;
  };
  const bend = (rnd() - 0.5) * 0.2;
  const a = seg(0.011, 0.008, len * 0.55, 0, 0, 0);
  const b = seg(0.008, 0.005, len * 0.47, 0, len * 0.54, bend);
  a.add(b);
  arm.add(a);
  // ngón tay cành
  [
    [0.62, 0.55, 0.42],
    [0.82, -0.5, 0.3],
    [1, 0.35, 0.26],
  ].forEach(([at, rz, l]) => {
    const f = seg(0.0045, 0.0022, len * l, 0, len * 0.47 * at, rz + (rnd() - 0.5) * 0.3);
    b.add(f);
  });
  return arm;
}

/*
 * Người tuyết dựng bằng code — chỉ dùng khi không tải được mô hình GLB bên dưới.
 * variant "top": mũ chóp nỉ, khăn len xanh; variant "beanie": mũ len đỏ có quả bông, khăn đỏ, cúc than.
 */
function makeProceduralSnowman(S, { variant = "top", seed = 3 } = {}) {
  const rnd = seeded(seed);
  const g = new THREE.Group();
  S.snowmanMat ||= snowMaterial(S, { sparkle: 0.7 });
  const coal = (S.coal ||= new THREE.MeshPhysicalMaterial({ color: "#16161c", roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.5 }));
  const carrot = (S.carrot ||= new THREE.MeshStandardMaterial({ color: "#f2701a", roughness: 0.55 }));
  const beanie = variant === "beanie";
  const knit = beanie
    ? (S.knitRed ||= new THREE.MeshPhysicalMaterial({ color: "#b0141f", roughness: 0.95, sheen: 1, sheenColor: new THREE.Color("#ff9a9a"), sheenRoughness: 0.5 }))
    : (S.knitGreen ||= new THREE.MeshPhysicalMaterial({ color: "#168046", roughness: 0.95, sheen: 1, sheenColor: new THREE.Color("#8fe0b0") }));
  const cream = (S.knitCream ||= new THREE.MeshPhysicalMaterial({ color: "#f3ece0", roughness: 1, sheen: 1, sheenColor: new THREE.Color("#ffffff") }));
  const felt = (S.felt ||= new THREE.MeshPhysicalMaterial({ color: "#23232b", roughness: 0.8, sheen: 0.6, sheenColor: new THREE.Color("#8890a0") }));

  // ba quả cầu tuyết
  const body = [
    [0.25, 0.235],
    [0.18, 0.6],
    [0.13, 0.875],
  ];
  body.forEach(([r, y], i) => {
    const m = new THREE.Mesh(lumpySnow(rnd, { flat: i === 0 ? 0.82 : 0.9, lump: i === 2 ? 0.6 : 1 }), S.snowmanMat);
    m.scale.setScalar(r);
    m.position.y = y;
    m.rotation.y = rnd() * TAU;
    g.add(m);
  });
  const headY = 0.875;
  const face = (ax, ay, r) => {
    // điểm trên mặt quả đầu theo góc ngang ax, góc đứng ay
    return [Math.sin(ax) * Math.cos(ay) * r, headY + Math.sin(ay) * r, Math.cos(ax) * Math.cos(ay) * r];
  };
  for (const sx of [-1, 1]) {
    const [x, y, z] = face(sx * 0.36, 0.3, 0.128);
    const eye = ball(S, coal, 0.017, x, y, z);
    eye.scale.z = 0.017 * 0.6;
    eye.lookAt(x * 3, y, z * 3);
    g.add(eye);
  }
  for (let i = 0; i < 6; i++) {
    const a = -0.62 + i * 0.248;
    const [x, y, z] = face(a, -0.22 - Math.cos(a * 1.6) * 0.2, 0.127);
    g.add(ball(S, coal, 0.0095 + rnd() * 0.002, x, y, z));
  }
  // cà rốt: côn hơi cong, có vân ngang
  const noseGeo = new THREE.ConeGeometry(0.024, beanie ? 0.15 : 0.12, 14, 14);
  const np = noseGeo.attributes.position;
  for (let i = 0; i < np.count; i++) {
    const y = np.getY(i);
    const k = 1 + 0.08 * Math.sin(y * 160);
    np.setXYZ(i, np.getX(i) * k, y, np.getZ(i) * k + (y * y) * 1.6);
  }
  noseGeo.computeVertexNormals();
  const nose = mesh(noseGeo, carrot, 0, headY + 0.01, 0.185);
  nose.rotation.x = Math.PI / 2;
  g.add(nose);
  // cúc áo
  [0.7, 0.62, 0.54].forEach((y) => {
    const z = Math.sqrt(Math.max(0, 0.18 * 0.18 - (y - 0.6) ** 2)) + 0.004;
    const b = ball(S, coal, 0.018, 0, y, z);
    b.scale.z = 0.018 * 0.6;
    g.add(b);
  });

  // khăn quàng: vòng len + hai đuôi khăn có tua
  const scarfGeo = new THREE.TorusGeometry(0.11, 0.032, 12, 40);
  const scarf = mesh(scarfGeo, knit, 0, 0.775, 0);
  scarf.rotation.x = Math.PI / 2 + 0.08;
  g.add(scarf);
  if (beanie) {
    // sọc kem trên khăn đỏ
    for (const off of [-0.018, 0.018]) {
      const st = mesh(new THREE.TorusGeometry(0.111, 0.033, 10, 40, TAU), cream, 0, 0.775 + off, 0);
      st.rotation.x = Math.PI / 2 + 0.08;
      st.scale.z = 0.18;
      g.add(st);
    }
  }
  // đuôi khăn rủ từ nút khăn xuống, ôm theo thân; khăn đỏ có sọc kem gần tua
  const tails = beanie
    ? [
        [0.06, 0.755, 0.139, -0.3, 0.14, 0.17],
        [0.1, 0.75, 0.112, -0.45, 0.34, 0.14],
      ]
    : [[0.06, 0.755, 0.139, -0.3, 0.16, 0.16]];
  tails.forEach(([x, y, z, rx, rz, l]) => {
    const geo = new THREE.BoxGeometry(0.054, l, 0.016, 2, 6, 1);
    const tp = geo.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const v = (l / 2 - tp.getY(i)) / l; // 0 ở nút khăn, 1 ở đầu tua
      tp.setX(i, tp.getX(i) * (1 + 0.18 * v));
      tp.setZ(i, tp.getZ(i) + Math.sin(v * Math.PI) * 0.006);
    }
    geo.translate(0, -l / 2, 0);
    geo.computeVertexNormals();
    const tail = mesh(geo, knit, x, y, z);
    tail.rotation.set(rx, 0, rz);
    g.add(tail);
    if (beanie) {
      for (const at of [0.72, 0.84]) {
        const st = mesh(new THREE.BoxGeometry(0.054 * (1 + 0.18 * at) + 0.002, 0.012, 0.019), cream, 0, -l * at, 0);
        tail.add(st);
      }
    }
    for (let k = 0; k < 4; k++) {
      const fr = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 4), beanie ? cream : knit, -0.024 + k * 0.016, -l - 0.013, 0);
      tail.add(fr);
    }
  });

  if (beanie) {
    // mũ len: chỏm nửa cầu kéo dài + vành gập + quả bông
    const capGeo = new THREE.SphereGeometry(0.128, 32, 16, 0, TAU, 0, Math.PI / 2);
    const cp = capGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const y = cp.getY(i);
      // gân len dọc
      const a = Math.atan2(cp.getZ(i), cp.getX(i));
      const k = 1 + 0.035 * Math.max(0, Math.cos(a * 18)) * (1 - y / 0.13);
      cp.setXYZ(i, cp.getX(i) * k, y * 1.35, cp.getZ(i) * k);
    }
    capGeo.computeVertexNormals();
    const cap = mesh(capGeo, knit, 0, headY + 0.055, 0);
    cap.rotation.set(-0.12, 0, 0.14);
    g.add(cap);
    const brim = mesh(new THREE.TorusGeometry(0.128, 0.024, 12, 40), cream, 0, 0, 0);
    brim.rotation.x = Math.PI / 2;
    cap.add(brim);
    const pom = ball(S, cream, 0.045, 0.01, 0.18, -0.01);
    cap.add(pom);
  } else {
    g.add(mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.016, 28), felt, 0, 0.99, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.088, 0.092, 0.14, 28), felt, 0, 1.065, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.032, 28), S.satinRed, 0, 1.015, 0));
    // nhánh nhựa ruồi trên vành mũ
    for (const [x, z, rz] of [
      [0.06, 0.075, 0.5],
      [0.085, 0.055, -0.3],
    ]) {
      const leaf = mesh(new THREE.SphereGeometry(0.022, 10, 6), S.satinGreen, x, 1.02, z);
      leaf.scale.set(1.4, 0.3, 0.6);
      leaf.rotation.y = rz;
      g.add(leaf);
    }
    g.add(ball(S, S.berry, 0.011, 0.07, 1.03, 0.07), ball(S, S.berry, 0.01, 0.082, 1.03, 0.078));
  }

  // tay cành cây
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.15, 0.64, 0.01);
    shoulder.rotation.z = side * -1.05;
    shoulder.rotation.y = side * 0.15;
    const arm = twigArm(S, rnd, 0.3);
    if (side === -1) arm.scale.x = -1;
    shoulder.add(arm);
    g.add(shoulder);
    if (side === 1) g.userData.arm = shoulder;
  }
  g.userData.wave = (a, w) => {
    g.userData.arm.rotation.z = -1.05 + a * (0.75 + 0.3 * Math.sin(w * 13));
  };
  return shadowAll(S, g);
}

/*
 * Người tuyết từ mô hình "Winter Snowman" © 2024 GreyFrogGames (CC BY 4.0),
 * đã nén lại (texture WebP 512px, meshopt). Hai biến thể: "beanie" giữ mũ và khăn sọc đỏ gốc,
 * "top" đổi sọc sang xanh lá. Mô hình tải không đồng bộ; trong lúc chờ nhóm để trống,
 * nếu tải lỗi thì dùng người tuyết dựng bằng code.
 * userData.wave(a, w): vẫy cánh tay cành cây bên phải người xem, a ∈ [0, 1].
 */
const MODEL_H = 1.75; // chiều cao mô hình gốc (tới đỉnh quả bông)
const MODEL_FOOT = 0.046;

function loadSnowmanModel(S) {
  S.snowmanModel ||= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(snowmanUrl)
    .then((gltf) => gltf.scene);
  return S.snowmanModel;
}

// xoay sắc độ màu của texture (đỏ → xanh lá), giữ nguyên phần trắng
function hueShifted(mat, angle) {
  const m = mat.clone();
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uHue = { value: angle };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float uHue;
vec3 hueShift(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}`
      )
      // sau khi xoay sắc độ, dịu bớt phần màu đậm (xanh lá kiểu len thông, không quá chói)
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
{
  vec3 c = max(hueShift(diffuseColor.rgb, uHue), 0.0);
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  diffuseColor.rgb = mix(c, c * vec3(0.18, 0.25, 0.2), clamp(sat * 8.0, 0.0, 1.0));
}`
      );
  };
  m.customProgramCacheKey = () => `hue-${angle}`;
  return m;
}

function mountModel(S, g, src, { variant = "top" }) {
  const model = src.clone(true);
  const green = variant !== "beanie";
  const snowMats = (S.snowmanSnowMats ||= {});
  const greenMats = (S.snowmanGreenMats ||= {});
  model.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material.name;
    if (/Snowball/.test(name)) {
      // tuyết: bớt bóng loáng, cùng tông với mặt tuyết trong cảnh
      if (!snowMats[name]) {
        const m = o.material.clone();
        m.vertexColors = false;
        m.roughness = 0.85;
        m.envMapIntensity = 0.55;
        m.color.set("#e6e9f0");
        snowMats[name] = m;
      }
      o.material = snowMats[name];
    } else if (green && /Hat_Red|Scarf/.test(name)) {
      greenMats[name] ||= hueShifted(o.material, 2.15);
      o.material = greenMats[name];
    }
  });
  // khớp vai cho cánh tay cành cây phía +x: đặt ở đầu cành sát thân
  model.updateMatrixWorld(true);
  const branch = model.getObjectByName("Branch_L");
  const pivot = new THREE.Group();
  if (branch) {
    const box = new THREE.Box3().setFromObject(branch);
    pivot.position.set(box.min.x + 0.02, box.min.y + 0.04, branch.position.z);
    model.add(pivot);
    model.updateMatrixWorld(true);
    pivot.attach(branch);
  }
  const k = 1.15 / MODEL_H;
  model.scale.setScalar(k);
  model.position.y = -MODEL_FOOT * k;
  shadowAll(S, model);
  g.add(model);
  g.userData.wave = (a, w) => {
    pivot.rotation.z = a * (0.55 + 0.22 * Math.sin(w * 13));
  };
}

export function makeSnowman(S, opts = {}) {
  const g = new THREE.Group();
  g.rotation.set(0.1, -0.35, 0);
  g.userData.wave = () => {};
  loadSnowmanModel(S)
    .then((src) => mountModel(S, g, src, opts))
    .catch(() => {
      const p = makeProceduralSnowman(S, opts);
      g.add(p);
      g.userData.wave = p.userData.wave;
    });
  return g;
}

/* ---------- Vòng nguyệt quế (đường kính khung = 1 đơn vị) ---------- */
export function makeWreath(S) {
  const rnd = seeded(77);
  const g = new THREE.Group();
  const twinkles = [];
  const R = 0.452;
  g.add(mesh(new THREE.TorusGeometry(R, 0.034, 10, 96), S.darkGreen));

  const items = [];
  for (let i = 0; i < 1700; i++) {
    const a = rnd() * TAU;
    const radial = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    const tangent = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
    const phi = rnd() * TAU;
    const tilt = 0.55 + rnd() * 0.6;
    const dir = tangent
      .multiplyScalar(Math.cos(tilt))
      .addScaledVector(radial, Math.cos(phi) * Math.sin(tilt))
      .add(new THREE.Vector3(0, 0, Math.sin(phi) * Math.sin(tilt)));
    if (dir.z < -0.2) dir.z *= -1;
    dir.normalize();
    const off = rnd() * 0.02;
    const phi2 = rnd() * TAU;
    const len = 0.09 + rnd() * 0.04;
    const out = dir.dot(radial); // cành chĩa ra ngoài hay vào trong vòng
    items.push({
      pos: radial.clone().multiplyScalar(R + Math.cos(phi2) * off).add(new THREE.Vector3(0, 0, Math.sin(phi2) * off)),
      dir,
      normal: radial.clone().multiplyScalar(out * 1.1).add(new THREE.Vector3(0, 0, 0.75)).normalize(),
      roll: rnd() * TAU,
      len,
      w: len * 0.58,
      shade: 0.55 + rnd() * 0.55,
      snowy: rnd() < 0.14,
    });
  }
  g.add(foliageMesh(S, items));

  const at = (deg, r) => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r];
  [150, 108, 66, 24, -24, -66, -150, 168].forEach((d, i) => {
    const [x, y] = at(d, R + (i % 2 ? -0.012 : 0.012));
    g.add(ball(S, S.baubles[[0, 1, 2, 0, 5, 2, 0, 3][i]], 0.028, x, y, 0.1));
  });
  [171, 129, 87, 45, -45, -108, -129, -171, 5].forEach((d, i) => {
    const [x, y] = at(d, R + (i % 2 ? 0.014 : -0.014));
    [[-0.013, -0.007], [0.013, -0.007], [0, 0.014]].forEach(([dx, dy]) => g.add(ball(S, S.berry, 0.0145, x + dx, y + dy, 0.11)));
  });
  for (let d = 18, i = 0; d < 360; d += 20, i++) {
    if (d > 255 && d < 285) continue; // chừa chỗ cho nơ
    const [x, y] = at(d, R + (i % 2 ? 0.02 : -0.02));
    g.add(lightSprite(S, twinkles, i, 0.055, x, y, 0.16));
  }
  twinkles.forEach((tw, i) => (tw.on = 1 + i * 0.07));
  const bow = makeBow(S, S.satinRed, 0.058);
  bow.position.set(0, -R - 0.014, 0.2);
  g.add(bow);

  g.userData.twinkles = twinkles;
  return g;
}

/* ---------- Dây thông chạy ngang phía trên (toạ độ pixel) ---------- */
export function makeGarland(S, W) {
  const small = W < 600;
  const rnd = seeded(7);
  const g = new THREE.Group();
  const twinkles = [];
  const top = small ? 10 : 14;
  const amp = small ? 16 : 30;
  const swags = Math.max(2, Math.round(W / (small ? 195 : 370)));
  const sw = W / swags;
  const yAt = (x) => top + amp * Math.sin(Math.PI * ((((x / sw) % 1) + 1) % 1));

  const items = [];
  const step = small ? 2.4 : 1.7;
  for (let x = -12; x <= W + 12; x += step) {
    const sign = rnd() < 0.5 ? -1 : 1;
    const tilt = 0.6 + rnd() * 0.6;
    const phi = rnd() * TAU;
    const dir = new THREE.Vector3(sign * Math.cos(tilt), Math.cos(phi) * Math.sin(tilt), Math.sin(phi) * Math.sin(tilt));
    if (dir.y > 0.45) dir.y *= 0.4; // cành hơi rủ xuống
    if (dir.z < -0.3) dir.z *= -1;
    dir.normalize();
    const len = (small ? 26 : 36) * (0.8 + rnd() * 0.5);
    items.push({
      pos: new THREE.Vector3(x + (rnd() - 0.5) * 5, -yAt(x) + (rnd() - 0.5) * 7, (rnd() - 0.5) * 8),
      dir,
      normal: new THREE.Vector3(0, dir.y * 0.9, 0.8).normalize(),
      roll: rnd() * TAU,
      len,
      w: len * 0.58,
      shade: 0.55 + rnd() * 0.55,
      snowy: rnd() < 0.12,
    });
  }
  g.add(foliageMesh(S, items));

  const thread = new THREE.CylinderGeometry(0.8, 0.8, 1, 6);
  const swing = [];
  const hang = (x, r, colorIndex, drop) => {
    const pivot = new THREE.Group(); // quả châu đung đưa quanh điểm treo
    pivot.position.set(x, -(yAt(x) + 6), 40);
    const t = mesh(thread, S.gold, 0, -drop / 2, 0);
    t.scale.y = drop;
    pivot.add(t, ball(S, S.baubles[colorIndex % S.baubles.length], r, 0, -drop - r, 0));
    g.add(pivot);
    swing.push({ pivot, phase: x * 0.013 });
  };
  for (let k = 0; k < swags; k++) {
    const mid = (k + 0.5) * sw;
    hang(mid, small ? 9 : 13, k, small ? 8 : 14);
    if (!small) {
      hang(mid - sw * 0.25, 9, k + 1, 8);
      hang(mid + sw * 0.25, 9, k + 2, 8);
    }
  }
  for (let k = 0; k <= swags; k++) {
    const bow = makeBow(S, S.satinGold, small ? 8 : 12);
    bow.position.set(k * sw, -(top + 4), 60);
    g.add(bow);
  }
  const gap = small ? 44 : 62;
  for (let x = gap / 2, i = 0; x < W; x += gap, i++) {
    g.add(lightSprite(S, twinkles, i, small ? 22 : 30, x, -(yAt(x) + 8), 50));
  }
  twinkles.forEach((tw, i) => (tw.on = 0.6 + i * 0.035));
  g.userData.twinkles = twinkles;
  g.userData.swing = swing;
  return g;
}
