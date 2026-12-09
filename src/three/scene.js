// Cảnh trang trí 3D (Three.js): nền tuyết, cây thông, hộp quà, người tuyết, vòng nguyệt quế, dây thông
// và xe tuần lộc bay ngang trời. Camera trực giao, 1 đơn vị = 1 pixel màn hình, trục y hướng lên
// (toạ độ màn hình y_px ↔ y = -y_px) nên vật thể đặt đúng theo bố cục trang.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { reduceMotion } from "../lib/hooks.js";
import { spinState } from "../lib/motion.js";
import { clamp, createShared, easeOutBack, easeOutCubic } from "./common.js";
import { makeGarland, makeSnowman, makeWreath } from "./decor.js";
import { makeDrops } from "./drops.js";
import { makeGifts, makeTreeGifts } from "./gifts.js";
import { FLY, makeSleigh } from "./sleigh.js";
import { groundModel, makeSnowGround } from "./snowground.js";
import { snowNormal } from "./textures.js";
import { makeTree } from "./tree.js";

// giải phóng phần riêng của một nhóm được dựng lại (dây thông, nền tuyết); hình học dùng chung thì giữ
function disposeGroup(group) {
  group.traverse((o) => {
    if (o.userData.ownGeometry) o.geometry.dispose();
    if (o.isSprite) o.material.dispose();
  });
}

/*
 * quality: "high" = đầy đủ (bóng đổ, khử răng cưa, độ nét gấp đôi màn Retina, vẽ đủ khung hình lúc có chuyển động);
 *          "low"  = cho laptop yếu: không bóng đổ, không khử răng cưa, độ nét 1x, luôn ~30 hình/giây.
 * intro:   false = bỏ màn mở đầu (cây mọc lên, dây thông thả xuống) — dùng khi dựng lại cảnh lúc đổi chất lượng.
 * onReady: gọi một lần khi khung hình đầu tiên đã vẽ xong.
 */
