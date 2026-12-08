// Tiện ích dùng chung cho cảnh 3D: hình học, vật liệu, tán lá, đèn, nơ ruy băng.
import * as THREE from "three";
import { seeded } from "../lib/pine.js";
import { flareTexture, glitterNormal, sprigAtlas, stripeTexture } from "./textures.js";

export { seeded };
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
export const easeOutBack = (x) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);
export const UP = new THREE.Vector3(0, 1, 0);
// đèn ấm kiểu fairy light, điểm thêm vài bóng vàng cam / đỏ ấm
export const LIGHT_COLORS = ["#ffd88a", "#fff1cf", "#ffc566", "#ffe6b0", "#ff9e6e", "#ffd88a"];

/* ---------- Vật liệu dùng chung ---------- */
export function createShared({ shadows }) {
  const atlas = sprigAtlas();
  const glitter = glitterNormal();
  const glass = (color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ color, metalness: 0.7, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.35, ...extra });
  const satin = (color, sheenColor, metalness = 0.15) =>
    new THREE.MeshPhysicalMaterial({ color, metalness, roughness: 0.32, sheen: 1, sheenColor, sheenRoughness: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.3 });
  const S = {
    shadows,
    sphere: new THREE.SphereGeometry(1, 32, 20),
    foliage: new THREE.MeshStandardMaterial({
      map: atlas,
      vertexColors: true,
      alphaTest: 0.42,
      alphaToCoverage: true,
      roughness: 0.78,
      metalness: 0,
      envMapIntensity: 0.4,
    }),
    foliageDepth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: 0.42 }),
    darkGreen: new THREE.MeshStandardMaterial({ color: "#04200f", roughness: 1, envMapIntensity: 0.15 }),
    bark: new THREE.MeshStandardMaterial({ color: "#4a3020", roughness: 0.95 }),
    snow: new THREE.MeshStandardMaterial({ color: "#c9d2e0", roughness: 0.88, emissive: "#d8e4f4", emissiveIntensity: 0.04 }),
    // quả châu: thuỷ tinh tráng gương, nhũ kim tuyến, sa-tanh
    baubles: [
      glass("#b5081d"),
      glass("#d7a43a", { metalness: 1, roughness: 0.2 }),
      glass("#e9e2cf", { metalness: 1, roughness: 0.14 }),
      new THREE.MeshPhysicalMaterial({ color: "#c9cfd8", metalness: 1, roughness: 0.32, normalMap: glitter, normalScale: new THREE.Vector2(1.4, 1.4) }),
      new THREE.MeshPhysicalMaterial({ color: "#8c0c19", metalness: 0.35, roughness: 0.42, sheen: 0.6, sheenColor: "#ff9a9a" }),
      new THREE.MeshPhysicalMaterial({ color: "#d9a53c", metalness: 1, roughness: 0.3, normalMap: glitter, normalScale: new THREE.Vector2(1.2, 1.2) }),
      glass("#16683c"),
    ],
    gold: new THREE.MeshPhysicalMaterial({ color: "#f2c15a", metalness: 1, roughness: 0.22, clearcoat: 0.4 }),
    berry: glass("#c4101f", { metalness: 0.1, roughness: 0.18 }),
    satinRed: satin("#c0162a", "#ff8f8f"),
    satinGold: satin("#dba331", "#fff0b8", 0.55),
    satinGreen: satin("#12603a", "#8fe0b0"),
    satinCream: satin("#f5efe2", "#ffffff", 0.05),
    candy: new THREE.MeshPhysicalMaterial({ map: stripeTexture(), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }),
    glow: flareTexture(),
    glitter,
  };
  return S;
}

/* ---------- Tiện ích dựng hình ---------- */
export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

export function ball(S, mat, r, x, y, z) {
  const m = mesh(S.sphere, mat, x, y, z);
  m.scale.setScalar(r);
  return m;
}

export function shadowAll(S, group, { cast = true, receive = true } = {}) {
  if (!S.shadows) return group;
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
  return group;
}

/*
 * Tán lá: mỗi cành là hai tấm phẳng bắt chéo (gốc ở "pos", vươn theo "dir"), gộp chung một lưới.
 * "side" (nếu có) là trục bề ngang của tấm thứ nhất — đặt nằm ngang để cành xoè thành tầng như cây thật.
 * Pháp tuyến lấy theo hình khối (item.normal) nên cả tán sáng tối như một khối; gốc cành tối, ngọn sáng.
 * items: [{ pos, dir, side?, normal, roll, len, w, shade, snowy }]
 */
