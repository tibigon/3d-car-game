import * as THREE from './three.module.js';
import { GLTFLoader } from './GLTFLoader.js';

export const worldSize = 4800;
export const roadX = [-1800, -1440, -1080, -720, -360, 0, 360, 720, 1080, 1440, 1800];
export const roadZ = [-900, -720, -540, -360, -180, 0, 180, 360, 540, 720, 900];
export const repairZones = [{ x: 180, z: 0 }, { x: -360, z: 180 }, { x: 720, z: -360 }];
export const gunShopZone = { x: -45, z: -45 };
export const bankZone = { x: 110, z: -45 };
export const customShopZone = { x: 45, z: -45 };

export function getTerrainHeight(x, z) {
  if (Math.abs(x - 360) < 9.5) {
    if (z >= -560 && z <= 560) return 15;
    if (z > 560 && z <= 700) return 15 * (1 - (z - 560) / 140);
    if (z < -560 && z >= -700) return 15 * (1 - (-560 - z) / 140);
  }
  if (z > -1050 && z < 1050 && Math.abs(x) < 1950) return 0;
  if (z >= 1050) return Math.max(-10, -(z - 1050) * 0.04);
  const f = Math.min(1, Math.max(0, -1050 - z, Math.abs(x) - 1950) / 360);
  return Math.max(0, (Math.sin(x * 0.004) * Math.cos(z * 0.004) * 140 + Math.sin(x * 0.01 + 1.2) * Math.sin(z * 0.01) * 55 + 95) * f);
}

