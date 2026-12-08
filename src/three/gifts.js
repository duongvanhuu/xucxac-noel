// Hộp quà (đơn vị ≈ pixel ở tỉ lệ 1, đáy ở y = 0): hộp bo góc có nắp, giấy gói thật
// (kim tuyến đỏ, dạ kẻ ô, sọc kem, nhũ vàng, kraft), ruy băng sa-tanh và nơ hoa nhiều vòng.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ball, makeFloristBow, mesh, shadowAll } from "./common.js";
import { creamStripe, crinkleNormal, goldFoil, greenPlaid, kraft, redFoil } from "./textures.js";

export function giftMaterials(S) {
  if (S.gift) return S.gift;
  const crinkle = crinkleNormal();
  const paper = (map, extra = {}) =>
    new THREE.MeshPhysicalMaterial({
      map,
      roughness: 0.55,
      normalMap: crinkle,
      normalScale: new THREE.Vector2(0.3, 0.3),
      sheen: 0.25,
      sheenColor: new THREE.Color("#ffffff"),
      sheenRoughness: 0.6,
      ...extra,
    });
  const foil = redFoil();
  S.gift = {
    plaid: paper(greenPlaid(), { roughness: 0.9, normalScale: new THREE.Vector2(0.15, 0.15), sheen: 0.9, sheenColor: new THREE.Color("#a9e0bd") }),
    redFoil: paper(foil.map, { metalnessMap: foil.metalnessMap, metalness: 1, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.18 }),
    cream: paper(creamStripe(), { roughness: 0.5 }),
    goldFoil: paper(goldFoil(), { metalness: 0.9, roughness: 0.26, normalScale: new THREE.Vector2(0.45, 0.45) }),
    kraft: paper(kraft(), { roughness: 0.92, sheen: 0 }),
    velvet: new THREE.MeshPhysicalMaterial({ color: "#8a0f1d", roughness: 0.85, sheen: 1, sheenColor: new THREE.Color("#ff7a88"), sheenRoughness: 0.45 }),
  };
  return S.gift;
}

const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01));

// hộp vuông có nắp; ruy băng chạy chữ thập qua thân và nắp, nơ hoa trên đỉnh
export function makeBox(S, { w, h, d, paper, ribbon, bowScale = 1, lid = true, loops = 7 }) {
  const g = new THREE.Group();
  const r = Math.min(w, h, d) * 0.04;
  const lidH = lid ? Math.max(7, h * 0.17) : 0;
  const lidOut = lid ? 2.6 : 0;
  g.add(mesh(box(w, h, d, r), paper, 0, h / 2, 0));
  if (lid) g.add(mesh(box(w + lidOut * 2, lidH, d + lidOut * 2, r * 1.3), paper, 0, h - lidH / 2 + lidOut, 0));
  const top = h + lidOut;
  const bw = Math.max(5, Math.min(w, d) * 0.12);
  const band = (bx, bz, y0, y1, out) => {
    const hh = y1 - y0;
    g.add(mesh(box(bx === null ? w + out : bx, hh, bz === null ? d + out : bz, 1), ribbon, 0, y0 + hh / 2, 0));
  };
  const bodyTop = h - lidH + lidOut;
  // dải ruy băng ôm thân (ngắn hơn nắp) rồi ôm nắp (nhô ra theo nắp)
  band(bw, null, 0, bodyTop, 1.4);
  band(null, bw, 0, bodyTop, 1.4);
  band(bw, null, bodyTop - 0.5, top + 0.9, lidOut * 2 + 1.4);
  band(null, bw, bodyTop - 0.5, top + 0.9, lidOut * 2 + 1.4);
  const bow = makeFloristBow(S, ribbon, Math.min(w, d) * 0.19 * bowScale, loops);
  bow.position.y = top + 0.5;
  g.add(bow);
  g.userData.height = top;
  return shadowAll(S, g);
}

