import * as THREE from './three.module.js';
import { GLTFLoader } from './GLTFLoader.js';

export const worldSize = 2400;
export const roadX = [-720, -540, -360, -180, 0, 180, 360, 540, 720];
export const roadZ = [-360, -180, 0, 180, 360];
export const repairZones = [{ x: 180, z: 0 }, { x: -360, z: 180 }, { x: 360, z: -180 }];
export const gunShopZone = { x: -45, z: -45 };
export const bankZone = { x: 110, z: -45 };

export function getTerrainHeight(x, z) {
  if (Math.abs(x - 360) < 9.5) {
    if (z >= -260 && z <= 260) return 14;
    if (z > 260 && z <= 360) return 14 * (1 - (z - 260) / 100);
    if (z < -260 && z >= -360) return 14 * (1 - (-260 - z) / 100);
  }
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

  const tGeo = new THREE.PlaneGeometry(worldSize, worldSize, 140, 140);
  tGeo.rotateX(-Math.PI / 2);
  const pos = tGeo.attributes.position, cols = [];
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vz = pos.getZ(i);
    let vy = 0;
    if (vz >= 450) vy = Math.max(-8, -(vz - 450) * 0.04);
    else if (!(vz > -450 && vz < 450 && Math.abs(vx) < 850)) {
      const f = Math.min(1, Math.max(0, -450 - vz, Math.abs(vx) - 850) / 280);
      vy = Math.max(0, (Math.sin(vx * 0.005) * Math.cos(vz * 0.005) * 110 + Math.sin(vx * 0.014 + 1.2) * Math.sin(vz * 0.014) * 45 + 75) * f);
    }
    pos.setY(i, vy);
    const c = new THREE.Color(vz >= 450 ? 0xd4a373 : vy > 70 ? 0x64748b : vy > 4 ? 0x365314 : 0x475569);
    cols.push(c.r, c.g, c.b);
  }
  tGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  tGeo.computeVertexNormals();
  const tMesh = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  tMesh.receiveShadow = true; scene.add(tMesh);

  const oceanGeo = new THREE.PlaneGeometry(worldSize, 750, 40, 20);
  const ocean = new THREE.Mesh(oceanGeo, new THREE.MeshStandardMaterial({ color: 0x082f49, roughness: 0.12, metalness: 0.9, transparent: true, opacity: 0.92 }));
  ocean.rotation.x = -Math.PI / 2; ocean.position.set(0, -1.5, 820); scene.add(ocean);

  const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.72 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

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

  roadX.forEach(x => {
    roadZ.forEach(z => {
      for (let s = -6; s <= 6; s += 3) {
        const cw1 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), whiteMat);
        cw1.rotation.x = -Math.PI / 2; cw1.position.set(x + s, 0.06, z + 11);
        const cw2 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), whiteMat);
        cw2.rotation.x = -Math.PI / 2; cw2.position.set(x + 11, 0.06, z + s);
        scene.add(cw1, cw2);
      }
    });
  });

  const hwDeck = new THREE.Mesh(new THREE.BoxGeometry(19, 1.2, 520), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }));
  hwDeck.position.set(360, 13.4, 0); hwDeck.castShadow = true; hwDeck.receiveShadow = true;
  const hwGuardL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 520), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
  hwGuardL.position.set(351, 14.5, 0);
  const hwGuardR = hwGuardL.clone(); hwGuardR.position.set(369, 14.5, 0);
  scene.add(hwDeck, hwGuardL, hwGuardR);

  for (let pz = -240; pz <= 240; pz += 60) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 14, 12), new THREE.MeshStandardMaterial({ color: 0x64748b }));
    pillar.position.set(360, 7, pz); pillar.castShadow = true; scene.add(pillar);
  }
  const slopeGeo = new THREE.BoxGeometry(19, 1.0, 101);
  const slopeF = new THREE.Mesh(slopeGeo, roadMat);
  slopeF.position.set(360, 6.7, 310); slopeF.rotation.x = Math.atan2(14, 100);
  const slopeB = new THREE.Mesh(slopeGeo, roadMat);
  slopeB.position.set(360, 6.7, -310); slopeB.rotation.x = -Math.atan2(14, 100);
  scene.add(slopeF, slopeB);

  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(22, 1.2, 240), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 }));
  pierDeck.position.set(-180, 1.2, 560); pierDeck.receiveShadow = true;
  scene.add(pierDeck);
  for (let pz = 450; pz <= 670; pz += 25) {
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 8, 8), new THREE.MeshStandardMaterial({ color: 0x451a03 }));
    postL.position.set(-189, -1, pz);
    const postR = postL.clone(); postR.position.set(-171, -1, pz);
    scene.add(postL, postR);
  }

  const ferrisGroup = new THREE.Group();
  ferrisGroup.position.set(-180, 26, 650);
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(20, 0.7, 10, 36), new THREE.MeshBasicMaterial({ color: 0xec4899 }));
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(13, 0.4, 8, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 28, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
  legA.position.set(-4, -12, 0); legA.rotation.z = -0.25;
  const legB = legA.clone(); legB.position.set(4, -12, 0); legB.rotation.z = 0.25;
  ferrisGroup.add(wheelRing, innerRing, legA, legB);
  scene.add(ferrisGroup);

  const vineCanvas = document.createElement('canvas'); vineCanvas.width = 1024; vineCanvas.height = 192;
  const vCtx = vineCanvas.getContext('2d');
  vCtx.fillStyle = '#ffffff'; vCtx.font = '900 135px sans-serif'; vCtx.textAlign = 'center'; vCtx.textBaseline = 'middle';
  vCtx.fillText('V I N E W O O D', 512, 96);
  const vineTex = new THREE.CanvasTexture(vineCanvas);
  const vineSign = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 45),
    new THREE.MeshBasicMaterial({ map: vineTex, transparent: true, side: THREE.DoubleSide })
  );
  vineSign.position.set(0, 95, -660);
  scene.add(vineSign);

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
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const addPalm = (x, z) => {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 10, 6), trunkMat); t.position.y = 5; t.castShadow = true; g.add(t);
    for (let i = 0; i < 6; i++) {
      const lf = new THREE.Mesh(new THREE.ConeGeometry(0.65, 4.0, 4), leafMat);
      lf.scale.set(1, 1, 0.15); lf.position.set(0, 9.8, 0); lf.rotation.set(Math.PI / 2.3, (i * Math.PI) / 3, 0); lf.translateZ(1.8); g.add(lf);
    }
    g.position.set(x, 0, z); scene.add(g);
  };

  const addStreetLamp = (x, z) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 7.5, 6), poleMat);
    pole.position.set(x, 3.75, z);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), lampBulbMat);
    bulb.position.set(x, 7.6, z);
    scene.add(pole, bulb);
  };

  const mazeTower = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 32, 230, 24),
    new THREE.MeshStandardMaterial({ map: tex2, metalness: 0.8, roughness: 0.12 })
  );
  mazeTower.position.set(-90, 115, 90); mazeTower.castShadow = true;
  const helipad = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 2, 24), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  helipad.position.set(-90, 231, 90);
  const heliRing = new THREE.Mesh(new THREE.RingGeometry(14, 17, 24), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
  heliRing.rotation.x = -Math.PI / 2; heliRing.position.set(-90, 232.2, 90);
  scene.add(mazeTower, helipad, heliRing);
  buildings.push({ x: -90, z: 90, halfW: 28, halfD: 28 });

  for (let i = 0; i < roadX.length - 1; i++) {
    for (let j = 0; j < roadZ.length - 1; j++) {
      const cx = (roadX[i] + roadX[i + 1]) / 2, cz = (roadZ[j] + roadZ[j + 1]) / 2;

      if (Math.abs(cx - 90) < 10 && Math.abs(cz - 90) < 10) {
        const park = new THREE.Mesh(new THREE.BoxGeometry(158, 0.3, 158), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 }));
        park.position.set(cx, 0.15, cz); park.receiveShadow = true;
        const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(14, 15, 1.5, 24), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }));
        fountainBase.position.set(cx, 0.8, cz);
        const fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.5, 1.6, 24), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1 }));
        fountainWater.position.set(cx, 0.85, cz);
        scene.add(park, fountainBase, fountainWater);
        addPalm(cx - 45, cz - 45); addPalm(cx + 45, cz - 45); addPalm(cx - 45, cz + 45); addPalm(cx + 45, cz + 45);
        continue;
      }

      const sw = new THREE.Mesh(new THREE.BoxGeometry(158, 0.25, 158), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
      sw.position.set(cx, 0.12, cz); sw.receiveShadow = true; scene.add(sw);
      addPalm(cx - 72, cz - 72); addPalm(cx + 72, cz + 72);
      addStreetLamp(cx - 75, cz + 75); addStreetLamp(cx + 75, cz - 75);

      [[-38, -38], [38, -38], [-38, 38], [38, 38]].forEach(([ox, oz], idx) => {
        const bx = cx + ox, bz = cz + oz;
        if (Math.hypot(bx - gunShopZone.x, bz - gunShopZone.z) < 42 || Math.hypot(bx - bankZone.x, bz - bankZone.z) < 42) return;
        if (Math.hypot(bx - (-90), bz - 90) < 55) return;
        const w = 40 + Math.random() * 14, d = 40 + Math.random() * 14, h = 38 + Math.random() * 115;
        const texChoice = (i + idx) % 3 === 0 ? tex1 : (i + idx) % 3 === 1 ? tex2 : tex3;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: texChoice, metalness: 0.72, roughness: 0.15 }));
        b.position.set(bx, h / 2 + 0.2, bz); b.castShadow = true; b.receiveShadow = true; scene.add(b);
        buildings.push({ x: bx, z: bz, halfW: w / 2, halfD: d / 2 });
      });
    }
  }

  function makeSignTexture(text, bgColor, textColor) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bgColor; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = textColor; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = textColor; ctx.font = 'bold 54px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64);
    return new THREE.CanvasTexture(c);
  }

  const shopWall = new THREE.Mesh(new THREE.BoxGeometry(24, 10, 18), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 }));
  shopWall.position.set(gunShopZone.x, 5, gunShopZone.z - 14); shopWall.castShadow = true;
  const shopSign = new THREE.Mesh(new THREE.BoxGeometry(22, 4, 1), new THREE.MeshBasicMaterial({ map: makeSignTexture('GUN SHOP 武器屋', '#b91c1c', '#facc15') }));
  shopSign.position.set(gunShopZone.x, 12, gunShopZone.z - 5);
  const shopRing = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.8, 32), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
  shopRing.rotation.x = -Math.PI / 2; shopRing.position.set(gunShopZone.x, 0.12, gunShopZone.z);
  const shopBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 160, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
  shopBeam.position.set(gunShopZone.x, 80, gunShopZone.z);
  scene.add(shopWall, shopSign, shopRing, shopBeam);
  buildings.push({ x: gunShopZone.x, z: gunShopZone.z - 14, halfW: 12, halfD: 9 });

  const bankBody = new THREE.Mesh(new THREE.BoxGeometry(34, 18, 24), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
  bankBody.position.set(bankZone.x, 9, bankZone.z - 18); bankBody.castShadow = true;
  const bankSign = new THREE.Mesh(new THREE.BoxGeometry(28, 4.5, 1), new THREE.MeshBasicMaterial({ map: makeSignTexture('BANK 銀行強盗', '#4c1d95', '#e9d5ff') }));
  bankSign.position.set(bankZone.x, 16, bankZone.z - 5.5);
  const bankRing = new THREE.Mesh(new THREE.RingGeometry(2.8, 4.2, 32), new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide }));
  bankRing.rotation.x = -Math.PI / 2; bankRing.position.set(bankZone.x, 0.12, bankZone.z);
  const bankBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 160, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
  bankBeam.position.set(bankZone.x, 80, bankZone.z);
  scene.add(bankBody, bankSign, bankRing, bankBeam);
  buildings.push({ x: bankZone.x, z: bankZone.z - 18, halfW: 17, halfD: 12 });

  repairZones.forEach(rz => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.2, 32), new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(rz.x, 0.08, rz.z);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.18, side: THREE.DoubleSide }));
    pillar.position.set(rz.x, 3, rz.z);
    scene.add(ring, pillar);
  });

  return { buildings, oceanGeo };
}