export function buildEnvironment(scene) {
  const skyC = document.createElement('canvas'); skyC.width = 32; skyC.height = 256;
  const sCtx = skyC.getContext('2d');
  const grad = sCtx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#090d16'); grad.addColorStop(0.4, '#1e293b');
  grad.addColorStop(0.75, '#e07a5f'); grad.addColorStop(1, '#f4a261');
  sCtx.fillStyle = grad; sCtx.fillRect(0, 0, 32, 256);
  const skyTex = new THREE.CanvasTexture(skyC);
  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = skyTex;

  scene.add(new THREE.Mesh(new THREE.SphereGeometry(3200, 24, 12), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })));
  scene.add(new THREE.HemisphereLight(0xffd6a5, 0x1e293b, 0.9));

  const sun = new THREE.DirectionalLight(0xffb703, 1.85);
  sun.position.set(-400, 320, 380); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -450; sun.shadow.camera.right = 450; sun.shadow.camera.top = 450; sun.shadow.camera.bottom = -450;
  sun.shadow.bias = -0.0004; scene.add(sun);

  const tGeo = new THREE.PlaneGeometry(worldSize, worldSize, 180, 180);
  tGeo.rotateX(-Math.PI / 2);
  const pos = tGeo.attributes.position, cols = [];
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vz = pos.getZ(i);
    let vy = 0;
    if (vz >= 1050) vy = Math.max(-10, -(vz - 1050) * 0.04);
    else if (!(vz > -1050 && vz < 1050 && Math.abs(vx) < 1950)) {
      const f = Math.min(1, Math.max(0, -1050 - vz, Math.abs(vx) - 1950) / 360);
      vy = Math.max(0, (Math.sin(vx * 0.004) * Math.cos(vz * 0.004) * 140 + Math.sin(vx * 0.01 + 1.2) * Math.sin(vz * 0.01) * 55 + 95) * f);
    }
    pos.setY(i, vy);
    const c = new THREE.Color(vz >= 1050 ? 0xd4a373 : vy > 85 ? 0x64748b : vy > 4 ? 0x365314 : 0x334155);
    cols.push(c.r, c.g, c.b);
  }
  tGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  tGeo.computeVertexNormals();
  const tMesh = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  tMesh.receiveShadow = true; scene.add(tMesh);

  const oceanGeo = new THREE.PlaneGeometry(worldSize, 1400, 48, 24);
  const ocean = new THREE.Mesh(oceanGeo, new THREE.MeshStandardMaterial({ color: 0x082f49, roughness: 0.1, metalness: 0.92, transparent: true, opacity: 0.94 }));
  ocean.rotation.x = -Math.PI / 2; ocean.position.set(0, -1.5, 1750); scene.add(ocean);

  // リアルアスファルトテクスチャ生成
  const roadC = document.createElement('canvas'); roadC.width = 128; roadC.height = 128;
  const rCtx = roadC.getContext('2d');
  rCtx.fillStyle = '#1c1e22'; rCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 600; i++) {
    rCtx.fillStyle = Math.random() > 0.5 ? '#26292e' : '#141619';
    rCtx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const asphaltTex = new THREE.CanvasTexture(roadC);
  asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping;
  asphaltTex.repeat.set(40, 1);

  const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.78 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  roadZ.forEach(z => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(3700, 18), roadMat); r.rotation.x = -Math.PI / 2; r.position.set(0, 0.04, z); r.receiveShadow = true;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(3700, 0.28), lineMat); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.05, z);
    scene.add(r, l);
  });
  roadX.forEach(x => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(18, 1950), roadMat); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.045, 0); r.receiveShadow = true;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1950), lineMat); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.055, 0);
    scene.add(r, l);
  });

  roadX.forEach(x => {
    roadZ.forEach(z => {
      for (let s = -6; s <= 6; s += 3) {
        const cw1 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), whiteMat); cw1.rotation.x = -Math.PI / 2; cw1.position.set(x + s, 0.06, z + 11);
        const cw2 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), whiteMat); cw2.rotation.x = -Math.PI / 2; cw2.position.set(x + 11, 0.06, z + s);
        scene.add(cw1, cw2);
      }
    });
  });

  // 立体高架ハイウェイ（X=360, 全長1120m）
  const hwDeck = new THREE.Mesh(new THREE.BoxGeometry(19, 1.2, 1120), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }));
  hwDeck.position.set(360, 14.4, 0); hwDeck.castShadow = true; hwDeck.receiveShadow = true;
  const hwGuardL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 1120), new THREE.MeshStandardMaterial({ color: 0x94a3b8 })); hwGuardL.position.set(351, 15.5, 0);
  const hwGuardR = hwGuardL.clone(); hwGuardR.position.set(369, 15.5, 0);
  scene.add(hwDeck, hwGuardL, hwGuardR);

  for (let pz = -540; pz <= 540; pz += 60) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 15, 12), new THREE.MeshStandardMaterial({ color: 0x64748b }));
    pillar.position.set(360, 7.5, pz); pillar.castShadow = true; scene.add(pillar);
  }
  const slopeGeo = new THREE.BoxGeometry(19, 1.0, 141);
  const slopeF = new THREE.Mesh(slopeGeo, roadMat); slopeF.position.set(360, 7.2, 630); slopeF.rotation.x = Math.atan2(15, 140);
  const slopeB = new THREE.Mesh(slopeGeo, roadMat); slopeB.position.set(360, 7.2, -630); slopeB.rotation.x = -Math.atan2(15, 140);
  scene.add(slopeF, slopeB);

  // サンタモニカ風ピア＆ネオン観覧車（X=-360, Z=1050〜1320）
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(24, 1.2, 270), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 }));
  pierDeck.position.set(-360, 1.2, 1185); pierDeck.receiveShadow = true; scene.add(pierDeck);
  const ferrisGroup = new THREE.Group(); ferrisGroup.position.set(-360, 28, 1290);
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(22, 0.75, 10, 36), new THREE.MeshBasicMaterial({ color: 0xec4899 }));
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(14, 0.45, 8, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 30, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })); legA.position.set(-4, -13, 0); legA.rotation.z = -0.25;
  const legB = legA.clone(); legB.position.set(4, -13, 0); legB.rotation.z = 0.25;
  ferrisGroup.add(wheelRing, innerRing, legA, legB); scene.add(ferrisGroup);

  // VINEWOOD巨大サイン
  const vineCanvas = document.createElement('canvas'); vineCanvas.width = 1024; vineCanvas.height = 192;
  const vCtx = vineCanvas.getContext('2d'); vCtx.fillStyle = '#ffffff'; vCtx.font = '900 135px sans-serif'; vCtx.textAlign = 'center'; vCtx.textBaseline = 'middle';
  vCtx.fillText('V I N E W O O D', 512, 96);
  const vineSign = new THREE.Mesh(new THREE.PlaneGeometry(320, 60), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(vineCanvas), transparent: true, side: THREE.DoubleSide }));
  vineSign.position.set(0, 120, -1350); scene.add(vineSign);

  const makeTex = (bg, win) => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const ctx = c.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 64, 128);
    for (let y = 4; y < 124; y += 10) for (let x = 4; x < 60; x += 10) {
      ctx.fillStyle = Math.random() > 0.3 ? win : '#0f172a'; ctx.fillRect(x, y, 7, 7);
    }
    return new THREE.CanvasTexture(c);
  };
  const tex1 = makeTex('#1e293b', '#fde047'), tex2 = makeTex('#334155', '#7dd3fc'), tex3 = makeTex('#0f172a', '#f43f5e');
  const buildings = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033 }), leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, side: THREE.DoubleSide });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 }), lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const addPalm = (x, z) => {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 10, 6), trunkMat); t.position.y = 5; g.add(t);
    for (let i = 0; i < 6; i++) {
      const lf = new THREE.Mesh(new THREE.ConeGeometry(0.65, 4.0, 4), leafMat);
      lf.scale.set(1, 1, 0.15); lf.position.set(0, 9.8, 0); lf.rotation.set(Math.PI / 2.3, (i * Math.PI) / 3, 0); lf.translateZ(1.8); g.add(lf);
    }
    g.position.set(x, 0, z); scene.add(g);
  };

  // メイズバンクタワー
  const mazeTower = new THREE.Mesh(new THREE.CylinderGeometry(30, 34, 250, 24), new THREE.MeshStandardMaterial({ map: tex2, metalness: 0.85, roughness: 0.12 }));
  mazeTower.position.set(-180, 125, 90); mazeTower.castShadow = true;
  const helipad = new THREE.Mesh(new THREE.CylinderGeometry(28, 28, 2, 24), new THREE.MeshStandardMaterial({ color: 0x1e293b })); helipad.position.set(-180, 251, 90);
  const heliRing = new THREE.Mesh(new THREE.RingGeometry(15, 18, 24), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })); heliRing.rotation.x = -Math.PI / 2; heliRing.position.set(-180, 252.2, 90);
  scene.add(mazeTower, helipad, heliRing);
  buildings.push({ x: -180, z: 90, halfW: 30, halfD: 30 });

  for (let i = 0; i < roadX.length - 1; i++) {
    for (let j = 0; j < roadZ.length - 1; j++) {
      const cx = (roadX[i] + roadX[i + 1]) / 2, cz = (roadZ[j] + roadZ[j + 1]) / 2;
      const bw = Math.abs(roadX[i + 1] - roadX[i]) - 22;
      const bd = Math.abs(roadZ[j + 1] - roadZ[j]) - 22;

      if (Math.abs(cx - 180) < 10 && Math.abs(cz - 90) < 10) {
        const park = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.3, bd), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 }));
        park.position.set(cx, 0.15, cz); park.receiveShadow = true;
        const fBase = new THREE.Mesh(new THREE.CylinderGeometry(14, 15, 1.5, 24), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 })); fBase.position.set(cx, 0.8, cz);
        const fWater = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.5, 1.6, 24), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1 })); fWater.position.set(cx, 0.85, cz);
        scene.add(park, fBase, fWater);
        continue;
      }

      const sw = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.25, bd), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
      sw.position.set(cx, 0.12, cz); sw.receiveShadow = true; scene.add(sw);
      addPalm(cx - bw * 0.45, cz - bd * 0.45); addPalm(cx + bw * 0.45, cz + bd * 0.45);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 7.5, 6), poleMat); pole.position.set(cx - bw * 0.47, 3.75, cz + bd * 0.47);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), lampBulbMat); bulb.position.set(cx - bw * 0.47, 7.6, cz + bd * 0.47);
      scene.add(pole, bulb);

      const oxList = bw > 250 ? [-90, 90] : [-38, 38];
      const ozList = bd > 250 ? [-90, 90] : [-38, 38];
      oxList.forEach((ox, idx1) => {
        ozList.forEach((oz, idx2) => {
          const bx = cx + ox, bz = cz + oz;
          if (Math.hypot(bx - gunShopZone.x, bz - gunShopZone.z) < 42 || Math.hypot(bx - bankZone.x, bz - bankZone.z) < 42 || Math.hypot(bx - customShopZone.x, bz - customShopZone.z) < 42) return;
          if (Math.hypot(bx - (-180), bz - 90) < 60) return;
          const w = 44 + Math.random() * 18, d = 44 + Math.random() * 18, h = 42 + Math.random() * 130;
          const texChoice = (i + idx1 + idx2) % 3 === 0 ? tex1 : (i + idx1 + idx2) % 3 === 1 ? tex2 : tex3;
          const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: texChoice, metalness: 0.72, roughness: 0.15 }));
          b.position.set(bx, h / 2 + 0.2, bz); b.castShadow = true; b.receiveShadow = true; scene.add(b);
          buildings.push({ x: bx, z: bz, halfW: w / 2, halfD: d / 2 });
        });
      });
    }
  }

  function makeSignTexture(text, bgColor, textColor) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d'); ctx.fillStyle = bgColor; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = textColor; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = textColor; ctx.font = 'bold 50px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64);
    return new THREE.CanvasTexture(c);
  }

  function buildLandmarkShop(zone, title, bgCol, fgCol) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(22, 10, 16), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 }));
    wall.position.set(zone.x, 5, zone.z - 13); wall.castShadow = true;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(20, 3.8, 1), new THREE.MeshBasicMaterial({ map: makeSignTexture(title, bgCol, fgCol) }));
    sign.position.set(zone.x, 12, zone.z - 5);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.8, 32), new THREE.MeshBasicMaterial({ color: fgCol, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(zone.x, 0.12, zone.z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 180, 16, 1, true), new THREE.MeshBasicMaterial({ color: fgCol, transparent: true, opacity: 0.2, side: THREE.DoubleSide }));
    beam.position.set(zone.x, 90, zone.z);
    scene.add(wall, sign, ring, beam);
    buildings.push({ x: zone.x, z: zone.z - 13, halfW: 11, halfD: 8 });
  }

  buildLandmarkShop(gunShopZone, 'GUN SHOP 武器屋', '#b91c1c', '#facc15');
  buildLandmarkShop(customShopZone, 'CUSTOM バイク改造', '#0369a1', '#38bdf8');
  buildLandmarkShop(bankZone, 'BANK 銀行強盗', '#4c1d95', '#c084fc');

  repairZones.forEach(rz => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.2, 32), new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(rz.x, 0.08, rz.z);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.18, side: THREE.DoubleSide }));
    pillar.position.set(rz.x, 3, rz.z); scene.add(ring, pillar);
  });

  return { buildings, oceanGeo };
}