// hộp tròn (hộp mũ) bọc nhung, viền nắp vàng
export function makeHatbox(S, { r, h, paper, ribbon }) {
  const g = new THREE.Group();
  const lidH = h * 0.2;
  g.add(mesh(new THREE.CylinderGeometry(r, r, h, 48), paper, 0, h / 2, 0));
  g.add(mesh(new THREE.CylinderGeometry(r + 2.6, r + 2.6, lidH, 48), paper, 0, h - lidH / 2 + 2.6, 0));
  g.add(mesh(new THREE.TorusGeometry(r + 2.7, 1.2, 8, 64), S.gold, 0, h + 2.6 - lidH, 0).rotateX(Math.PI / 2));
  g.add(mesh(new THREE.CylinderGeometry(r + 0.9, r + 0.9, h * 0.13, 48, 1, true), ribbon, 0, h * 0.42, 0));
  const bow = makeFloristBow(S, ribbon, r * 0.28, 6);
  bow.position.y = h + 2.8;
  g.add(bow);
  return shadowAll(S, g);
}

function makeCandyCane(S, len = 116) {
  const pts = [];
  for (let y = 0; y <= len; y += len / 5) pts.push(new THREE.Vector3(0, y, 0));
  for (let a = 0.25; a <= Math.PI + 0.01; a += 0.25) pts.push(new THREE.Vector3(-24 + 24 * Math.cos(a), len + 24 * Math.sin(a), 0));
  pts.push(new THREE.Vector3(-48, len - 14, 0));
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 8, 20, false), S.candy));
  const cap = new THREE.MeshPhysicalMaterial({ color: "#fbf7f2", roughness: 0.2, clearcoat: 1 });
  g.add(ball(S, cap, 8, 0, 0, 0), ball(S, cap, 8, -48, len - 14, 0));
  return shadowAll(S, g);
}

/* chồng quà bên phải: userData.items là các hộp nhún nhảy lần lượt */
export function makeGifts(S) {
  const M = giftMaterials(S);
  const g = new THREE.Group();
  const a = makeBox(S, { w: 124, h: 102, d: 112, paper: M.plaid, ribbon: S.satinRed, bowScale: 1.05 });
  a.position.set(-70, 0, -6);
  a.rotation.y = 0.42;
  const hat = makeHatbox(S, { r: 34, h: 40, paper: M.velvet, ribbon: S.satinGold });
  hat.position.set(-6, a.userData.height + 1, 4);
  hat.rotation.y = -0.3;
  a.add(hat);
  const b = makeBox(S, { w: 94, h: 74, d: 90, paper: M.redFoil, ribbon: S.satinGold });
  b.position.set(64, 0, 34);
  b.rotation.y = -0.36;
  const c = makeBox(S, { w: 58, h: 48, d: 58, paper: M.goldFoil, ribbon: S.satinRed, loops: 6 });
  c.position.set(-8, 0, 108);
  c.rotation.y = 0.26;
  const e = makeBox(S, { w: 52, h: 96, d: 52, paper: M.cream, ribbon: S.satinGreen, loops: 6 });
  e.position.set(132, 0, -40);
  e.rotation.y = 0.2;
  const cane = makeCandyCane(S);
  cane.position.set(170, 0, 30);
  cane.rotation.set(0, -0.35, -0.12);
  g.add(e, a, b, c, cane);
  g.userData.items = [a, b, c, e];
  g.rotation.x = 0.22;
  return g;
}

/* vài hộp quà nhỏ dưới gốc cây thông chính */
export function makeTreeGifts(S) {
  const M = giftMaterials(S);
  const g = new THREE.Group();
  const a = makeBox(S, { w: 84, h: 62, d: 76, paper: M.redFoil, ribbon: S.satinGold });
  a.position.set(0, 0, 0);
  a.rotation.y = -0.3;
  const b = makeBox(S, { w: 60, h: 70, d: 56, paper: M.kraft, ribbon: S.satinRed, loops: 6 });
  b.position.set(-76, 0, -20);
  b.rotation.y = 0.35;
  const c = makeBox(S, { w: 46, h: 36, d: 46, paper: M.cream, ribbon: S.satinGreen, loops: 6 });
  c.position.set(70, 0, 40);
  c.rotation.y = 0.5;
  g.add(b, a, c);
  g.rotation.x = 0.22;
  return g;
}
