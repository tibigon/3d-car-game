import * as THREE from './three.module.js';
import { GLTFLoader } from './GLTFLoader.js';

export const worldSize = 2400;
export const roadX = [-720, -540, -360, -180, 0, 180, 360, 540, 720];
export const roadZ = [-360, -180, 0, 180, 360];
export const repairZones = [{ x: 180, z: 0 }, { x: -360, z: 180 }, { x: 360, z: -180 }];

// ガンショップと銀行の座標
export const gunShopZone = { x: -65, z: -60 };
export const bankZone = { x: 245, z: -180 };

export function getTerrainHeight(x, z) {
  if (z > -450 && z < 450 && Math.abs(x) < 850) return 0;
  if (z >= 450) return Math.max(-8, -(z - 450) * 0.04);
  const f = Math.min(1, Math.max(0, -450 - z, Math.abs(x) - 850) / 280);
  return Math.max(0, (Math.sin(x * 0.005) * Math.cos(z * 0.005) * 110 + Math.sin(x * 0.014 + 1.2) * Math.sin(z * 0.014) * 45 + 75) * f);
}

export function buildEnvironment(scene) {
  const skyC = document.createElement('canvas'); skyC.width = 32; skyC.height = 256;
  const sCtx = skyC.getContext('2d');
  const grad = sCtx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0f172a'); grad.addColorStop(0.45, '#334155');
  grad.addColorStop(0.78, '#e07a5f'); grad.addColorStop(1, '#f4a261');
  sCtx.fillStyle = grad; sCtx.fillRect(0, 0, 32, 256);
  const skyTex = new THREE.CanvasTexture(skyC);
  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = skyTex;

  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1600, 24, 12), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })));
  scene.add(new THREE.HemisphereLight(0xffd6a5, 0x1e293b, 0.85));

  const sun = new THREE.DirectionalLight(0xffb703, 1.7);
  sun.position.set(-300, 240, 280); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -350; sun.shadow.camera.right = 350; sun.shadow.camera.top = 350; sun.shadow.camera.bottom = -350;
  sun.shadow.bias = -0.0004; scene.add(sun);

  // 地形
  const tGeo = new THREE.PlaneGeometry(worldSize, worldSize, 140, 140);
  tGeo.rotateX(-Math.PI / 2);
  const pos = tGeo.attributes.position, cols = [];
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vz = pos.getZ(i), vy = getTerrainHeight(vx, vz);
    pos.setY(i, vy);
    const c = new THREE.Color(vz >= 450 ? 0xd4a373 : vy > 70 ? 0x64748b : vy > 4 ? 0x365314 : 0x475569);
    cols.push(c.r, c.g, c.b);
  }
  tGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  tGeo.computeVertexNormals();
  const tMesh = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  tMesh.receiveShadow = true; scene.add(tMesh);

  // 海面
  const oceanGeo = new THREE.PlaneGeometry(worldSize, 750, 40, 20);
  const ocean = new THREE.Mesh(oceanGeo, new THREE.MeshStandardMaterial({ color: 0x082f49, roughness: 0.12, metalness: 0.9, transparent: true, opacity: 0.92 }));
  ocean.rotation.x = -Math.PI / 2; ocean.position.set(0, -1.5, 820); scene.add(ocean);

  // 道路
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.72 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  roadZ.forEach(z => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(1560, 18), roadMat); r.rotation.x = -Math.PI / 2; r.position.set(0, 0.04, z); r.receiveShadow = true;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(1560, 0.28), lineMat); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.05, z);
    scene.add(r, l);
  });
  roadX.forEach(x => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(18, 840), roadMat); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.045, 0); r.receiveShadow = true;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 840), lineMat); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.055, 0);
    scene.add(r, l);
  });

  // ビル＆ヤシの木
  const makeTex = (bg, win) => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const ctx = c.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 64, 128);
    for (let y = 4; y < 124; y += 10) for (let x = 4; x < 60; x += 10) {
      ctx.fillStyle = Math.random() > 0.3 ? win : '#0f172a'; ctx.fillRect(x, y, 7, 7);
    }
    return new THREE.CanvasTexture(c);
  };
  const tex1 = makeTex('#1e293b', '#fde047'), tex2 = makeTex('#334155', '#7dd3fc');
  const buildings = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033 }), leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, side: THREE.DoubleSide });

  const addPalm = (x, z) => {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 10, 6), trunkMat); t.position.y = 5; t.castShadow = true; g.add(t);
    for (let i = 0; i < 6; i++) {
      const lf = new THREE.Mesh(new THREE.ConeGeometry(0.65, 4.0, 4), leafMat);
      lf.scale.set(1, 1, 0.15); lf.position.set(0, 9.8, 0); lf.rotation.set(Math.PI / 2.3, (i * Math.PI) / 3, 0); lf.translateZ(1.8); g.add(lf);
    }
    g.position.set(x, 0, z); scene.add(g);
  };

  for (let i = 0; i < roadX.length - 1; i++) {
    for (let j = 0; j < roadZ.length - 1; j++) {
      const cx = (roadX[i] + roadX[i + 1]) / 2, cz = (roadZ[j] + roadZ[j + 1]) / 2;
      const sw = new THREE.Mesh(new THREE.BoxGeometry(158, 0.25, 158), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
      sw.position.set(cx, 0.12, cz); sw.receiveShadow = true; scene.add(sw);
      addPalm(cx - 72, cz - 72); addPalm(cx + 72, cz + 72);

      [[-38, -38], [38, -38], [-38, 38], [38, 38]].forEach(([ox, oz], idx) => {
        const bx = cx + ox, bz = cz + oz;
        // ガンショップと銀行の建築スペースは通常のビルを空ける
        if (Math.hypot(bx - gunShopZone.x, bz - gunShopZone.z) < 45 || Math.hypot(bx - bankZone.x, bz - bankZone.z) < 45) return;
        const w = 42 + Math.random() * 12, d = 42 + Math.random() * 12, h = 40 + Math.random() * 95;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: (i + idx) % 2 === 0 ? tex1 : tex2, metalness: 0.7, roughness: 0.15 }));
        b.position.set(bx, h / 2 + 0.2, bz); b.castShadow = true; b.receiveShadow = true; scene.add(b);
        buildings.push({ x: bx, z: bz, halfW: w / 2, halfD: d / 2 });
      });
    }
  }

  // 建築物①：AMMU-NATION 武器ショップ（赤いネオン看板＆ガラス店舗）
  const shopGroup = new THREE.Group();
  const shopWall = new THREE.Mesh(new THREE.BoxGeometry(24, 10, 18), new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.6 }));
  shopWall.position.set(gunShopZone.x, 5, gunShopZone.z - 14); shopWall.castShadow = true;
  const shopSign = new THREE.Mesh(new THREE.BoxGeometry(22, 3, 1.2), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  shopSign.position.set(gunShopZone.x, 11.5, gunShopZone.z - 5);
  const shopGlass = new THREE.Mesh(new THREE.BoxGeometry(16, 5, 0.4), new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 }));
  shopGlass.position.set(gunShopZone.x, 3, gunShopZone.z - 5);
  // 店前の購入トリガーゾーン（黄色い光の輪）
  const shopRing = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.4, 32), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
  shopRing.rotation.x = -Math.PI / 2; shopRing.position.set(gunShopZone.x, 0.1, gunShopZone.z);
  shopGroup.add(shopWall, shopSign, shopGlass, shopRing);
  scene.add(shopGroup);
  buildings.push({ x: gunShopZone.x, z: gunShopZone.z - 14, halfW: 12, halfD: 9 });

  // 建築物②：PACIFIC STANDARD 銀行（大理石風の柱＆紫の金庫強盗エリア）
  const bankGroup = new THREE.Group();
  const bankBody = new THREE.Mesh(new THREE.BoxGeometry(34, 18, 24), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
  bankBody.position.set(bankZone.x, 9, bankZone.z - 18); bankBody.castShadow = true;
  const bankRoof = new THREE.Mesh(new THREE.BoxGeometry(36, 2.5, 26), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  bankRoof.position.set(bankZone.x, 19, bankZone.z - 18);
  const bankRing = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.8, 32), new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide }));
  bankRing.rotation.x = -Math.PI / 2; bankRing.position.set(bankZone.x, 0.1, bankZone.z);
  bankGroup.add(bankBody, bankRoof, bankRing);
  scene.add(bankGroup);
  buildings.push({ x: bankZone.x, z: bankZone.z - 18, halfW: 17, halfD: 12 });

  // 修理ガレージ（緑色の光るゾーン）
  repairZones.forEach(rz => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.2, 32), new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(rz.x, 0.08, rz.z);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.18, side: THREE.DoubleSide }));
    pillar.position.set(rz.x, 3, rz.z);
    scene.add(ring, pillar);
  });

  return { buildings, oceanGeo };
}

