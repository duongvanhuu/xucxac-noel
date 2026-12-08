// Nền tuyết 3D: một dải tuyết dày nghiêng về phía người xem (mép xa là đường đồi, mép gần là đáy màn hình),
// có gợn tuyết trôi, ụ tuyết vun quanh gốc cây / hộp quà, bóng xanh lam ở chỗ khuất và hạt tuyết lấp lánh.
// Phía sau là một dải đồi xa màu hồng nhạt (phản chiếu nền đỏ).
import * as THREE from "three";
import { clamp } from "./common.js";
import { snowNormal } from "./textures.js";

// độ sâu (trục z) của mặt tuyết phía trước: mép xa ↔ mép gần
export const Z_FAR = -460;
export const Z_NEAR = 1000;

/* Đường đồi (viewBox 1440×120, giống bản SVG): trả về độ cao 0..1 tính từ đáy tại fx ∈ [0, 1] */
function sampler(segments) {
  const samples = segments.flatMap(([x0, y0, x1, y1, x2, y2, x3, y3]) =>
    Array.from({ length: 41 }, (_, i) => {
      const t = i / 40;
      const u = 1 - t;
      return [
        u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
        u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
      ];
    })
  );
  return (fx) => {
    const x = clamp(fx, 0, 1) * 1440;
    for (let i = 1; i < samples.length; i++) {
      const [xa, ya] = samples[i - 1];
      const [xb, yb] = samples[i];
      if (x <= xb && xb > xa) return (120 - (ya + ((x - xa) / (xb - xa)) * (yb - ya))) / 120;
    }
    return 0.5;
  };
}
// HILL_FRONT_PATH trong lib/pine.js
const frontHill = sampler([
  [0, 84, 220, 40, 420, 96, 660, 66],
  [660, 66, 900, 36, 1020, 34, 1220, 72],
  [1220, 72, 1420, 110, 1390, 78, 1440, 60],
]);
// đồi sau: "M0 58 C 160 16 320 70 520 44 S 880 6 1080 44 S 1340 60 1440 28"
const backHill = sampler([
  [0, 58, 160, 16, 320, 70, 520, 44],
  [520, 44, 720, 18, 880, 6, 1080, 44],
  [1080, 44, 1280, 82, 1340, 60, 1440, 28],
]);

/* Hình dạng mặt tuyết theo kích thước màn hình (toạ độ thế giới: y = -y_px) */
export function groundModel(W, H, groundH) {
  const bottom = -H - 4;
  const ridge = (x) => -(H - groundH * frontHill(x / W));
  // gợn tuyết: các ụ tuyết lớn nhỏ chạy ngang, bằng 0 ở mép xa để giữ đúng đường đồi
  const amp = groundH * 0.13;
  const drift = (x, u) =>
    amp *
    Math.sin(Math.PI * Math.min(1, u * 1.5)) *
    (0.6 * Math.sin(x * 0.0091 + u * 4.2 + 0.7) + 0.35 * Math.sin(x * 0.023 - u * 3.1 + 2.1) + 0.2 * Math.sin(x * 0.051 + u * 7.0));
  // ụ tuyết gồ ghề cỡ vừa (gió thổi dồn), xen kẽ chỗ lõm
  const lumpAmp = groundH * 0.05;
  const lumps = (x, z, u) =>
    lumpAmp *
    Math.sin(Math.PI * Math.min(1, u * 2.2)) *
    (Math.sin(x * 0.019 + z * 0.006 + 0.4) * Math.sin(z * 0.0085 - x * 0.007 + 2.2) +
      0.5 * Math.sin(x * 0.041 - z * 0.011 + 1.1) * Math.sin(z * 0.017 + 0.6));
  const uAt = (z) => clamp((z - Z_FAR) / (Z_NEAR - Z_FAR), 0, 1);
  // mép đồi bo tròn: gần mép xa mặt tuyết gần như nằm ngang, càng gần người xem càng dốc
  const surfaceY = (x, z) => {
    const u = uAt(z);
    const r = ridge(x);
    return r + (bottom - r) * Math.pow(u, 1.45) + drift(x, u) + lumps(x, z, u);
  };
  return { W, H, groundH, bottom, ridge, surfaceY, uAt };
}