const CARD = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, 0, 0, -0.5, 0, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5];
const CARD_UV = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
// cả hai chiều quay của mỗi tam giác → dùng FrontSide mà vẫn thấy hai mặt, pháp tuyến không bị lật
const CARD_INDEX = [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0, 4, 5, 6, 4, 6, 7, 6, 5, 4, 7, 6, 4];

export function foliageMesh(S, items) {
  const n = items.length;
  const pos = new Float32Array(n * 24);
  const nor = new Float32Array(n * 24);
  const col = new Float32Array(n * 24);
  const uv = new Float32Array(n * 16);
  const index = new Uint32Array(n * 24);
  const q = new THREE.Quaternion();
  const qRoll = new THREE.Quaternion();
  const basis = new THREE.Matrix4();
  const ax = new THREE.Vector3();
  const az = new THREE.Vector3();
  const v = new THREE.Vector3();
  const nv = new THREE.Vector3();
  items.forEach((it, i) => {
    if (it.side) {
      ax.copy(it.side).addScaledVector(it.dir, -it.side.dot(it.dir)).normalize();
      az.crossVectors(ax, it.dir).normalize();
      basis.makeBasis(ax, it.dir, az);
      q.setFromRotationMatrix(basis);
    } else {
      q.setFromUnitVectors(UP, it.dir);
    }
    qRoll.setFromAxisAngle(it.dir, it.roll);
    q.premultiply(qRoll);
    for (let k = 0; k < 8; k++) {
      const tip = CARD[k * 3 + 1];
      v.set(CARD[k * 3] * it.w, tip * it.len, CARD[k * 3 + 2] * it.w).applyQuaternion(q).add(it.pos);
      nv.copy(it.normal).addScaledVector(it.dir, tip * 0.45).normalize();
      const o = (i * 8 + k) * 3;
      pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
      nor[o] = nv.x; nor[o + 1] = nv.y; nor[o + 2] = nv.z;
      const c = it.shade * (tip ? 1 : 0.38);
      col[o] = c; col[o + 1] = c; col[o + 2] = c;
      uv[(i * 8 + k) * 2] = (CARD_UV[k * 2] + (it.snowy ? 1 : 0)) / 2;
      uv[(i * 8 + k) * 2 + 1] = CARD_UV[k * 2 + 1];
    }
    for (let k = 0; k < 24; k++) index[i * 24 + k] = i * 8 + CARD_INDEX[k];
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  const m = new THREE.Mesh(geo, S.foliage);
  m.customDepthMaterial = S.foliageDepth;
  m.frustumCulled = false;
  m.userData.ownGeometry = true;
  if (S.shadows) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  return m;
}

/*
 * Cộng ánh sáng vào màu nhưng giữ nguyên kênh alpha của canvas. Canvas trong suốt nằm trên nền đỏ của trang:
 * nếu cộng cả alpha (AdditiveBlending mặc định) thì quầng sáng lại che bớt nền, thành viền xám tối.
 */
export function additive(mat, premultiplied = false) {
  mat.blending = THREE.CustomBlending;
  mat.blendEquation = THREE.AddEquation;
  mat.blendSrc = premultiplied ? THREE.OneFactor : THREE.SrcAlphaFactor;
  mat.blendDst = THREE.OneFactor;
  mat.blendSrcAlpha = THREE.ZeroFactor;
  mat.blendDstAlpha = THREE.OneFactor;
  mat.depthWrite = false;
  mat.transparent = true;
  return mat;
}

export function lightSprite(S, twinkles, index, size, x, y, z, color) {
  const mat = additive(new THREE.SpriteMaterial({ map: S.glow, color: color || LIGHT_COLORS[index % LIGHT_COLORS.length] }));
  const sp = new THREE.Sprite(mat);
  sp.position.set(x, y, z);
  sp.scale.setScalar(size);
  sp.material.rotation = (index * 0.7) % 1.2;
  // on: thời điểm (giây, tính từ lúc cảnh hiện ra) đèn bật sáng trong màn mở đầu
  twinkles.push({ mat, sprite: sp, size, phase: index * 1.7, speed: 1.6 + (index % 4) * 0.5, on: 0 });
  return sp;
}

/* ---------- Nơ ruy băng ---------- */
let bowGeo = null;
function bowGeometry() {
  if (bowGeo) return bowGeo;
  const lobe = new THREE.Shape();
  lobe.moveTo(0, 0);
  lobe.bezierCurveTo(0.45, 0.95, 1.7, 1.05, 1.78, 0.14);
  lobe.bezierCurveTo(1.82, -0.72, 0.6, -0.58, 0, 0);
  const lobeGeo = new THREE.ExtrudeGeometry(lobe, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.17, bevelSize: 0.13, bevelSegments: 5, curveSegments: 18 });
  lobeGeo.translate(0, 0, -0.08);
  const tail = new THREE.Shape();
  tail.moveTo(-0.26, 0);
  tail.lineTo(0.26, 0);
  tail.lineTo(0.44, -1.75);
  tail.lineTo(0.08, -1.5);
  tail.lineTo(-0.22, -1.85);
  tail.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(tail, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  tailGeo.translate(0, 0, -0.2);
  bowGeo = { lobe: lobeGeo, tail: tailGeo };
  return bowGeo;
}

// nơ hai cánh (dùng cho vòng nguyệt quế, dây thông)
export function makeBow(S, mat, size) {
  const g = new THREE.Group();
  const geo = bowGeometry();
  for (const side of [-1, 1]) {
    const lobe = mesh(geo.lobe, mat);
    lobe.scale.x = side;
    lobe.rotation.z = side * 0.14;
    const tail = mesh(geo.tail, mat);
    tail.scale.x = side;
    tail.rotation.z = side * 0.34;
    g.add(lobe, tail);
  }
  const knot = mesh(S.sphere, mat, 0, 0, 0.12);
  knot.scale.set(0.36, 0.42, 0.34);
  g.add(knot);
  g.scale.setScalar(size);
  return shadowAll(S, g);
}

// nơ hoa nhiều vòng đặt trên nắp hộp quà (nhìn từ trên xuống, trục y hướng lên)
export function makeFloristBow(S, mat, size, loops = 7) {
  const g = new THREE.Group();
  const geo = bowGeometry();
  // mỗi vòng là một cánh dựng đứng xoè ra theo một hướng, hơi vểnh lên và xoắn nhẹ
  const add = (angle, tilt, twist, scale) => {
    const holder = new THREE.Group();
    holder.rotation.y = angle;
    const lobe = mesh(geo.lobe, mat);
    lobe.rotation.set(twist, 0, tilt);
    lobe.scale.setScalar(scale);
    holder.add(lobe);
    g.add(holder);
  };
  for (let i = 0; i < loops; i++) add((i / loops) * TAU + (i % 2) * 0.2, 0.35 + (i % 3) * 0.12, 0.45, 0.85 + (i % 3) * 0.08);
  for (let i = 0; i < 4; i++) add((i / 4) * TAU + 0.4, 0.95, 0.3, 0.55); // vòng trong nhỏ hơn, dựng đứng hơn
  g.add(ball(S, mat, 0.34, 0, 0.25, 0));
  // hai dải đuôi rủ ra hai bên, mặt ruy băng ngửa lên
  for (const side of [-1, 1]) {
    const holder = new THREE.Group();
    holder.rotation.y = side > 0 ? -0.5 : Math.PI + 0.3;
    const tail = mesh(geo.tail, mat);
    tail.rotation.set(1.3, 0, Math.PI / 2 - 0.35);
    tail.scale.set(0.9, 1.15, 1);
    holder.add(tail);
    g.add(holder);
  }
  g.scale.setScalar(size);
  return shadowAll(S, g);
}

// chuỗi hạt cườm (instanced) dọc theo một danh sách điểm, khoảng cách đều
export function beadString(S, mat, points, radius, gap) {
  const curve = new THREE.CatmullRomCurve3(points);
  const count = Math.max(2, Math.floor(curve.getLength() / gap));
  const inst = new THREE.InstancedMesh(S.sphere, mat, count);
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3(radius, radius, radius);
  const q = new THREE.Quaternion();
  for (let i = 0; i < count; i++) {
    curve.getPointAt(i / (count - 1), p);
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
  }
  if (S.shadows) inst.castShadow = true;
  return inst;
}