// 3Dモデルローダー（gun.glb, gun2.glb, gun3.glb, ammo.glb, car.glb）
const loader = new GLTFLoader();
export const cachedGuns = { g1: null, g2: null, g3: null };
export let cachedAmmoModel = null;

loader.load('./gun.glb', (g) => { cachedGuns.g1 = g.scene; }, undefined, () => {});
loader.load('./gun2.glb', (g) => { cachedGuns.g2 = g.scene; }, undefined, () => {});
loader.load('./gun3.glb', (g) => { cachedGuns.g3 = g.scene; }, undefined, () => {});
loader.load('./ammo.glb', (g) => { cachedAmmoModel = g.scene; }, undefined, () => {});

// 人間モデル生成（gun.glb〜gun3.glb装着対応）
export function createHuman(shirtColor, pantsColor = 0x1e272e, hasGun = false) {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.5 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.28, 8, 12), jacketMat);
  chest.scale.set(1.2, 1, 0.72); chest.position.y = 1.24; chest.castShadow = true;
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.14, 8, 12), pantsMat);
  pelvis.scale.set(1.18, 1, 0.75); pelvis.position.y = 0.94;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), skinMat);
  head.scale.set(0.9, 1.08, 0.96); head.position.y = 1.66; head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hair.position.set(0, 1.68, 0.015); hair.rotation.x = -0.18;
  bodyPivot.add(chest, pelvis, head, hair);

  const makeArm = (side) => {
    const sp = new THREE.Group(); sp.position.set(side * 0.28, 1.42, 0);
    const ua = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.2, 6, 10), jacketMat); ua.position.y = -0.13;
    const ep = new THREE.Group(); ep.position.set(0, -0.26, 0);
    const fa = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.2, 6, 10), skinMat); fa.position.y = -0.13;
    ep.add(fa); sp.add(ua, ep); bodyPivot.add(sp);
    return { shoulder: sp, elbow: ep };
  };
  const armL = makeArm(-1), armR = makeArm(1);

  let pistolMesh = null, rifleMesh = null, rpgMesh = null, muzzleFlash = null;
  if (hasGun) {
    const gMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.85, roughness: 0.2 });
    const rpgMat = new THREE.MeshStandardMaterial({ color: 0x365314, metalness: 0.4, roughness: 0.5 });

    // フォールバック用の基本銃（gun.glbがロードされたら自動で差し替え）
    pistolMesh = new THREE.Group();
    const pBox = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.24), gMat); pBox.position.set(0, -0.25, -0.11);
    pistolMesh.add(pBox);

    rifleMesh = new THREE.Group();
    const rBox = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.095, 0.62), gMat); rBox.position.set(0, -0.25, -0.24);
    rifleMesh.add(rBox); rifleMesh.visible = false;

    rpgMesh = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.95, 10), rpgMat);
    tube.rotation.x = Math.PI / 2; tube.position.set(0, -0.22, -0.2);
    rpgMesh.add(tube); rpgMesh.visible = false;

    // ダウンロードした gun.glb / gun2.glb / gun3.glb を自動装着
    const bindGlbGun = (file, targetGroup, scale) => {
      loader.load(file, (gltf) => {
        targetGroup.clear();
        const m = gltf.scene.clone();
        m.scale.setScalar(scale);
        m.rotation.y = Math.PI;
        m.position.set(0, -0.25, -0.15);
        targetGroup.add(m);
      }, undefined, () => {});
    };
    bindGlbGun('./gun.glb', pistolMesh, 0.45);
    bindGlbGun('./gun2.glb', rifleMesh, 0.55);
    bindGlbGun('./gun3.glb', rpgMesh, 0.65);

    muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    muzzleFlash.position.set(0, -0.25, -0.55); muzzleFlash.visible = false;
    armR.elbow.add(pistolMesh, rifleMesh, rpgMesh, muzzleFlash);
  }

  const makeLeg = (side) => {
    const hp = new THREE.Group(); hp.position.set(side * 0.115, 0.84, 0);
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.26, 6, 10), pantsMat); th.position.y = -0.18;
    const kp = new THREE.Group(); kp.position.set(0, -0.36, 0);
    const sh = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.28, 6, 10), pantsMat); sh.position.y = -0.19;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.25), shoeMat); shoe.position.set(0, -0.38, -0.04);
    kp.add(sh, shoe); hp.add(th, kp); root.add(hp);
    return { hip: hp, knee: kp };
  };
  const legL = makeLeg(-1), legR = makeLeg(1);
  return { group: root, bodyPivot, armL, armR, legL, legR, pistolMesh, rifleMesh, rpgMesh, muzzleFlash };
}