/* Vật liệu tuyết: bản đồ pháp tuyến hạt tuyết + lấp lánh (hạt sáng chớp tắt theo thời gian) */
export function snowMaterial(S, { color = "#ffffff", sparkle = 1, ripple = 0 } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    vertexColors: true,
    roughness: 0.86,
    normalMap: (S.snowNormal ||= snowNormal()),
    normalScale: new THREE.Vector2(1.1, 1.1),
    envMapIntensity: 0.55,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = S.time;
    shader.uniforms.uPx = S.pixelRatio;
    shader.uniforms.uSparkle = { value: sparkle };
    shader.uniforms.uRipple = { value: ripple };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSnowPos;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSnowPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float uTime;
uniform float uPx;
uniform float uSparkle;
uniform float uRipple;
varying vec3 vSnowPos;
float snowRip = 0.0;
vec3 snowGrad = vec3(0.0);
float snowFade = 0.0;
float snowHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// wind ripples (sastrugi): wavy crests running across the view, p = (x, z) in world units
float snowRipple(vec2 p) {
  float w = sin(p.x * 0.0047 + p.y * 0.003) * 1.7 + sin(p.x * 0.013 - 0.6) * 0.8;
  float r1 = sin(p.y * 0.052 + p.x * 0.006 + w);
  float r2 = sin(p.y * 0.11 - p.x * 0.017 + w * 1.6 + 1.3);
  float r3 = sin(p.y * 0.031 + p.x * 0.011 - w * 0.7 + 4.1);
  return r1 * 0.55 + r1 * abs(r1) * 0.2 + r2 * 0.25 + r3 * 0.45;
}`
      )
      // gợn gió: tính độ cao + độ dốc, chỗ trũng ngả xanh lam (trước khi chiếu sáng)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
if (uRipple > 0.0) {
  vec2 q = vSnowPos.xz;
  float e = 4.0;
  snowRip = snowRipple(q);
  snowFade = uRipple * smoothstep(-440.0, -260.0, vSnowPos.z);
  // ripples come in patches, smooth snow in between
  float patchy = smoothstep(-0.35, 0.75, sin(q.x * 0.0061 + q.y * 0.0023 + 0.8) * sin(q.y * 0.0042 - q.x * 0.0029 + 2.0) + 0.25 * sin(q.x * 0.017 + 1.0));
  snowFade *= 0.3 + 0.7 * patchy;
  float A = 3.2 * snowFade;
  snowGrad = vec3(-(snowRipple(q + vec2(e, 0.0)) - snowRip) / e * A, 0.0, -(snowRipple(q + vec2(0.0, e)) - snowRip) / e * A);
  float trough = 1.0 - smoothstep(-1.1, 0.3, snowRip);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.82, 0.89, 1.0), trough * snowFade);
}`
      )
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif (uRipple > 0.0) normal = normalize(normal + snowGrad);")
      // hạt lấp lánh: ô lưới 4px theo toạ độ màn hình, vài ô sáng lên thành ngôi sao 4 cánh nhỏ, chớp tắt theo thời gian
      .replace(
        "#include <opaque_fragment>",
        `{
  vec2 cell = gl_FragCoord.xy / (7.0 * uPx);
  float h = snowHash(floor(cell));
  float tw = 0.5 + 0.5 * sin(uTime * (1.3 + h * 4.0) + h * 80.0);
  vec2 f = fract(cell) - 0.5;
  float core = 1.0 - smoothstep(0.0, 0.17, length(f));
  float rays = (1.0 - smoothstep(0.0, 0.05, abs(f.x))) * (1.0 - smoothstep(0.0, 0.5, abs(f.y)))
             + (1.0 - smoothstep(0.0, 0.05, abs(f.y))) * (1.0 - smoothstep(0.0, 0.5, abs(f.x)));
  float spark = step(1.0 - 0.05 * uSparkle, h) * max(core, rays * 0.75) * tw * tw * tw;
  float lum = dot(outgoingLight, vec3(0.3333));
  vec3 tint = mix(vec3(1.0, 0.93, 0.8), vec3(0.8, 0.9, 1.0), fract(h * 37.0));
  outgoingLight += tint * spark * 3.0 * smoothstep(0.3, 0.8, lum);
  // fine glitter: tiny dots on a 3px grid
  vec2 c2 = gl_FragCoord.xy / (3.0 * uPx);
  float h2 = snowHash(floor(c2) + 17.0);
  float tw2 = 0.5 + 0.5 * sin(uTime * (2.0 + h2 * 5.0) + h2 * 50.0);
  float g2 = step(1.0 - 0.035 * uSparkle, h2) * (1.0 - smoothstep(0.0, 0.4, length(fract(c2) - 0.5))) * tw2 * tw2;
  outgoingLight += vec3(0.92, 0.96, 1.0) * g2 * 1.1 * smoothstep(0.3, 0.8, lum);
  // cool scattered light in shaded snow, bright crest along the far ridge
  outgoingLight += vec3(0.012, 0.028, 0.07) * (1.0 - smoothstep(0.15, 0.55, lum));
  outgoingLight += vec3(1.0, 0.96, 0.92) * 0.1 * uRipple * (1.0 - smoothstep(-460.0, -340.0, vSnowPos.z));
}
#include <opaque_fragment>`
      );
  };
  mat.customProgramCacheKey = () => `snow-${sparkle}-${ripple}`;
  return mat;
}

