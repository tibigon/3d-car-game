import * as THREE from './three.module.js';
import { GLTFLoader } from './GLTFLoader.js';

try {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xd88c7a, 0.0009);

  const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 2200);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.appendChild(renderer.domElement);

  // 夕暮れ空
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 16; skyCanvas.height = 128;
  const sCtx = skyCanvas.getContext('2d');
  const grad = sCtx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#14213d'); grad.addColorStop(0.5, '#3d5a80');
  grad.addColorStop(0.8, '#e07a5f'); grad.addColorStop(1, '#f4a261');
  sCtx.fillStyle = grad; sCtx.fillRect(0, 0, 16, 128);
  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(1600, 24, 12),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyCanvas), side: THREE.BackSide, fog: false })
  ));

  scene.add(new THREE.HemisphereLight(0xffd6a5, 0x2b2d42, 0.9));
  const sunLight = new THREE.DirectionalLight(0xffb703, 1.5);
  sunLight.position.set(-300, 250, 300);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -350; sunLight.shadow.camera.right = 350;
  sunLight.shadow.camera.top = 350; sunLight.shadow.camera.bottom = -350;
  scene.add(sunLight);

  // 広大な地形（2400 x 2400）
  const worldSize = 2400;
  function getTerrainHeight(x, z) {
    if (z > -450 && z < 450 && Math.abs(x) < 850) return 0;
    if (z >= 450) return Math.max(-8, -(z - 450) * 0.04);
    const factor = Math.min(1, Math.max(0, -450 - z, Math.abs(x) - 850) / 280);
    const h = Math.sin(x * 0.005) * Math.cos(z * 0.005) * 110 + Math.sin(x * 0.014 + 1.2) * Math.sin(z * 0.014) * 45 + 75;
    return Math.max(0, h * factor);
  }

  const terrainGeo = new THREE.PlaneGeometry(worldSize, worldSize, 150, 150);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = [];
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i), vz = posAttr.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    posAttr.setY(i, vy);
    const c = new THREE.Color(vz >= 450 ? 0xd4a373 : vy > 70 ? 0x6c757d : vy > 4 ? 0x3a5a40 : 0x5c636a);
    colors.push(c.r, c.g, c.b);
  }
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  const oceanGeo = new THREE.PlaneGeometry(worldSize, 750, 48, 24);
  const ocean = new THREE.Mesh(oceanGeo, new THREE.MeshStandardMaterial({ color: 0x0a365c, roughness: 0.15, metalness: 0.85, transparent: true, opacity: 0.9 }));
  ocean.rotation.x = -Math.PI / 2; ocean.position.set(0, -1.5, 820);
  scene.add(ocean);

  // 道路網
  const roadX = [-720, -540, -360, -180, 0, 180, 360, 540, 720];
  const roadZ = [-360, -180, 0, 180, 360];
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.8 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf4b400 });

  roadZ.forEach(z => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(1560, 18), roadMat);
    r.rotation.x = -Math.PI / 2; r.position.set(0, 0.04, z); r.receiveShadow = true;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(1560, 0.3), lineMat);
    l.rotation.x = -Math.PI / 2; l.position.set(0, 0.05, z);
    scene.add(r, l);
  });
  roadX.forEach(x => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(18, 840), roadMat);
    r.rotation.x = -Math.PI / 2; r.position.set(x, 0.045, 0); r.receiveShadow = true;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 840), lineMat);
    l.rotation.x = -Math.PI / 2; l.position.set(x, 0.055, 0);
    scene.add(r, l);
  });

  // ガラスビル＆ヤシの木
  function makeGlassTex(bg, win) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const ctx = c.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 64, 128);
    for (let y = 4; y < 124; y += 10) for (let x = 4; x < 60; x += 10) {
      ctx.fillStyle = Math.random() > 0.3 ? win : '#1b2631'; ctx.fillRect(x, y, 7, 7);
    }
    return new THREE.CanvasTexture(c);
  }
  const tex1 = makeGlassTex('#1f2833', '#ffd166'), tex2 = makeGlassTex('#2b3a4a', '#85c1e9');
  const buildings = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033 }), leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, side: THREE.DoubleSide });

  function addPalm(x, z) {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 10, 6), trunkMat); t.position.y = 5; t.castShadow = true; g.add(t);
    for (let i = 0; i < 6; i++) {
      const lf = new THREE.Mesh(new THREE.ConeGeometry(0.65, 4.0, 4), leafMat);
      lf.scale.set(1, 1, 0.15); lf.position.set(0, 9.8, 0); lf.rotation.set(Math.PI / 2.3, (i * Math.PI) / 3, 0); lf.translateZ(1.8); g.add(lf);
    }
    g.position.set(x, 0, z); scene.add(g);
  }

  for (let i = 0; i < roadX.length - 1; i++) {
    for (let j = 0; j < roadZ.length - 1; j++) {
      const cx = (roadX[i] + roadX[i + 1]) / 2, cz = (roadZ[j] + roadZ[j + 1]) / 2;
      const sw = new THREE.Mesh(new THREE.BoxGeometry(158, 0.25, 158), new THREE.MeshStandardMaterial({ color: 0x8d99ae }));
      sw.position.set(cx, 0.12, cz); sw.receiveShadow = true; scene.add(sw);
      addPalm(cx - 72, cz - 72); addPalm(cx + 72, cz + 72);

      [[-38, -38], [38, -38], [-38, 38], [38, 38]].forEach(([ox, oz], idx) => {
        const w = 42 + Math.random() * 12, d = 42 + Math.random() * 12, h = 40 + Math.random() * 95;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: (i + idx) % 2 === 0 ? tex1 : tex2, metalness: 0.6, roughness: 0.2 }));
        b.position.set(cx + ox, h / 2 + 0.2, cz + oz); b.castShadow = true; b.receiveShadow = true; scene.add(b);
        buildings.push({ x: cx + ox, z: cz + oz, halfW: w / 2, halfD: d / 2 });
      });
    }
  }

  function checkBuildingCollision(x, z, margin) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (Math.abs(x - b.x) < b.halfW + margin && Math.abs(z - b.z) < b.halfD + margin) return true;
    }
    return false;
  }

  // 人間モデル生成
  function createHuman(shirtColor, pantsColor = 0x1e272e, hasGun = false) {
    const root = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.55 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: 0.85 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x2f3640, roughness: 0.5 });

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.42, 12), jacketMat);
    chest.scale.set(1.25, 1, 0.72); chest.position.y = 1.24; chest.castShadow = true;
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.22, 12), pantsMat);
    pelvis.scale.set(1.2, 1, 0.75); pelvis.position.y = 0.93;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 14), skinMat);
    head.scale.set(0.9, 1.08, 0.96); head.position.y = 1.66; head.castShadow = true;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.position.set(0, 1.68, 0.015); hair.rotation.x = -0.18;
    root.add(chest, pelvis, head, hair);

    const makeArm = (side) => {
      const sp = new THREE.Group(); sp.position.set(side * 0.29, 1.41, 0);
      const ua = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.28, 8), jacketMat); ua.position.y = -0.14;
      const ep = new THREE.Group(); ep.position.set(0, -0.28, 0);
      const fa = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.26, 8), skinMat); fa.position.y = -0.13;
      ep.add(fa); sp.add(ua, ep); root.add(sp);
      return { shoulder: sp, elbow: ep };
    };
    const armL = makeArm(-1), armR = makeArm(1);

    let pistolMesh = null, rifleMesh = null, muzzleFlash = null;
    if (hasGun) {
      const gMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.85, roughness: 0.2 });
      pistolMesh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.24), gMat); pistolMesh.position.set(0, -0.26, -0.11);
      rifleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.095, 0.62), gMat); rifleMesh.position.set(0, -0.26, -0.24); rifleMesh.visible = false;
      muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffd000 }));
      muzzleFlash.position.set(0, -0.26, -0.52); muzzleFlash.visible = false;
      armR.elbow.add(pistolMesh, rifleMesh, muzzleFlash);
    }

    const makeLeg = (side) => {
      const hp = new THREE.Group(); hp.position.set(side * 0.12, 0.84, 0);
      const th = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.076, 0.38, 10), pantsMat); th.position.y = -0.19;
      const kp = new THREE.Group(); kp.position.set(0, -0.38, 0);
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.38, 10), pantsMat); sh.position.y = -0.19;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.25), shoeMat); shoe.position.set(0, -0.4, -0.04);
      kp.add(sh, shoe); hp.add(th, kp); root.add(hp);
      return { hip: hp, knee: kp };
    };
    const legL = makeLeg(-1), legR = makeLeg(1);
    return { group: root, armL, armR, legL, legR, pistolMesh, rifleMesh, muzzleFlash };
  }

  // colormap.png を直接読み込んで車の全パーツに強制適用する
  const texLoader = new THREE.TextureLoader();
  const carColorMap = texLoader.load('./colormap.png');
  carColorMap.flipY = false;
  carColorMap.colorSpace = THREE.SRGBColorSpace;

  const loader = new GLTFLoader();
  let cachedCarModel = null;

  function applyColorTexture(modelScene) {
    modelScene.traverse((child) => {
      if (child.isMesh && child.material) {
        child.material = child.material.clone();
        child.material.map = carColorMap;
        child.material.needsUpdate = true;
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  loader.load('./car.glb', (gltf) => {
    applyColorTexture(gltf.scene);
    cachedCarModel = gltf.scene;
  });

  const allCars = [];
  function spawnCar(type, colorHex, x, z, rotY, hasDriver) {
    const root = new THREE.Group();
    root.position.set(x, 0, z); root.rotation.y = rotY;
    const paintMat = new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.6, roughness: 0.25 });
    const mainBody = new THREE.Group();
    const wheels = [], frontWheelPivots = [];

    function attachModel(src) {
      const clone = src.clone();
      applyColorTexture(clone);
      clone.rotation.y = Math.PI;
      clone.scale.set(1.9, 1.9, 1.9);
      clone.traverse((child) => {
        if (child.name && child.name.toLowerCase().includes('wheel')) {
          if (child.name.toLowerCase().includes('front')) {
            const sp = new THREE.Group();
            sp.position.copy(child.position);
            child.position.set(0, 0, 0);
            child.parent.add(sp);
            sp.add(child);
            frontWheelPivots.push(sp);
          }
          wheels.push(child);
        }
      });
      mainBody.add(clone);
    }

    if (cachedCarModel) {
      attachModel(cachedCarModel);
    } else {
      loader.load('./car.glb', (gltf) => {
        applyColorTexture(gltf.scene);
        cachedCarModel = gltf.scene;
        attachModel(cachedCarModel);
      });
    }

    const doorPivotL = new THREE.Group();
    root.add(mainBody, doorPivotL);

    let driver = null;
    if (hasDriver) {
      driver = createHuman(Math.random() * 0xffffff, 0x1e272e, false);
      driver.group.position.set(-0.4, 0.35, 0.1); driver.group.scale.setScalar(0.82);
      root.add(driver.group);
    }

    scene.add(root);
    const cData = {
      root, mainBody, wheels, frontWheelPivots, steerAngle: 0, doorPivotL, paintMat,
      driver, isNpc: hasDriver, name: type === 'police' ? 'パトカー' : 'カスタム車両',
      maxSpeed: type === 'supercar' ? 0.052 : 0.042, speed: 0, hp: 120, maxHp: 120,
      isDestroyed: false, doorOpenTimer: 0, baseSpeed: 0.28 + Math.random() * 0.14
    };
    allCars.push(cData);
    return cData;
  }

  let currentCar = spawnCar('supercar', 0xd90429, 0, 0, 0, false);
  let isDriving = true;

  for (let i = 0; i < 32; i++) {
    const isH = i % 2 === 0, dir = Math.random() > 0.5 ? 1 : -1;
    const t = i % 3 === 0 ? 'police' : 'supercar';
    if (isH) spawnCar(t, 0x1d3557, (Math.random() - 0.5) * 1400, roadZ[i % roadZ.length] + (dir === 1 ? 4.2 : -4.2), dir === 1 ? -Math.PI / 2 : Math.PI / 2, true);
    else spawnCar(t, 0xf1faee, roadX[i % roadX.length] + (dir === 1 ? -4.2 : 4.2), (Math.random() - 0.5) * 700, dir === 1 ? Math.PI : 0, true);
  }

  // プレイヤー人間＆歩行者
  const playerHuman = createHuman(0xc0392b, 0x1e272e, true);
  playerHuman.group.visible = false;
  scene.add(playerHuman.group);

  const pedestrians = [];
  const shirtCols = [0x2980b9, 0x27ae60, 0xf39c12, 0x8e44ad, 0xe67e22];
  for (let i = 0; i < 24; i++) {
    const ped = createHuman(shirtCols[i % shirtCols.length], 0x2c3e50, false);
    ped.group.position.set(roadX[i % roadX.length] + (Math.random() > 0.5 ? 11.5 : -11.5), 0.25, (Math.random() - 0.5) * 700);
    ped.group.rotation.y = Math.random() > 0.5 ? 0 : Math.PI;
    scene.add(ped.group);
    pedestrians.push({ human: ped, speed: 0.05 + Math.random() * 0.03, phase: Math.random() * 10, isDown: false, vel: new THREE.Vector3() });
  }

  // ジャイロ照準＆上下エイム
  let gyroEnabled = false, aimPitch = 0, aimYawOffset = 0, baseBeta = null, baseGamma = null;
  const gyroBtn = document.getElementById('gyroBtn');
  gyroBtn.addEventListener('click', async () => {
    if (!gyroEnabled) {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        try { const perm = await DeviceOrientationEvent.requestPermission(); if (perm !== 'granted') return; } catch (e) {}
      }
      gyroEnabled = true; baseBeta = null; baseGamma = null;
      gyroBtn.innerText = 'ジャイロ照準: ON'; gyroBtn.style.background = '#27ae60';
    } else {
      gyroEnabled = false; aimPitch = 0; aimYawOffset = 0;
      gyroBtn.innerText = 'ジャイロ照準 ON / OFF'; gyroBtn.style.background = '#8e44ad';
    }
  });

  window.addEventListener('deviceorientation', (e) => {
    if (!gyroEnabled || e.beta === null || e.gamma === null) return;
    if (baseBeta === null) { baseBeta = e.beta; baseGamma = e.gamma; }
    aimPitch = THREE.MathUtils.clamp(-(e.beta - baseBeta) * 0.015, -0.5, 0.6);
    aimYawOffset = THREE.MathUtils.clamp(-(e.gamma - baseGamma) * 0.015, -0.7, 0.7);
  });

  window.addEventListener('mousemove', (e) => {
    if (!gyroEnabled && !isDriving) {
      aimYawOffset = -((e.clientX / window.innerWidth) * 2 - 1) * 0.5;
      aimPitch = -((e.clientY / window.innerHeight) * 2 - 1) * 0.45;
    }
  });

  // 銃撃＆パーティクル
  const bullets = [], particles = [], thrownNpcs = [];
  let currentWeapon = 1, isFiring = false, fireCooldown = 0, msgTimer = 0;
  const msgBanner = document.getElementById('msgBanner');
  function showMessage(text) { msgBanner.innerText = text; msgBanner.style.opacity = '1'; msgTimer = 120; }

  function switchWeapon(num) {
    currentWeapon = num;
    playerHuman.pistolMesh.visible = num === 1;
    playerHuman.rifleMesh.visible = num === 2;
    document.getElementById('weaponText').innerText = num === 1 ? 'WEAPON // ハンドガン' : 'WEAPON // アサルトライフル';
  }

  function spawnParticles(pos, count, color, spd, size, life) {
    const geo = new THREE.SphereGeometry(size, 5, 5);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone()); m.position.copy(pos); scene.add(m);
      particles.push({ mesh: m, vel: new THREE.Vector3((Math.random() - 0.5) * spd, Math.random() * spd * 0.8 + 0.08, (Math.random() - 0.5) * spd), life, maxLife: life });
    }
  }

  function shootGun() {
    if (fireCooldown > 0) return;
    fireCooldown = currentWeapon === 1 ? 15 : 6;
    const origin = new THREE.Vector3();
    const baseYaw = isDriving ? currentCar.root.rotation.y : playerHuman.group.rotation.y;
    const totalYaw = baseYaw + aimYawOffset;

    if (isDriving) {
      origin.copy(currentCar.root.position).add(new THREE.Vector3(-1.2, 1.15, -0.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), baseYaw));
    } else {
      playerHuman.armR.shoulder.rotation.x = Math.PI / 2 + aimPitch;
      playerHuman.muzzleFlash.visible = true;
      setTimeout(() => { if (playerHuman.muzzleFlash) playerHuman.muzzleFlash.visible = false; }, 50);
      origin.copy(playerHuman.group.position).add(new THREE.Vector3(0.3, 1.38, -0.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), totalYaw));
    }

    const bm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe600 }));
    bm.position.copy(origin); scene.add(bm);
    const dir = new THREE.Vector3(-Math.sin(totalYaw) * Math.cos(aimPitch), Math.sin(aimPitch), -Math.cos(totalYaw) * Math.cos(aimPitch)).normalize();
    if (currentWeapon === 2) { dir.x += (Math.random() - 0.5) * 0.03; dir.z += (Math.random() - 0.5) * 0.03; }
    bullets.push({ mesh: bm, vel: dir.multiplyScalar(3.5), damage: currentWeapon === 1 ? 22 : 14, life: 65 });
  }

  function damageCar(carObj, amount) {
    if (carObj.isDestroyed) return;
    carObj.hp = Math.max(0, carObj.hp - amount);
    carObj.mainBody.scale.z *= 0.975; carObj.mainBody.scale.y *= 0.985;
    if (carObj.hp <= 0) {
      carObj.isDestroyed = true; carObj.isNpc = false; carObj.speed = 0;
      carObj.root.position.y += 1.4;
      spawnParticles(carObj.root.position, 35, 0xff4500, 0.85, 0.65, 55);
      spawnParticles(carObj.root.position, 25, 0x222222, 0.55, 0.95, 75);
      showMessage('💥 車両が大破・爆発しました！');
    }
  }

  // 乗り降り＆強奪
  function toggleVehicle() {
    if (isDriving) {
      isDriving = false; currentCar.doorOpenTimer = 42;
      const exitOff = new THREE.Vector3(-2.2, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), currentCar.root.rotation.y);
      const px = currentCar.root.position.x + exitOff.x, pz = currentCar.root.position.z + exitOff.z;
      playerHuman.group.position.set(px, getTerrainHeight(px, pz), pz);
      playerHuman.group.rotation.y = currentCar.root.rotation.y;
      playerHuman.group.visible = true;
      document.getElementById('statusText').innerText = 'ON FOOT // 徒歩・武装';
    } else {
      let nearest = null, minDist = 6.5;
      for (const c of allCars) {
        const d = playerHuman.group.position.distanceTo(c.root.position);
        if (d < minDist) { minDist = d; nearest = c; }
      }
      if (nearest) {
        if (nearest.isDestroyed) { showMessage('大破した車両には乗れません'); return; }
        nearest.doorOpenTimer = 45;
        if (nearest.driver) {
          const npcH = nearest.driver; nearest.root.remove(npcH.group); scene.add(npcH.group);
          const ePos = new THREE.Vector3(-2.0, 0.4, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), nearest.root.rotation.y);
          npcH.group.position.copy(nearest.root.position).add(ePos); npcH.group.scale.setScalar(1);
          const tDir = new THREE.Vector3(-0.34, 0.24, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), nearest.root.rotation.y);
          thrownNpcs.push({ human: npcH, vel: tDir, life: 180 });
          nearest.driver = null; nearest.isNpc = false;
          showMessage(`${nearest.name} を乗っ取りました`);
        }
        currentCar = nearest; isDriving = true; playerHuman.group.visible = false;
        aimPitch = 0; aimYawOffset = 0;
        document.getElementById('statusText').innerText = `DRIVING // ${currentCar.name}`;
      }
    }
  }

  // 操作イベント
  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyF') toggleVehicle();
    if (e.code === 'Digit1') switchWeapon(1);
    if (e.code === 'Digit2') switchWeapon(2);
    if (e.code === 'Space') isFiring = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Space') isFiring = false; });
  window.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'BUTTON') isFiring = true; });
  window.addEventListener('mouseup', () => isFiring = false);

  document.getElementById('actionBtn').addEventListener('click', toggleVehicle);
  document.getElementById('weaponBtn').addEventListener('click', () => switchWeapon(currentWeapon === 1 ? 2 : 1));
  const sBtn = document.getElementById('shootBtn');
  sBtn.addEventListener('mousedown', () => isFiring = true); sBtn.addEventListener('mouseup', () => isFiring = false);
  sBtn.addEventListener('touchstart', (e) => { e.preventDefault(); isFiring = true; }); sBtn.addEventListener('touchend', () => isFiring = false);

  const bindBtn = (id, code) => {
    const b = document.getElementById(id);
    b.addEventListener('mousedown', () => keys[code] = true); b.addEventListener('mouseup', () => keys[code] = false); b.addEventListener('mouseleave', () => keys[code] = false);
    b.addEventListener('touchstart', (e) => { e.preventDefault(); keys[code] = true; }); b.addEventListener('touchend', () => keys[code] = false);
  };
  bindBtn('up', 'ArrowUp'); bindBtn('down', 'ArrowDown'); bindBtn('left', 'ArrowLeft'); bindBtn('right', 'ArrowRight');

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ミニマップ
  const mCtx = document.getElementById('minimap').getContext('2d');
  const mapScale = 156 / worldSize;
  function drawMinimap() {
    mCtx.clearRect(0, 0, 156, 156);
    mCtx.fillStyle = '#2d6a4f'; mCtx.fillRect(0, 0, 156, 48);
    mCtx.fillStyle = '#0077b6'; mCtx.fillRect(0, 114, 156, 42);
    mCtx.strokeStyle = '#adb5bd'; mCtx.lineWidth = 1.8;
    roadZ.forEach(z => { const pz = (z + worldSize / 2) * mapScale; mCtx.beginPath(); mCtx.moveTo(22, pz); mCtx.lineTo(134, pz); mCtx.stroke(); });
    roadX.forEach(x => { const px = (x + worldSize / 2) * mapScale; mCtx.beginPath(); mCtx.moveTo(px, 48); mCtx.lineTo(px, 108); mCtx.stroke(); });
    mCtx.fillStyle = '#4cc9f0';
    allCars.forEach(c => { if (c !== currentCar) mCtx.fillRect((c.root.position.x + worldSize / 2) * mapScale - 1.5, (c.root.position.z + worldSize / 2) * mapScale - 1.5, 3, 3); });
    const tObj = isDriving ? currentCar.root : playerHuman.group;
    mCtx.fillStyle = '#ff2a5f'; mCtx.beginPath(); mCtx.arc((tObj.position.x + worldSize / 2) * mapScale, (tObj.position.z + worldSize / 2) * mapScale, 4, 0, Math.PI * 2); mCtx.fill();
  }

  const hpBar = document.getElementById('hpBar'), speedDisplay = document.getElementById('speedometer');
  let walkCycle = 0, time = 0;

  function animate() {
    requestAnimationFrame(animate);
    time += 0.03;

    const oPos = oceanGeo.attributes.position;
    for (let i = 0; i < oPos.count; i++) oPos.setZ(i, Math.sin(oPos.getX(i) * 0.05 + time) * 0.4 + Math.cos(oPos.getY(i) * 0.08 + time) * 0.4);
    oPos.needsUpdate = true;

    if (msgTimer > 0 && --msgTimer === 0) msgBanner.style.opacity = '0';
    if (fireCooldown > 0) fireCooldown--;
    if (isFiring) shootGun();

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i]; b.mesh.position.add(b.vel); b.life--;
      let hit = false;
      for (const c of allCars) {
        if (isDriving && c === currentCar) continue;
        if (Math.abs(b.mesh.position.x - c.root.position.x) < 1.5 && Math.abs(b.mesh.position.z - c.root.position.z) < 2.6 && b.mesh.position.y < c.root.position.y + 2.0) {
          spawnParticles(b.mesh.position, 8, 0xffaa00, 0.35, 0.1, 20); damageCar(c, b.damage); hit = true; break;
        }
      }
      if (!hit) {
        for (const p of pedestrians) {
          if (!p.isDown && b.mesh.position.distanceTo(p.human.group.position.clone().add(new THREE.Vector3(0, 1, 0))) < 0.85) {
            p.isDown = true; p.vel.copy(b.vel).normalize().multiplyScalar(0.25); p.vel.y = 0.18;
            spawnParticles(b.mesh.position, 6, 0xd90429, 0.25, 0.1, 20); hit = true; break;
          }
        }
      }
      if (!hit && checkBuildingCollision(b.mesh.position.x, b.mesh.position.z, 0.2)) {
        spawnParticles(b.mesh.position, 6, 0xffe600, 0.3, 0.09, 18); hit = true;
      }
      if (hit || b.life <= 0) { scene.remove(b.mesh); bullets.splice(i, 1); }
    }

    allCars.forEach(c => {
      if (c.isDestroyed && Math.random() > 0.35) {
        spawnParticles(c.root.position.clone().add(new THREE.Vector3(0, 1.0, 0)), 1, 0xff5500, 0.16, 0.45, 25);
        spawnParticles(c.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 1, 0x222222, 0.18, 0.65, 40);
      }
    });

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.mesh.position.add(p.vel); p.life--;
      p.mesh.material.opacity = (p.life / p.maxLife) * 0.9; p.mesh.scale.multiplyScalar(1.02);
      if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); }
    }

    for (let i = thrownNpcs.length - 1; i >= 0; i--) {
      const t = thrownNpcs[i]; t.human.group.position.add(t.vel); t.vel.y -= 0.015;
      const gy = getTerrainHeight(t.human.group.position.x, t.human.group.position.z);
      if (t.human.group.position.y <= gy) { t.human.group.position.y = gy; t.vel.set(0, 0, 0); t.human.group.rotation.z = Math.PI / 2; }
      if (--t.life <= 0) { scene.remove(t.human.group); thrownNpcs.splice(i, 1); }
    }

    pedestrians.forEach(p => {
      if (!p.isDown) {
        p.phase += 0.18; const sw = Math.sin(p.phase) * 0.5;
        p.human.legL.hip.rotation.x = sw; p.human.legR.hip.rotation.x = -sw;
        p.human.legL.knee.rotation.x = Math.max(0, -sw * 0.8); p.human.legR.knee.rotation.x = Math.max(0, sw * 0.8);
        p.human.armL.shoulder.rotation.x = -sw * 0.7; p.human.armR.shoulder.rotation.x = sw * 0.7;
        p.human.group.position.z -= Math.cos(p.human.group.rotation.y) * p.speed;
        if (p.human.group.position.z > 400) p.human.group.rotation.y = 0;
        if (p.human.group.position.z < -400) p.human.group.rotation.y = Math.PI;
      } else {
        p.human.group.position.add(p.vel); p.vel.y -= 0.015;
        if (p.human.group.position.y <= 0.25) { p.human.group.position.y = 0.25; p.vel.set(0, 0, 0); p.human.group.rotation.x = -Math.PI / 2; }
      }
    });

    if (isDriving) {
      if (!currentCar.isDestroyed) {
        if (keys['KeyW'] || keys['ArrowUp']) currentCar.speed += currentCar.maxSpeed;
        if (keys['KeyS'] || keys['ArrowDown']) currentCar.speed -= currentCar.maxSpeed * 0.8;
      }
      currentCar.speed *= 0.94;

      let targetSteer = 0;
      if (keys['KeyA'] || keys['ArrowLeft']) targetSteer = 0.45;
      if (keys['KeyD'] || keys['ArrowRight']) targetSteer = -0.45;
      currentCar.steerAngle += (targetSteer - currentCar.steerAngle) * 0.18;

      if (currentCar.frontWheelPivots) currentCar.frontWheelPivots.forEach(p => { p.rotation.y = currentCar.steerAngle; });
      if (Math.abs(currentCar.speed) > 0.005) {
        const turnRate = currentCar.steerAngle * 0.095 * Math.min(1, Math.abs(currentCar.speed) * 4);
        currentCar.root.rotation.y += turnRate * Math.sign(currentCar.speed);
      }

      currentCar.mainBody.rotation.z = -currentCar.steerAngle * currentCar.speed * 0.18;
      currentCar.mainBody.rotation.x = currentCar.speed * 0.04;
      currentCar.wheels.forEach(w => { w.rotation.x += currentCar.speed * 2.2; });

      const nx = currentCar.root.position.x - Math.sin(currentCar.root.rotation.y) * currentCar.speed;
      const nz = currentCar.root.position.z - Math.cos(currentCar.root.rotation.y) * currentCar.speed;

      let hit = checkBuildingCollision(nx, nz, 1.8);
      for (const other of allCars) {
        if (other !== currentCar) {
          const dx = nx - other.root.position.x, dz = nz - other.root.position.z;
          if (Math.abs(dx) < 2.3 && Math.abs(dz) < 4.4) {
            hit = true; other.root.position.x -= dx * 0.4; other.root.position.z -= dz * 0.4;
            if (Math.abs(currentCar.speed) > 0.25) damageCar(other, Math.abs(currentCar.speed) * 45);
          }
        }
      }
      if (nz > 510) damageCar(currentCar, 1.5);

      if (!hit && Math.abs(nx) < 1140 && nz > -1140 && nz < 900) {
        currentCar.root.position.x = nx; currentCar.root.position.z = nz;
        currentCar.root.position.y += (getTerrainHeight(nx, nz) - currentCar.root.position.y) * 0.25;
      } else if (hit) {
        if (Math.abs(currentCar.speed) > 0.2) damageCar(currentCar, Math.abs(currentCar.speed) * 35);
        currentCar.speed = -currentCar.speed * 0.4;
      }

      hpBar.style.width = (currentCar.hp / currentCar.maxHp * 100) + '%';
      hpBar.style.background = currentCar.hp > currentCar.maxHp * 0.5 ? '#2ecc71' : currentCar.hp > currentCar.maxHp * 0.25 ? '#f39c12' : '#e74c3c';
      speedDisplay.innerText = `${Math.round(Math.abs(currentCar.speed) * 150)} KM/H`;

      const camOff = new THREE.Vector3(0, 4.4, 9.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), currentCar.root.rotation.y);
      camera.position.copy(currentCar.root.position).add(camOff);
      camera.lookAt(currentCar.root.position.x, currentCar.root.position.y + 1.4, currentCar.root.position.z);

    } else {
      let move = 0;
      if (keys['KeyW'] || keys['ArrowUp']) move = 0.28;
      if (keys['KeyS'] || keys['ArrowDown']) move = -0.2;
      if (keys['KeyA'] || keys['ArrowLeft']) playerHuman.group.rotation.y += 0.055;
      if (keys['KeyD'] || keys['ArrowRight']) playerHuman.group.rotation.y -= 0.055;

      if (move !== 0) {
        walkCycle += 0.28; const sw = Math.sin(walkCycle) * 0.65;
        playerHuman.legL.hip.rotation.x = sw; playerHuman.legR.hip.rotation.x = -sw;
        playerHuman.legL.knee.rotation.x = Math.max(0, -sw * 0.9); playerHuman.legR.knee.rotation.x = Math.max(0, sw * 0.9);
        playerHuman.armL.shoulder.rotation.x = -sw * 0.8;
        if (!isFiring) playerHuman.armR.shoulder.rotation.x = sw * 0.8;

        const px = playerHuman.group.position.x - Math.sin(playerHuman.group.rotation.y) * move;
        const pz = playerHuman.group.position.z - Math.cos(playerHuman.group.rotation.y) * move;

        let blocked = checkBuildingCollision(px, pz, 0.55);
        for (const c of allCars) {
          if (Math.abs(px - c.root.position.x) < 1.3 && Math.abs(pz - c.root.position.z) < 2.4) { blocked = true; break; }
        }
        if (!blocked && Math.abs(px) < 1140 && pz > -1140 && pz < 900) {
          playerHuman.group.position.set(px, getTerrainHeight(px, pz) + Math.abs(Math.cos(walkCycle)) * 0.05, pz);
        }
      } else {
        playerHuman.legL.hip.rotation.x = 0; playerHuman.legR.hip.rotation.x = 0;
        playerHuman.legL.knee.rotation.x = 0; playerHuman.legR.knee.rotation.x = 0;
        playerHuman.armL.shoulder.rotation.x = 0;
        if (!isFiring) playerHuman.armR.shoulder.rotation.x = 0;
      }

      speedDisplay.innerText = 'ON FOOT // ARMED';
      const totalYaw = playerHuman.group.rotation.y + aimYawOffset;
      const camOff = new THREE.Vector3(0.75, 2.2 - aimPitch * 1.2, 4.0).applyAxisAngle(new THREE.Vector3(0, 1, 0), totalYaw);
      camera.position.copy(playerHuman.group.position).add(camOff);
      const lookTarget = new THREE.Vector3(-Math.sin(totalYaw) * 12, 1.5 + Math.sin(aimPitch) * 12, -Math.cos(totalYaw) * 12).add(playerHuman.group.position);
      camera.lookAt(lookTarget);
    }

    allCars.forEach(c => {
      if (c.isNpc && !c.isDestroyed) {
        const dist = c.root.position.distanceTo(isDriving ? currentCar.root.position : playerHuman.group.position);
        const s = dist < 13 ? 0 : c.baseSpeed;
        c.wheels.forEach(w => w.rotation.x += s * 2.2);
        c.root.position.x -= Math.sin(c.root.rotation.y) * s; c.root.position.z -= Math.cos(c.root.rotation.y) * s;
        if (c.root.position.x > 800) c.root.position.x = -800; if (c.root.position.x < -800) c.root.position.x = 800;
        if (c.root.position.z > 400) c.root.position.z = -400; if (c.root.position.z < -400) c.root.position.z = 400;
      }
    });

    drawMinimap();
    renderer.render(scene, camera);
  }
  animate();
} catch (err) {
  const box = document.getElementById('error-box');
  box.style.display = 'block';
  box.innerHTML = '<b>エラー:</b><br>' + err.message;
}