const loader = new GLTFLoader();

export function createHuman(shirtColor, pantsColor = 0x1e293b, hasGun = false) {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xebb68c, roughness: 0.48 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 });
  const teeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x181210, roughness: 0.85 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x090d16, metalness: 0.9, roughness: 0.1 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.24), jacketMat);
  chest.position.y = 1.24; chest.castShadow = true;
  const innerTee = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.25), teeMat);
  innerTee.position.set(0, 1.24, -0.005);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.16), jacketMat);
  hood.position.set(0, 1.44, 0.14);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.06, 0.24), beltMat);
  belt.position.y = 1.0;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 0.25), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8 }));
  buckle.position.y = 1.0;
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.18, 0.23), pantsMat);
  pelvis.position.y = 0.89;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10), skinMat);
  neck.position.y = 1.5;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.27, 0.25), skinMat);
  head.position.y = 1.67; head.castShadow = true;
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.27), hairMat);
  hairTop.position.set(0, 1.81, 0.01);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.08), hairMat);
  hairBack.position.set(0, 1.71, 0.11);
  const sunglasses = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.04), glassMat);
  sunglasses.position.set(0, 1.69, -0.13);

  bodyPivot.add(chest, innerTee, hood, belt, buckle, pelvis, neck, head, hairTop, hairBack, sunglasses);

  const makeArm = (side) => {
    const sp = new THREE.Group(); sp.position.set(side * 0.27, 1.42, 0);
    const ua = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.11), jacketMat); ua.position.y = -0.13; ua.castShadow = true;
    const ep = new THREE.Group(); ep.position.set(0, -0.26, 0);
    const fa = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.24, 0.095), skinMat); fa.position.y = -0.12; fa.castShadow = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.09, 0.09), skinMat); hand.position.y = -0.25;
    ep.add(fa, hand); sp.add(ua, ep); bodyPivot.add(sp);
    return { shoulder: sp, elbow: ep };
  };
  const armL = makeArm(-1), armR = makeArm(1);

  let pistolMesh = null, rifleMesh = null, rpgMesh = null, muzzleFlash = null;
  if (hasGun) {
    const gMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.85, roughness: 0.2 });

    pistolMesh = new THREE.Group();
    const pBox = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.2), gMat); pBox.position.set(0, -0.25, -0.1);
    pistolMesh.add(pBox);

    rifleMesh = new THREE.Group();
    const rBox = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.5), gMat); rBox.position.set(0, -0.25, -0.2);
    rifleMesh.add(rBox); rifleMesh.visible = false;

    rpgMesh = new THREE.Group();
    const sBox = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.65), gMat); sBox.position.set(0, -0.25, -0.25);
    rpgMesh.add(sBox); rpgMesh.visible = false;

    const bindGlbGun = (file, targetGroup, targetLength) => {
      loader.load(file, (gltf) => {
        targetGroup.clear();
        const m = gltf.scene.clone();
        const box = new THREE.Box3().setFromObject(m);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = targetLength / maxDim;
        m.scale.setScalar(scale);

        m.rotation.set(Math.PI / 2, Math.PI, 0);
        m.position.set(0, -0.25 - (targetLength * 0.28), -0.05);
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

  const makeLeg = (side) => {
    const hp = new THREE.Group(); hp.position.set(side * 0.11, 0.8, 0);
    const th = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.36, 0.16), pantsMat); th.position.y = -0.18; th.castShadow = true;
    const kp = new THREE.Group(); kp.position.set(0, -0.36, 0);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.36, 0.14), pantsMat); sh.position.y = -0.18; sh.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.25), shoeMat); shoe.position.set(0, -0.38, -0.04);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.025, 0.26), soleMat); sole.position.set(0, -0.42, -0.04);
    kp.add(sh, shoe, sole); hp.add(th, kp); root.add(hp);
    return { hip: hp, knee: kp };
  };
  const legL = makeLeg(-1), legR = makeLeg(1);
  return { group: root, bodyPivot, armL, armR, legL, legR, pistolMesh, rifleMesh, rpgMesh, muzzleFlash };
}