/*
 * Lưới mặt tuyết: cột theo x, hàng theo độ sâu u (0 = mép xa, 1 = mép gần).
 * spots: [{ x, z, rx, rz, h, ao }] — ụ tuyết vun quanh chân vật thể và vùng khuất tối xanh.
 */
function buildSurface({ W, x0 = -40, x1 = W + 40, step = 9, rows, yAt, zAt, spots = [], tint, shade, uvScale, curve = 0 }) {
  const cols = Math.ceil((x1 - x0) / step) + 1;
  const pos = new Float32Array(cols * (rows + 1) * 3);
  const col = new Float32Array(cols * (rows + 1) * 3);
  const aos = new Float32Array(cols * (rows + 1));
  const uv = new Float32Array(cols * (rows + 1) * 2);
  const index = [];
  for (let j = 0; j <= rows; j++) {
    const u = j / rows;
    for (let i = 0; i < cols; i++) {
      const x = x0 + ((x1 - x0) * i) / (cols - 1);
      const z = zAt(u);
      let y = yAt(x, u);
      let ao = 0;
      for (const s of spots) {
        const dx = (x - s.x) / s.rx;
        const dz = (z - s.z) / s.rz;
        const e = Math.exp(-(dx * dx + dz * dz));
        y += s.h * e;
        ao += (s.ao ?? 0.5) * Math.exp(-(dx * dx + dz * dz) * 0.45) * (dz < 0 ? 1 : 0.55);
      }
      aos[j * cols + i] = ao;
      const k = (j * cols + i) * 3;
      pos[k] = x;
      pos[k + 1] = y;
      pos[k + 2] = z;
      uv[(j * cols + i) * 2] = x / uvScale[0];
      uv[(j * cols + i) * 2 + 1] = z / uvScale[1];
      if (i < cols - 1 && j < rows) {
        const a = j * cols + i;
        const b = a + cols;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  // chỗ lõm (thấp hơn xung quanh) tối và xanh hơn, đỉnh ụ sáng hơn một chút
  const Y = (i, j) => pos[(clamp(j, 0, rows) * cols + clamp(i, 0, cols - 1)) * 3 + 1];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < cols; i++) {
      const v = j * cols + i;
      let ao = aos[v];
      let lift = 0;
      if (curve) {
        const c = (Y(i - 2, j) + Y(i + 2, j) + Y(i, j - 2) + Y(i, j + 2)) / 4 - Y(i, j);
        ao += curve * clamp(c / 3, 0, 1);
        lift = 0.05 * clamp(-c / 3, 0, 1);
      }
      ao = Math.min(0.85, ao);
      for (let c = 0; c < 3; c++) col[v * 3 + c] = tint[c] + (shade[c] - tint[c]) * ao + lift;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

export function makeSnowGround(S, model, spots) {
  const { W, H, groundH } = model;
  const g = new THREE.Group();
  S.snowFront ||= snowMaterial(S, { sparkle: 1, ripple: 1 });
  S.snowBack ||= snowMaterial(S, { sparkle: 0.35 });

  const front = new THREE.Mesh(
    buildSurface({
      W,
      rows: 56,
      step: 7,
      curve: 0.35,
      zAt: (u) => Z_FAR + (Z_NEAR - Z_FAR) * u,
      yAt: (x, u) => model.surfaceY(x, Z_FAR + (Z_NEAR - Z_FAR) * u),
      spots,
      tint: [0.6, 0.645, 0.75],
      shade: [0.3, 0.37, 0.56],
      uvScale: [210, 560],
    }),
    S.snowFront
  );
  // đồi xa: từ đường đồi sau đổ xuống, khuất sau mặt tuyết phía trước
  const backZ0 = -1100;
  const backZ1 = -620;
  const back = new THREE.Mesh(
    buildSurface({
      W,
      rows: 10,
      zAt: (u) => backZ0 + (backZ1 - backZ0) * u,
      yAt: (x, u) => {
        const r = -(H - groundH * backHill(x / W));
        return r + (-H - r) * u + groundH * 0.04 * Math.sin(Math.PI * u) * Math.sin(x * 0.009 + 1.2);
      },
      tint: [0.66, 0.6, 0.62],
      shade: [0.5, 0.42, 0.46],
      uvScale: [260, 700],
    }),
    S.snowBack
  );
  front.receiveShadow = back.receiveShadow = !!S.shadows;
  g.add(back, front);
  return g;
}