const loader = new GLTFLoader();

// 滑らかな人体プロポーション＆高精細ディテール人間モデル（四角いブロックを廃止）
export function createHuman(shirtColor, pantsColor = 0x1e293b, hasGun = false) {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xebb68c, roughness: 0.45 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 });
  const teeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x14100e, roughness: 0.85 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x050811, metalness: 0.95, roughness: 0.08 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // 滑らかな筋肉ラインの胴体（カプセル＋肩幅＋胸板＋フード）
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.3, 10, 16), jacketMat);
  torso.scale.set(1.25, 1.0, 0.72); torso.position.y = 1.23; torso.castShadow = true;

  const innerShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.42, 12), teeMat);
  innerShirt.position.set(0, 1.24, -0.095);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.038, 8, 16), jacketMat);
  collar.rotation.x = Math.PI / 2.2; collar.position.set(0, 1.46, 0.02);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.17, 0.055, 16), beltMat);
  belt.scale.set(1.22, 1, 0.75); belt.position.y = 1.01;

  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.12, 8, 14), pantsMat);
  pelvis.scale.set(1.22, 1, 0.76); pelvis.position.y = 0.91;

  // 滑らかな頭部・首・鼻・耳・立体ヘア・スポーツサングラス
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.14, 12), skinMat);
  neck.position.y = 1.5;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 20, 20), skinMat);
  head.scale.set(0.92, 1.12, 0.98); head.position.y = 1.67; head.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 8), skinMat);
  nose.rotation.x = -Math.PI / 2.2; nose.position.set(0, 1.66, -0.145);

  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.154, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCrown.scale.set(0.95, 1.12, 1.02); hairCrown.position.set(0, 1.685, 0.01); hairCrown.rotation.x = -0.18;

  const glasses = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.142, 0.048, 16, 1, false, Math.PI * 0.72, Math.PI * 0.56), glassMat);
  glasses.position.set(0, 1.69, -0.01);

  bodyPivot.add(torso, innerShirt, collar, belt, pelvis, neck, head, nose, hairCrown, glasses);

  // 滑らかな関節の腕（肩関節・上腕・肘関節・前腕・手）
  const makeArm = (side) => {
    const sp = new THREE.Group(); sp.position.set(side * 0.24, 1.41, 0);
    const shJoint = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), jacketMat);
    const ua = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 8, 12), jacketMat); ua.position.y = -0.13; ua.castShadow = true;
    const ep = new THREE.Group(); ep.position.set(0, -0.26, 0);
    const elJoint = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), skinMat);
    const fa = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.18, 8, 12), skinMat); fa.position.y = -0.12; fa.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), skinMat); hand.scale.set(0.85, 1.15, 0.9); hand.position.y = -0.24;
    ep.add(elJoint, fa, hand); sp.add(shJoint, ua, ep); bodyPivot.add(sp);
    return { shoulder: sp, elbow: ep };
  };
  const armL = makeArm(-1), armR = makeArm(1);

  let pistolMesh = null, rifleMesh = null, rpgMesh = null, muzzleFlash = null;
  if (hasGun) {
    const gMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.85, roughness: 0.2 });
    pistolMesh = new THREE.Group();
    const pBox = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.2), gMat); pBox.position.set(0, -0.24, -0.1); pistolMesh.add(pBox);

    rifleMesh = new THREE.Group();
    const rBox = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.5), gMat); rBox.position.set(0, -0.24, -0.2); rifleMesh.add(rBox); rifleMesh.visible = false;

    rpgMesh = new THREE.Group();
    const sBox = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.65), gMat); sBox.position.set(0, -0.24, -0.25); rpgMesh.add(sBox); rpgMesh.visible = false;

    const bindGlbGun = (file, targetGroup, targetLength) => {
      loader.load(file, (gltf) => {
        targetGroup.clear();
        const m = gltf.scene.clone();
        const box = new THREE.Box3().setFromObject(m);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        m.scale.setScalar(targetLength / maxDim);
        m.rotation.set(Math.PI / 2, Math.PI, 0);
        m.position.set(0, -0.24 - (targetLength * 0.28), -0.05);
        targetGroup.add(m);
      }, undefined, () => {});
    };
    bindGlbGun('./Pistol.glb', pistolMesh, 0.26);
    bindGlbGun('./Assault Rifle.glb', rifleMesh, 0.68);
    bindGlbGun('./Shotgun.glb', rpgMesh, 0.72);

    muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    muzzleFlash.position.set(0, -0.75, -0.05); muzzleFlash.visible = false;
    armR.elbow.add(pistolMesh, rifleMesh, rpgMesh, muzzleFlash);
  }

  // 滑らかな脚（太もも・膝関節・ふくらはぎ・流線型スニーカー）
  const makeLeg = (side) => {
    const hp = new THREE.Group(); hp.position.set(side * 0.105, 0.82, 0);
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.26, 8, 12), pantsMat); th.position.y = -0.18; th.castShadow = true;
    const kp = new THREE.Group(); kp.position.set(0, -0.36, 0);
    const knJoint = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), pantsMat);
    const sh = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.28, 8, 12), pantsMat); sh.position.y = -0.18; sh.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.13, 6, 10), shoeMat); shoe.rotation.x = Math.PI / 2; shoe.position.set(0, -0.38, -0.04);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.025, 0.24), soleMat); sole.position.set(0, -0.42, -0.04);
    kp.add(knJoint, sh, shoe, sole); hp.add(th, kp); root.add(hp);
    return { hip: hp, knee: kp };
  };
  const legL = makeLeg(-1), legR = makeLeg(1);
  return { group: root, bodyPivot, armL, armR, legL, legR, pistolMesh, rifleMesh, rpgMesh, muzzleFlash };
}