// 車両生成
const texLoader = new THREE.TextureLoader();
const carColorMap = texLoader.load('./colormap.png');
carColorMap.flipY = false;
carColorMap.colorSpace = THREE.SRGBColorSpace;

const cachedModels = { car1: null, car2: null, car3: null };
function applyColorTexture(modelScene) {
  modelScene.traverse((child) => {
    if (child.isMesh && child.material) {
      child.material = child.material.clone();
      child.material.map = carColorMap;
      child.material.metalness = 0.35;
      child.material.roughness = 0.25;
      child.material.needsUpdate = true;
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

loader.load('./car.glb', (g) => { applyColorTexture(g.scene); cachedModels.car1 = g.scene; });
loader.load('./car2.glb', (g) => { applyColorTexture(g.scene); cachedModels.car2 = g.scene; }, undefined, () => {});
loader.load('./car3.glb', (g) => { applyColorTexture(g.scene); cachedModels.car3 = g.scene; }, undefined, () => {});

export function createCarObject(scene, modelKey, x, z, rotY, hasDriver) {
  const root = new THREE.Group();
  root.position.set(x, 0, z); root.rotation.y = rotY;
  const mainBody = new THREE.Group();
  const wheels = [], frontWheelPivots = [];

  const cockpit = new THREE.Group();
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.45), new THREE.MeshStandardMaterial({ color: 0x111827 }));
  dash.position.set(0, 0.85, -0.75);
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 20), new THREE.MeshStandardMaterial({ color: 0x090d16 }));
  steeringWheel.position.set(-0.38, 1.02, -0.52); steeringWheel.rotation.x = -0.45;
  cockpit.add(dash, steeringWheel);
  root.add(cockpit);

  function attachModel(src) {
    const clone = src.clone();
    applyColorTexture(clone);
    clone.rotation.y = Math.PI;
    clone.scale.set(1.9, 1.9, 1.9);
    clone.traverse((child) => {
      if (child.name && child.name.toLowerCase().includes('wheel')) {
        if (child.name.toLowerCase().includes('front')) {
          const sp = new THREE.Group();
          sp.position.copy(child.position); child.position.set(0, 0, 0);
          child.parent.add(sp); sp.add(child);
          frontWheelPivots.push(sp);
        }
        wheels.push(child);
      }
    });
    mainBody.add(clone);
  }

  const srcModel = cachedModels[modelKey] || cachedModels.car1;
  if (srcModel) {
    attachModel(srcModel);
  } else {
    const file = modelKey === 'car3' ? './car3.glb' : modelKey === 'car2' ? './car2.glb' : './car.glb';
    loader.load(file, (g) => { applyColorTexture(g.scene); cachedModels[modelKey] = g.scene; attachModel(g.scene); }, undefined, () => {
      loader.load('./car.glb', (g) => { applyColorTexture(g.scene); attachModel(g.scene); });
    });
  }

  const doorPivotL = new THREE.Group();
  root.add(mainBody, doorPivotL);

  let driver = null;
  if (hasDriver) {
    driver = createHuman(Math.random() * 0xffffff, 0x1e272e, false);
    driver.group.position.set(-0.38, 0.32, 0.05); driver.group.scale.setScalar(0.8);
    root.add(driver.group);
  }

  scene.add(root);
  return {
    root, mainBody, steeringWheel, wheels, frontWheelPivots, steerAngle: 0, doorPivotL,
    driver, isNpc: hasDriver, name: modelKey === 'car3' ? 'スポーツカー' : modelKey === 'car2' ? 'パトカー/SUV' : 'カスタム車両',
    maxSpeed: modelKey === 'car3' ? 0.054 : 0.044, speed: 0, hp: 120, maxHp: 120,
    isDestroyed: false, doorOpenTimer: 0, baseSpeed: 0.28 + Math.random() * 0.14
  };
}