const texLoader = new THREE.TextureLoader();
const carColorMap = texLoader.load('./colormap.png');
carColorMap.flipY = false;
carColorMap.colorSpace = THREE.SRGBColorSpace;

const cachedModels = { car1: null, car2: null };

function applyKenneyTexture(modelScene) {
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

function setupPolyCarMaterial(modelScene) {
  modelScene.traverse((child) => {
    if (child.isMesh && child.material) {
      child.material = child.material.clone();
      child.material.metalness = 0.45;
      child.material.roughness = 0.22;
      child.material.needsUpdate = true;
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

loader.load('./car.glb', (g) => { applyKenneyTexture(g.scene); cachedModels.car1 = g.scene; });
loader.load('./car2.glb', (g) => { setupPolyCarMaterial(g.scene); cachedModels.car2 = g.scene; }, undefined, () => {});

export function createCarObject(scene, modelKey, x, z, rotY, hasDriver) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = rotY;
  const mainBody = new THREE.Group();
  const wheels = [], frontWheelPivots = [];
  const isLambo = (modelKey === 'car2');

  const cockpit = new THREE.Group();
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(isLambo ? 1.1 : 1.35, 0.22, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x090d16 })
  );
  dash.position.set(0, isLambo ? 0.56 : 0.82, -0.55);

  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.02, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x111827 })
  );
  steeringWheel.position.set(isLambo ? -0.32 : -0.38, isLambo ? 0.68 : 0.96, -0.38);
  steeringWheel.rotation.x = -0.45;
  cockpit.add(dash, steeringWheel);
  root.add(cockpit);

  function buildCustomSportWheels() {
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.7 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });
    const wheelPositions = [
      { x: -0.82, y: 0.34, z: -1.35, isFront: true },
      { x:  0.82, y: 0.34, z: -1.35, isFront: true },
      { x: -0.84, y: 0.36, z:  1.35, isFront: false },
      { x:  0.84, y: 0.36, z:  1.35, isFront: false }
    ];
    wheelPositions.forEach(wp => {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wp.x, wp.y, wp.z);

      const spinPivot = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(wp.y, wp.y, 0.26, 18), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(wp.y * 0.62, wp.y * 0.62, 0.27, 12), rimMat);
      rim.rotation.z = Math.PI / 2;

      spinPivot.add(tire, rim);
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
      const autoScale = 4.6 / maxDim;
      clone.scale.setScalar(autoScale);

      if (size.x > size.z * 1.2) {
        clone.rotation.y = Math.PI / 2;
      } else {
        clone.rotation.y = Math.PI;
      }

      let hidOriginalWheels = false;
      clone.traverse((child) => {
        if (child.isMesh && child.name && (child.name.toLowerCase().includes('wheel') || child.name.toLowerCase().includes('tire'))) {
          child.visible = false;
          hidOriginalWheels = true;
        }
      });

      const scaledBox = new THREE.Box3().setFromObject(clone);
      clone.position.y -= scaledBox.min.y;
      if (hidOriginalWheels) {
        clone.position.y += 0.08;
        buildCustomSportWheels();
      }
    } else {
      applyKenneyTexture(clone);
      clone.rotation.y = Math.PI;
      clone.scale.set(1.9, 1.9, 1.9);

      clone.updateMatrixWorld(true);
      const wheelMeshes = [];
      clone.traverse((child) => {
        if (child.isMesh && child.name && child.name.toLowerCase().includes('wheel')) {
          wheelMeshes.push(child);
        }
      });

      wheelMeshes.forEach((child) => {
        const wheelPivot = new THREE.Group();
        const box = new THREE.Box3().setFromObject(child);
        const center = box.getCenter(new THREE.Vector3());
        child.parent.worldToLocal(center);
        wheelPivot.position.copy(center);

        child.parent.add(wheelPivot);
        child.position.sub(center);
        wheelPivot.add(child);

        if (child.name.toLowerCase().includes('front')) {
          const steerPivot = new THREE.Group();
          steerPivot.position.copy(wheelPivot.position);
          wheelPivot.position.set(0, 0, 0);
          wheelPivot.parent.add(steerPivot);
          steerPivot.add(wheelPivot);
          frontWheelPivots.push(steerPivot);
        }
        wheels.push({ mesh: wheelPivot, isRotated90: false });
      });
    }

    mainBody.add(clone);
  }

  if (isLambo) {
    if (cachedModels.car2) {
      attachModel(cachedModels.car2, true);
    } else {
      loader.load('./car2.glb', (g) => {
        setupPolyCarMaterial(g.scene);
        cachedModels.car2 = g.scene;
        attachModel(g.scene, true);
      }, undefined, () => {
        if (cachedModels.car1) attachModel(cachedModels.car1, false);
      });
    }
  } else {
    if (cachedModels.car1) {
      attachModel(cachedModels.car1, false);
    } else {
      loader.load('./car.glb', (g) => {
        applyKenneyTexture(g.scene);
        cachedModels.car1 = g.scene;
        attachModel(g.scene, false);
      });
    }
  }

  const doorPivotL = new THREE.Group();
  root.add(mainBody, doorPivotL);

  let driver = null;
  if (hasDriver) {
    driver = createHuman(Math.random() * 0xffffff, 0x1e272e, false);
    driver.group.position.set(isLambo ? -0.32 : -0.38, isLambo ? 0.12 : 0.32, 0.05);
    driver.group.scale.setScalar(isLambo ? 0.68 : 0.8);
    root.add(driver.group);
  }

  scene.add(root);
  return {
    root, mainBody, steeringWheel, wheels, frontWheelPivots, steerAngle: 0, doorPivotL,
    driver, isNpc: hasDriver,
    name: isLambo ? 'ランボルギーニ' : 'カスタム車両',
    maxSpeed: isLambo ? 0.062 : 0.044,
    speed: 0, hp: 140, maxHp: 140,
    isDestroyed: false, doorOpenTimer: 0, baseSpeed: 0.28 + Math.random() * 0.14
  };
}