const texLoader = new THREE.TextureLoader();
const carColorMap = texLoader.load('./colormap.png');
carColorMap.flipY = false; carColorMap.colorSpace = THREE.SRGBColorSpace;
const cachedModels = { car1: null, car2: null };

function applyKenneyTexture(modelScene) {
  modelScene.traverse((child) => {
    if (child.isMesh && child.material) {
      child.material = child.material.clone(); child.material.map = carColorMap;
      child.material.metalness = 0.35; child.material.roughness = 0.25; child.material.needsUpdate = true;
      child.castShadow = true; child.receiveShadow = true;
    }
  });
}

function setupPolyCarMaterial(modelScene) {
  modelScene.traverse((child) => {
    if (child.isMesh && child.material) {
      child.material = child.material.clone();
      child.material.metalness = 0.5; child.material.roughness = 0.2; child.material.needsUpdate = true;
      child.castShadow = true; child.receiveShadow = true;
    }
  });
}

loader.load('./car.glb', (g) => { applyKenneyTexture(g.scene); cachedModels.car1 = g.scene; });
loader.load('./car2.glb', (g) => { setupPolyCarMaterial(g.scene); cachedModels.car2 = g.scene; }, undefined, () => {});

// 車両＆バイク生成（modelKey: 'car1', 'car2'(ランボルギーニ), 'bike'(スーパースポーツバイク)）
export function createCarObject(scene, modelKey, x, z, rotY, hasDriver) {
  const root = new THREE.Group();
  root.position.set(x, 0, z); root.rotation.y = rotY;
  const mainBody = new THREE.Group();
  const wheels = [], frontWheelPivots = [];
  const isLambo = (modelKey === 'car2');
  const isBike = (modelKey === 'bike');

  if (isBike) {
    // スーパースポーツバイクの精密3D構築（前後スポークホイール・フロントフォーク・タンク・カウル・マフラー）
    const paintMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.7, roughness: 0.18 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.8, roughness: 0.3 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.7 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8 });

    const makeBikeWheel = (wz, isFront) => {
      const steerP = new THREE.Group(); steerP.position.set(0, 0.36, wz);
      const spinP = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 10, 24), tireMat); tire.rotation.y = Math.PI / 2; tire.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 20), rimMat); rim.rotation.y = Math.PI / 2;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10), frameMat); hub.rotation.z = Math.PI / 2;
      spinP.add(tire, rim, hub); steerP.add(spinP); root.add(steerP);
      if (isFront) frontWheelPivots.push(steerP);
      wheels.push({ mesh: spinP, isRotated90: false });
    };
    makeBikeWheel(-0.78, true);
    makeBikeWheel(0.78, false);

    // バイク車体（タンク・カウル・シート・フォーク・ハンドル・マフラー）
    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.35, 0.48), frameMat); engine.position.set(0, 0.48, 0);
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.32, 8, 12), paintMat); tank.rotation.x = Math.PI / 2.2; tank.position.set(0, 0.78, -0.15); tank.castShadow = true;
    const frontCowl = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 8), paintMat); frontCowl.rotation.x = -Math.PI / 2.4; frontCowl.position.set(0, 0.78, -0.55);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.04), new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 }));
    windshield.position.set(0, 0.94, -0.52); windshield.rotation.x = -0.5;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.45), new THREE.MeshStandardMaterial({ color: 0x090d16 })); seat.position.set(0, 0.72, 0.25);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.42), paintMat); tail.position.set(0, 0.8, 0.55); tail.rotation.x = 0.25;
    const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 8), rimMat); forkL.position.set(-0.1, 0.65, -0.62); forkL.rotation.x = -0.35;
    const forkR = forkL.clone(); forkR.position.x = 0.1;
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 8), frameMat); handleBar.rotation.z = Math.PI / 2; handleBar.position.set(0, 0.92, -0.45);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.65, 10), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9 }));
    exhaust.rotation.x = Math.PI / 2.3; exhaust.position.set(0.18, 0.42, 0.45);

    mainBody.add(engine, tank, frontCowl, windshield, seat, tail, forkL, forkR, handleBar, exhaust);
    root.add(mainBody);

    let driver = null;
    if (hasDriver) {
      driver = createHuman(Math.random() * 0xffffff, 0x0f172a, false);
      driver.group.position.set(0, 0.18, 0.18); driver.group.scale.setScalar(0.85);
      driver.bodyPivot.rotation.x = 0.45; // 前傾ライディング姿勢
      driver.armL.shoulder.rotation.x = Math.PI / 2.4; driver.armR.shoulder.rotation.x = Math.PI / 2.4;
      root.add(driver.group);
    }

    scene.add(root);
    return {
      root, mainBody, paintMat, steeringWheel: handleBar, wheels, frontWheelPivots, steerAngle: 0,
      driver, isNpc: hasDriver, isBike: true, hasNitro: false,
      name: 'スポーツバイク', maxSpeed: 0.068, speed: 0, hp: 100, maxHp: 100,
      isDestroyed: false, baseSpeed: 0.34 + Math.random() * 0.14
    };
  }

  // 4輪車（ランボルギーニは車内はみ出しパーツ無し＋車幅・全長からタイヤ位置を自動計算してピッタリ配置）
  let steeringWheel = null;
  if (!isLambo) {
    const cockpit = new THREE.Group();
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.22, 0.35), new THREE.MeshStandardMaterial({ color: 0x090d16 }));
    dash.position.set(0, 0.82, -0.55);
    steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 20), new THREE.MeshStandardMaterial({ color: 0x111827 }));
    steeringWheel.position.set(-0.38, 0.96, -0.38); steeringWheel.rotation.x = -0.45;
    cockpit.add(dash, steeringWheel);
    root.add(cockpit);
  }

  function buildFittedLamboWheels(bodyWidth, bodyLength) {
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.72 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
    const brakeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.6 });

    // ボディの実測幅と実測長に合わせてタイヤハウス真下にピッタリ配置
    const trackX = (bodyWidth * 0.5) - 0.14;
    const frontZ = -(bodyLength * 0.31);
    const rearZ = (bodyLength * 0.31);

    const wheelPositions = [
      { x: -trackX, y: 0.34, z: frontZ, isFront: true },
      { x:  trackX, y: 0.34, z: frontZ, isFront: true },
      { x: -trackX, y: 0.36, z: rearZ,  isFront: false },
      { x:  trackX, y: 0.36, z: rearZ,  isFront: false }
    ];

    wheelPositions.forEach(wp => {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wp.x, wp.y, wp.z);

      const spinPivot = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(wp.y, wp.y, 0.26, 20), tireMat);
      tire.rotation.z = Math.PI / 2; tire.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(wp.y * 0.64, wp.y * 0.64, 0.27, 14), rimMat);
      rim.rotation.z = Math.PI / 2;
      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.14), brakeMat);
      caliper.position.set(0, 0.08, 0.08);

      spinPivot.add(tire, rim, caliper);
      steerPivot.add(spinPivot);
      root.add(steerPivot);

      if (wp.isFront) frontWheelPivots.push(steerPivot);
      wheels.push({ mesh: spinPivot, isRotated90: false });
    });
  }

  function attachModel(src, isPolyLambo) {
    const clone = src.clone();
    if (isPolyLambo) {
      setupPolyCarMaterial(clone);
      const box = new THREE.Box3().setFromObject(clone);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const autoScale = 4.7 / maxDim;
      clone.scale.setScalar(autoScale);

      if (size.x > size.z * 1.2) clone.rotation.y = Math.PI / 2;
      else clone.rotation.y = Math.PI;

      // ランボルギーニ元のタイヤを非表示にして新タイヤと二重にならないようにする
      clone.traverse((child) => {
        if (child.isMesh && child.name && (child.name.toLowerCase().includes('wheel') || child.name.toLowerCase().includes('tire'))) {
          child.visible = false;
        }
      });

      // ボディの中心を原点(0, 0)に揃え、接地高さを自動補正
      const scaledBox = new THREE.Box3().setFromObject(clone);
      const center = scaledBox.getCenter(new THREE.Vector3());
      clone.position.x -= center.x;
      clone.position.z -= center.z;
      clone.position.y -= scaledBox.min.y - 0.06;

      const finalSize = scaledBox.getSize(new THREE.Vector3());
      buildFittedLamboWheels(finalSize.x, finalSize.z);
    } else {
      applyKenneyTexture(clone);
      clone.rotation.y = Math.PI;
      clone.scale.set(1.9, 1.9, 1.9);
      clone.updateMatrixWorld(true);
      const wheelMeshes = [];
      clone.traverse((child) => {
        if (child.isMesh && child.name && child.name.toLowerCase().includes('wheel')) wheelMeshes.push(child);
      });
      wheelMeshes.forEach((child) => {
        const wheelPivot = new THREE.Group();
        const box = new THREE.Box3().setFromObject(child);
        const center = box.getCenter(new THREE.Vector3());
        child.parent.worldToLocal(center);
        wheelPivot.position.copy(center);
        child.parent.add(wheelPivot); child.position.sub(center); wheelPivot.add(child);
        if (child.name.toLowerCase().includes('front')) {
          const steerPivot = new THREE.Group(); steerPivot.position.copy(wheelPivot.position);
          wheelPivot.position.set(0, 0, 0); wheelPivot.parent.add(steerPivot); steerPivot.add(wheelPivot);
          frontWheelPivots.push(steerPivot);
        }
        wheels.push({ mesh: wheelPivot, isRotated90: false });
      });
    }
    mainBody.add(clone);
  }

  if (isLambo) {
    if (cachedModels.car2) attachModel(cachedModels.car2, true);
    else loader.load('./car2.glb', (g) => { setupPolyCarMaterial(g.scene); cachedModels.car2 = g.scene; attachModel(g.scene, true); }, undefined, () => { if (cachedModels.car1) attachModel(cachedModels.car1, false); });
  } else {
    if (cachedModels.car1) attachModel(cachedModels.car1, false);
    else loader.load('./car.glb', (g) => { applyKenneyTexture(g.scene); cachedModels.car1 = g.scene; attachModel(g.scene, false); });
  }

  const doorPivotL = new THREE.Group();
  root.add(mainBody, doorPivotL);

  let driver = null;
  if (hasDriver) {
    driver = createHuman(Math.random() * 0xffffff, 0x1e272e, false);
    driver.group.position.set(isLambo ? -0.32 : -0.38, isLambo ? 0.14 : 0.32, 0.05);
    driver.group.scale.setScalar(isLambo ? 0.68 : 0.8);
    root.add(driver.group);
  }

  scene.add(root);
  return {
    root, mainBody, steeringWheel, wheels, frontWheelPivots, steerAngle: 0, doorPivotL,
    driver, isNpc: hasDriver, isBike: false, hasNitro: false,
    name: isLambo ? 'ランボルギーニ' : 'カスタム車両',
    maxSpeed: isLambo ? 0.064 : 0.046,
    speed: 0, hp: 150, maxHp: 150,
    isDestroyed: false, doorOpenTimer: 0, baseSpeed: 0.28 + Math.random() * 0.14
  };
}