export function createScene(canvas, { hideMainTree = false, quality = "high", intro = true, onReady } = {}) {
  const low = quality === "low";
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !low, powerPreference: "high-performance" });
  const dpr = low ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.NeutralToneMapping; // giữ màu đỏ/xanh đậm, không bị bạc màu
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.7;

  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 0.1, 8000);
  camera.position.z = 4000;

  // ánh sáng chính phía trước (không đổ bóng) + ánh trăng từ trên-trái đổ bóng sang phải lên mặt tuyết
  const key = new THREE.DirectionalLight("#fff1dc", 2.0);
  key.position.set(-0.6, 0.85, 0.9);
  const moon = new THREE.DirectionalLight("#e6edff", 1.25);
  moon.castShadow = !low;
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 1.5;
  moon.shadow.radius = 3;
  const MOON_DIR = new THREE.Vector3(-0.75, 1, -0.15).normalize(); // trăng ở phía trên bên trái
  scene.add(key, moon, moon.target, new THREE.HemisphereLight("#ffffff", "#6b7f9c", 0.5));

  const S = createShared({ shadows: !low });
  S.time = { value: 0 };
  S.pixelRatio = { value: dpr };
  S.snowNormal = snowNormal();
  S.snow.normalMap = S.snowNormal;
  S.snow.normalScale.set(0.45, 0.45);

  const trees = {
    // cây linh sam lớn phủ tuyết, có dây đèn và sao, đứng sau cây trang trí bên trái
    giant: makeTree(S, { seed: 41, lights: true, star: true, snow: 0.42, clump: 0.6 }),
    main: makeTree(S, { seed: 3, decorated: true, snow: 0.12 }),
    l2: makeTree(S, { seed: 11, snow: 0.55 }),
    r1: makeTree(S, { seed: 5, snow: 0.45 }),
    r2: makeTree(S, { seed: 29, snow: 0.55 }),
  };
  const snowman = makeSnowman(S);
  // người tuyết to đội mũ len đứng cạnh, hơi quay về phía con nhỏ
  const bigSnowman = makeSnowman(S, { variant: "beanie", seed: 8 });
  bigSnowman.rotation.y = 0.32;
  const gifts = makeGifts(S);
  const treeGifts = makeTreeGifts(S);
  const wreath = makeWreath(S);
  wreath.visible = false;
  const sleigh = makeSleigh(S);
  const drops = makeDrops(S); // quà rơi từ xe tuần lộc
  sleigh.userData.onDrop = drops.spawn;
  scene.add(trees.l2, trees.r2, trees.giant, trees.r1, trees.main, bigSnowman, snowman, gifts, treeGifts, wreath, sleigh, sleigh.userData.trail, drops.group);
  let garland = null;
  let garlandWidth = 0;
  let ground = null;
  let W = 0;
  let H = 0;

  function layout() {
    W = window.innerWidth;
    H = window.innerHeight;
    renderer.setSize(W, H, false);
    camera.right = W;
    camera.bottom = -H;
    camera.updateProjectionMatrix();

    const mobile = W <= 860;
    const groundH = mobile ? 54 : clamp(H * 0.115, 62, 128);
    const model = groundModel(W, H, groundH);
    const spots = [];
    // đặt vật thể đứng trên mặt tuyết tại (x, z), vùi xuống "bury" pixel, và vun ụ tuyết quanh chân
    const place = (obj, scale, x, z, bury, mound) => {
      obj.userData.base = scale;
      obj.scale.setScalar(scale);
      obj.position.set(x, model.surfaceY(x, z) - bury, z);
      if (obj.visible && mound) spots.push({ x, z, ...mound });
    };
    const edge = clamp(W * 0.02, 4, 48);

    trees.giant.visible = !mobile;
    const hGiant = clamp(Math.min(H * 0.72, W * 0.44), 300, 820);
    place(trees.giant, hGiant, Math.max(edge, hGiant * 0.2), -200, hGiant * 0.02, { rx: hGiant * 0.12, rz: 160, h: hGiant * 0.018, ao: 0.45 });

    trees.main.visible = !hideMainTree;
    const hMain = mobile ? 136 : clamp(Math.min(H * 0.5, W * 0.36), 190, 580);
    const mainX = edge + hMain * 0.3;
    place(trees.main, hMain, mainX, 0, hMain * 0.02, { rx: hMain * 0.13, rz: 170, h: hMain * 0.02, ao: 0.5 });
    const hR1 = mobile ? 106 : clamp(Math.min(H * 0.4, W * 0.29), 160, 460);
    place(trees.r1, hR1, W - (mobile ? 58 : edge) - hR1 * 0.3, 0, hR1 * 0.02, { rx: hR1 * 0.13, rz: 170, h: hR1 * 0.02, ao: 0.5 });

    const wide = W > 1100;
    trees.l2.visible = trees.r2.visible = wide;
    const hL2 = clamp(Math.min(H * 0.27, W * 0.2), 120, 310);
    place(trees.l2, hL2, clamp(W * 0.17, 90, 380) + hL2 * 0.3, -300, hL2 * 0.02, { rx: hL2 * 0.13, rz: 140, h: hL2 * 0.025, ao: 0.4 });
    const hR2 = clamp(Math.min(H * 0.25, W * 0.18), 110, 290);
    place(trees.r2, hR2, W - clamp(W * 0.15, 90, 340) - hR2 * 0.3, -300, hR2 * 0.02, { rx: hR2 * 0.13, rz: 140, h: hR2 * 0.025, ao: 0.4 });

    snowman.visible = bigSnowman.visible = !mobile;
    const hSnow = clamp(Math.min(H * 0.13, W * 0.1), 72, 150);
    const snowX = clamp(W * 0.21, 110, 420) + hL2 * 0.62;
    const hBig = hSnow * 1.75;
    place(bigSnowman, hBig, snowX - hBig * 0.44, 200, hBig * 0.05, { rx: hBig * 0.3, rz: 130, h: hBig * 0.045, ao: 0.45 });
    place(snowman, hSnow, snowX + hSnow * 0.08, 300, hSnow * 0.06, { rx: hSnow * 0.32, rz: 120, h: hSnow * 0.05, ao: 0.4 });

    const giftScale = mobile ? 0.4 : clamp(Math.min(W / 1500, H / 950), 0.5, 1.25);
    place(gifts, giftScale, W - (mobile ? 12 : clamp(W * 0.05, 8, 120)) - 160 * giftScale, 320, 5 * giftScale, {
      rx: 150 * giftScale,
      rz: 220,
      h: 6 * giftScale,
      ao: 0.4,
    });
    treeGifts.visible = !mobile;
    place(treeGifts, giftScale * 0.85, mainX + hMain * 0.14, 190, 4 * giftScale, { rx: 110 * giftScale, rz: 180, h: 5 * giftScale, ao: 0.35 });

    if (ground) {
      scene.remove(ground);
      ground.traverse((o) => o.geometry?.dispose());
    }
    ground = makeSnowGround(S, model, spots);
    scene.add(ground);
    drops.setGround(model);

    if (W !== garlandWidth) {
      if (garland) {
        scene.remove(garland);
        disposeGroup(garland);
      }
      garland = makeGarland(S, W);
      garland.traverse((o) => (o.castShadow = false));
      garlandWidth = W;
      scene.add(garland);
    }

    // bóng đổ: khung chiếu của ánh trăng phủ toàn màn hình
    const ext = Math.max(W, H) * 0.75;
    moon.target.position.set(W / 2, -H / 2, 0);
    moon.position.copy(moon.target.position).addScaledVector(MOON_DIR, 4000);
    const cam = moon.shadow.camera;
    cam.left = -ext;
    cam.right = ext;
    cam.top = ext;
    cam.bottom = -ext;
    cam.near = 10;
    cam.far = 9000;
    cam.updateProjectionMatrix();
    const size = W > 1100 ? 2048 : 1024;
    if (moon.shadow.mapSize.x !== size) {
      moon.shadow.mapSize.set(size, size);
      moon.shadow.map?.dispose();
      moon.shadow.map = null;
    }
  }
  wreath.traverse((o) => (o.castShadow = false));

  let plate = null;
  let plateRect = null;
  let measureUntil = 0; // đo lại vị trí vòng quay tới thời điểm này
  let nextMeasure = 0;
  const remeasure = () => (measureUntil = performance.now() + 400);
  let raf = 0;
  let disposed = false;
  let last = 0;
  let start = 0;
  const twinkleGroups = () => [trees.giant, trees.main, wreath, garland];
  const stars = [trees.giant, trees.main];
  let prevT = 0;
  let dropsBusy = false;
  // màn mở đầu: cây "mọc" lên từ tuyết, rồi người tuyết và hộp quà bật ra
  const popIns = [
    [trees.giant, 0.05], [trees.l2, 0.15], [trees.r2, 0.25], [trees.main, 0.35], [trees.r1, 0.45], [bigSnowman, 0.75], [snowman, 0.85], [treeGifts, 0.95], [gifts, 1],
  ];
  const INTRO_END = 3.2;
  const skipIntro = intro ? 0 : 60; // giây: coi như màn mở đầu (kể cả đèn bật lần lượt) đã chạy xong từ trước
  const sleighActive = (el) => {
    const cyc = el - FLY.start;
    return cyc >= 0 && (cyc % FLY.period) < FLY.duration + 2;
  };

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!start) start = now;
    const el = reduceMotion ? 99 : (now - start) / 1000 + skipIntro; // giây kể từ lúc cảnh hiện ra
    const speed = spinState.speed;
    // lúc mở đầu, lúc đang quay và lúc xe tuần lộc bay thì vẽ đủ khung hình; còn lại ~30 hình/giây
    const busy = !low && (el < INTRO_END || speed > 0.01 || dropsBusy || (!reduceMotion && sleighActive(el)));
    if (!busy && now - last < 30) return;
    last = now;
    const t = reduceMotion ? 0 : now / 1000;
    const dt = Math.min(0.05, Math.max(0, t - prevT));
    prevT = t;
    S.time.value = t;

    for (const [obj, delay] of popIns) {
      const k = el >= delay + 0.9 ? 1 : Math.max(0.001, easeOutBack(clamp((el - delay) / 0.9, 0, 1)));
      obj.scale.setScalar(obj.userData.base * k);
    }

    // vòng nguyệt quế bám theo vị trí vòng quay trong trang. Đọc vị trí (getBoundingClientRect) bắt trình duyệt
    // tính lại bố cục, nên chỉ đọc lúc mở đầu, khi bố cục có thể đổi (resize, cuộn, font tải xong) và mỗi giây một lần.
    if (!plate || !plate.isConnected) {
      plate = document.querySelector(".plate");
      plateRect = null;
    }
    if (plate && (!plateRect || el < 2.6 || now < measureUntil || now > nextMeasure)) {
      plateRect = plate.getBoundingClientRect();
      nextMeasure = now + 1000;
    }
    if (plate) {
      const r = plateRect;
      wreath.visible = true;
      wreath.position.set(r.left + r.width / 2, -(r.top + r.height / 2), 0);
      wreath.scale.setScalar(r.width);
    } else {
      wreath.visible = false;
    }
    if (garland) {
      // dây thông thả xuống từ mép trên khi mới mở trang
      garland.position.y = window.scrollY + (1 - easeOutCubic(clamp(el / 1.2, 0, 1))) * 170;
      for (const sw of garland.userData.swing) {
        sw.pivot.rotation.z = Math.sin(t * 1.7 + sw.phase) * (0.09 + 0.22 * speed);
      }
    }

    // đèn: bật lần lượt lúc mở đầu, nhấp nháy; khi vòng đang quay thì sáng hơn và chạy đuổi nhau
    const chaseStep = Math.floor(t * 14);
    for (const group of twinkleGroups()) {
      if (!group) continue;
      group.userData.twinkles.forEach((tw, i) => {
        const on = clamp((el - tw.on) / 0.25, 0, 1);
        const idle = 0.62 + 0.38 * Math.sin(t * tw.speed * (1 + 2.5 * speed) + tw.phase);
        const chase = (i + chaseStep) % 3 === 0 ? 1 : 0.3;
        tw.mat.opacity = on * (idle * (1 - speed) + chase * speed);
        tw.sprite.scale.setScalar(tw.size * (1 + 0.45 * speed * (chase > 0.5 ? 1 : 0)));
      });
    }
    stars.forEach((tree, i) => {
      tree.userData.halo.scale.setScalar(0.32 * (1 + 0.12 * Math.sin(t * 2.2 + i * 1.3)) * (1 + 0.5 * speed));
      tree.userData.star.rotation.y = Math.sin(t * 0.8 + i * 2) * 0.5 + t * speed * 4;
    });

    // người tuyết thỉnh thoảng vẫy tay
    // hai người tuyết thay phiên nhau vẫy tay, khẽ đung đưa lệch nhịp
    [snowman, bigSnowman].forEach((man, i) => {
      const wave = (t + i * 3.5) % 7;
      const amp = wave < 1.8 ? Math.sin((wave / 1.8) * Math.PI) : 0;
      man.userData.wave(amp, wave);
      man.rotation.z = Math.sin(t * 1.3 + i * 2) * 0.015;
    });

    // hộp quà nhún nhảy lần lượt
    gifts.userData.items.forEach((item, i) => {
      const ph = (t + i * 2.25) % 9;
      const hop = ph < 0.6 ? Math.sin((ph / 0.6) * Math.PI) : 0;
      item.position.y = hop * 16;
      item.rotation.z = hop * Math.sin(ph * 28) * 0.05;
    });

    Object.values(trees).forEach((tree, i) => {
      tree.rotation.z = Math.sin(t * 0.55 + i * 1.9) * 0.006;
    });

    if (reduceMotion) {
      sleigh.visible = false;
    } else {
      sleigh.userData.update(el, t, W, H);
      dropsBusy = drops.update(dt);
    }
    renderer.render(scene, camera);
    if (onReady) {
      const done = onReady;
      onReady = null;
      done();
    }
  }

  let resizeTimer;
  const onResize = () => {
    remeasure();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      layout();
      remeasure();
    }, 120);
  };
  const onScroll = () => {
    remeasure();
    last = 0; // vẽ lại ngay khung hình kế tiếp để vòng nguyệt quế bám sát vòng quay khi cuộn
  };
  document.fonts?.ready.then(remeasure); // font tải xong có thể đẩy vòng quay xuống
  layout();
  // "Làm nóng" GPU trong màn mở đầu: biên dịch sẵn shader của mọi vật thể, kể cả vật đang ẩn (quà rơi, bụi tuyết,
  // xe tuần lộc…), rồi vẽ thử cả cảnh một lần vào đúng 1 điểm ảnh. Nếu để tới lần đầu chúng hiện ra mới làm,
  // trình duyệt phải hỏi GPU hàng trăm lần liền → trang khựng cả giây trên laptop yếu.
  const showAll = () => {
    const hidden = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    return () => hidden.forEach((o) => (o.visible = false));
  };
  let restore = showAll();
  const warm = renderer.compileAsync(scene, camera); // biên dịch song song, không chặn trang
  restore();
  warm
    .then(() => {
      if (disposed) return;
      restore = showAll();
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, 1, 1);
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
      restore();
    })
    .catch(() => {});
  window.addEventListener("resize", onResize);
  window.addEventListener("scroll", onScroll, { passive: true });
  raf = requestAnimationFrame(frame);

  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          for (const key of ["map", "normalMap", "metalnessMap"]) o.material[key]?.dispose();
          o.material.dispose();
        }
      });
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // trả GPU ngay (khi đổi chất lượng, cảnh được dựng lại trên canvas mới)
    },
  };
}
