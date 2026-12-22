import * as THREE from './three.module.js';

try {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xd88c7a, 0.0015);

  const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 1500);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.appendChild(renderer.domElement);

  // 夕暮れグラデーション空
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 16; skyCanvas.height = 128;
  const sCtx = skyCanvas.getContext('2d');
  const grad = sCtx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#14213d'); grad.addColorStop(0.5, '#3d5a80');
  grad.addColorStop(0.8, '#e07a5f'); grad.addColorStop(1, '#f4a261');
  sCtx.fillStyle = grad; sCtx.fillRect(0, 0, 16, 128);
  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(950, 24, 12),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyCanvas), side: THREE.BackSide, fog: false })
  ));

  scene.add(new THREE.HemisphereLight(0xffd6a5, 0x2b2d42, 0.9));
  const sunLight = new THREE.DirectionalLight(0xffb703, 1.5);
  sunLight.position.set(-200, 180, 220);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -250; sunLight.shadow.camera.right = 250;
  sunLight.shadow.camera.top = 250; sunLight.shadow.camera.bottom = -250;
  scene.add(sunLight);

  // 起伏のある地形（山・都市・砂浜）
  const worldSize = 1200;
  function getTerrainHeight(x, z) {
    if (z > -210 && z < 220 && Math.abs(x) < 460) return 0;
    if (z >= 220) return Math.max(-6, -(z - 220) * 0.045);
    const factor = Math.min(1, Math.max(0, -210 - z, Math.abs(x) - 460) / 180);
    const h = Math.sin(x * 0.008) * Math.cos(z * 0.008) * 68 + Math.sin(x * 0.02 + 1.5) * Math.sin(z * 0.018) * 28 + 46;
    return Math.max(0, h * factor);
  }

  const terrainGeo = new THREE.PlaneGeometry(worldSize, worldSize, 120, 120);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = [];
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i), vz = posAttr.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    posAttr.setY(i, vy);
    const c = new THREE.Color(vz >= 220 ? 0xd4a373 : vy > 45 ? 0x6c757d : vy > 3 ? 0x3a5a40 : 0x5c636a);
    colors.push(c.r, c.g, c.b);
  }
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // 波打つ海
  const oceanGeo = new THREE.PlaneGeometry(worldSize, 450, 40, 20);
  const ocean = new THREE.Mesh(oceanGeo, new THREE.MeshStandardMaterial({ color: 0x0a365c, roughness: 0.15, metalness: 0.85, transparent: true, opacity: 0.9 }));
  ocean.rotation.x = -Math.PI / 2; ocean.position.set(0, -1.2, 460);
  scene.add(ocean);

  // 道路網
  const roadCoords = [-360, -240, -120, 0, 120, 240, 360];
  const roadZCoords = [-180, -60, 60, 180];
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.8 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf4b400 });

  roadZCoords.forEach(z => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(880, 16), roadMat);
    r.rotation.x = -Math.PI / 2; r.position.set(0, 0.04, z); r.receiveShadow = true;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(880, 0.25), lineMat);
    l.rotation.x = -Math.PI / 2; l.position.set(0, 0.05, z);
    scene.add(r, l);
  });
  roadCoords.forEach(x => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(16, 440), roadMat);
    r.rotation.x = -Math.PI / 2; r.position.set(x, 0.045, 0); r.receiveShadow = true;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 440), lineMat);
    l.rotation.x = -Math.PI / 2; l.position.set(x, 0.055, 0);
    scene.add(r, l);
  });

  // ガラスビルテクスチャ
  function makeGlassTex(bg, win) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const ctx = c.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 64, 128);
    for (let y = 4; y < 124; y += 10) {
      for (let x = 4; x < 60; x += 10) {
        ctx.fillStyle = Math.random() > 0.3 ? win : '#1b2631';
        ctx.fillRect(x, y, 7, 7);
      }
    }
    return new THREE.CanvasTexture(c);
  }
  const tex1 = makeGlassTex('#1f2833', '#ffd166'), tex2 = makeGlassTex('#2b3a4a', '#85c1e9');
  const buildings = [];

  // ヤシの木＆高層ビル配置
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, side: THREE.DoubleSide });
  function addPalm(x, z) {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 9, 6), trunkMat);
    t.position.y = 4.5; t.castShadow = true; g.add(t);
    for (let i = 0; i < 6; i++) {
      const lf = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3.8, 4), leafMat);
      lf.scale.set(1, 1, 0.15); lf.position.set(0, 8.8, 0);
      lf.rotation.set(Math.PI / 2.3, (i * Math.PI) / 3, 0);
      lf.translateZ(1.7); g.add(lf);
    }
    g.position.set(x, 0, z); scene.add(g);
  }

  for (let i = 0; i < roadCoords.length - 1; i++) {
    for (let j = 0; j < roadZCoords.length - 1; j++) {
      const cx = (roadCoords[i] + roadCoords[i + 1]) / 2;
      const cz = (roadZCoords[j] + roadZCoords[j + 1]) / 2;
      const sw = new THREE.Mesh(new THREE.BoxGeometry(102, 0.24, 102), new THREE.MeshStandardMaterial({ color: 0x8d99ae }));
      sw.position.set(cx, 0.12, cz); sw.receiveShadow = true; scene.add(sw);
      addPalm(cx - 46, cz - 46); addPalm(cx + 46, cz + 46);

      [[-24, 0], [24, 0]].forEach(([ox, oz], idx) => {
        const w = 28 + Math.random() * 8, d = 58 + Math.random() * 14, h = 35 + Math.random() * 80;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: (i + idx) % 2 === 0 ? tex1 : tex2, metalness: 0.6, roughness: 0.2 }));
        b.position.set(cx + ox, h / 2 + 0.2, cz + oz); b.castShadow = true; b.receiveShadow = true; scene.add(b);
        buildings.push({ x: cx + ox, z: cz + oz, halfW: w / 2 + 1.3, halfD: d / 2 + 2.3 });
      });
    }
  }

  // リアル人間モデル（銃装備対応）
  function createHuman(shirtColor, hasGun = false) {
    const root = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0xf1c29b });
    const shirt = new THREE.MeshStandardMaterial({ color: shirtColor });
    const pants = new THREE.MeshStandardMaterial({ color: 0x1d2d44 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x1c140d });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.62, 10), shirt);
    torso.scale.set(1.25, 1, 0.75); torso.position.y = 1.12; torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), skin);
    head.position.y = 1.66; head.castShadow = true;
    const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hair);
    hairMesh.position.set(0, 1.68, 0.02); hairMesh.rotation.x = -0.15;
    root.add(torso, head, hairMesh);

    const makeLimb = (x, y, h, mat) => {
      const p = new THREE.Group(); p.position.set(x, y, 0);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, h, 8), mat);
      m.position.y = -h / 2; m.castShadow = true; p.add(m); root.add(p); return p;
    };
    const armL = makeLimb(-0.31, 1.38, 0.56, skin);
    const armR = makeLimb(0.31, 1.38, 0.56, skin);
    const legL = makeLimb(-0.13, 0.82, 0.76, pants);
    const legR = makeLimb(0.13, 0.82, 0.76, pants);

    let pistolMesh = null, rifleMesh = null, muzzleFlash = null;
    if (hasGun) {
      const gMat = new THREE.MeshStandardMaterial({ color: 0x181818, metalness: 0.8 });
      pistolMesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.28), gMat);
      pistolMesh.position.set(0, -0.54, -0.14);
      rifleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.65), gMat);
      rifleMesh.position.set(0, -0.54, -0.25); rifleMesh.visible = false;
      muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffcc00 }));
      muzzleFlash.position.set(0, -0.54, -0.48); muzzleFlash.visible = false;
      armR.add(pistolMesh, rifleMesh, muzzleFlash);
    }
    return { group: root, armL, armR, legL, legR, pistolMesh, rifleMesh, muzzleFlash };
  }

  const playerHuman = createHuman(0xc0392b, true);
  playerHuman.group.visible = false;
  scene.add(playerHuman.group);

  // 歩行者NPC
  const pedestrians = [];
  const shirtCols = [0x2980b9, 0x27ae60, 0xf39c12, 0x8e44ad, 0xe67e22];
  for (let i = 0; i < 16; i++) {
    const ped = createHuman(shirtCols[i % shirtCols.length], false);
    ped.group.position.set(roadCoords[i % roadCoords.length] + (Math.random() > 0.5 ? 10.5 : -10.5), 0.25, (Math.random() - 0.5) * 340);
    ped.group.rotation.y = Math.random() > 0.5 ? 0 : Math.PI;
    scene.add(ped.group);
    pedestrians.push({ human: ped, speed: 0.05 + Math.random() * 0.03, phase: Math.random() * 10, isDown: false, vel: new THREE.Vector3() });
  }

  // 流線型スーパーカー造形
  const allCars = [];
  function createStreamlinedCar(colorHex, x, z, rotY, hasDriver = false, name = 'GTクーペ') {
    const root = new THREE.Group();
    root.position.set(x, 0, z); root.rotation.y = rotY;

    const paintMat = new THREE.MeshPhysicalMaterial({ color: colorHex, metalness: 0.78, roughness: 0.16, clearcoat: 1.0 });
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x16181c, metalness: 0.5, roughness: 0.4 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0b1219, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.85 });

    const shape = new THREE.Shape();
    shape.moveTo(-2.35, 0.32); shape.lineTo(-2.35, 0.58);
    shape.quadraticCurveTo(-1.8, 0.76, -0.95, 0.84);
    shape.lineTo(-0.25, 1.32);
    shape.quadraticCurveTo(0.35, 1.38, 1.15, 1.26);
    shape.lineTo(1.85, 0.92); shape.lineTo(2.32, 0.86); shape.lineTo(2.32, 0.32);
    shape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(shape, { steps: 1, depth: 1.88, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 2 });
    bodyGeo.center(); bodyGeo.rotateY(Math.PI / 2);
    const mainBody = new THREE.Mesh(bodyGeo, paintMat);
    mainBody.position.y = 0.78; mainBody.castShadow = true;

    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.44, 1.95), glassMat);
    cabinGlass.position.set(0, 1.08, 0.12);
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.08, 4.75), carbonMat);
    splitter.position.set(0, 0.28, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.07, 0.36), carbonMat);
    wing.position.set(0, 1.24, 2.15);

    const doorPivotL = new THREE.Group();
    doorPivotL.position.set(-1.04, 0.65, -0.58);
    const doorMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 1.32), paintMat);
    doorMeshL.position.set(0, 0, 0.66);
    doorPivotL.add(doorMeshL);

    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.12), new THREE.MeshBasicMaterial({ color: 0xeef9ff }));
    hlL.position.set(-0.72, 0.62, -2.42);
    const hlR = hlL.clone(); hlR.position.x = 0.72;
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.09, 0.1), new THREE.MeshBasicMaterial({ color: 0xff1111 }));
    tl.position.set(0, 0.82, 2.41);

    root.add(mainBody, cabinGlass, splitter, wing, doorPivotL, hlL, hlR, tl);

    const wheels = [];
    const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 18);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x151515 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d3d4, metalness: 0.9 });
    [[-1.08, 0.42, -1.42], [1.08, 0.42, -1.42], [-1.08, 0.42, 1.42], [1.08, 0.42, 1.42]].forEach(p => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat); tire.rotation.z = Math.PI / 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.07), rimMat);
      wg.add(tire, spoke); wg.position.set(...p); root.add(wg); wheels.push(wg);
    });

    let driver = null;
    if (hasDriver) {
      driver = createHuman(Math.random() * 0xffffff, false);
      driver.group.position.set(-0.42, 0.25, 0.12);
      driver.group.scale.setScalar(0.84);
      root.add(driver.group);
    }

    scene.add(root);
    const data = { root, mainBody, wheels, doorPivotL, paintMat, driver, isNpc: hasDriver, name, speed: 0, hp: 100, isDestroyed: false, doorOpenTimer: 0, baseSpeed: 0.28 + Math.random() * 0.14 };
    allCars.push(data);
    return data;
  }

  let currentCar = createStreamlinedCar(0xd90429, 0, 60, 0, false, 'カスタムGTクーペ');
  let isDriving = true;

  const npcSpecs = [{ c: 0x1d3557, n: 'ネイビーGT' }, { c: 0xf1faee, n: 'ホワイトクーペ' }, { c: 0x495057, n: 'ガンメタGT' }, { c: 0xffb703, n: 'イエロースポーツ' }];
  for (let i = 0; i < 20; i++) {
    const sp = npcSpecs[i % npcSpecs.length], isH = i % 2 === 0, dir = Math.random() > 0.5 ? 1 : -1;
    if (isH) createStreamlinedCar(sp.c, (Math.random() - 0.5) * 700, roadZCoords[i % roadZCoords.length] + (dir === 1 ? 3.6 : -3.6), dir === 1 ? -Math.PI / 2 : Math.PI / 2, true, sp.n);
    else createStreamlinedCar(sp.c, roadCoords[i % roadCoords.length] + (dir === 1 ? -3.6 : 3.6), (Math.random() - 0.5) * 360, dir === 1 ? Math.PI : 0, true, sp.n);
  }

  // 銃撃＆パーティクルシステム
  const bullets = [], particles = [], thrownNpcs = [];
  let currentWeapon = 1, isFiring = false, fireCooldown = 0, msgTimer = 0;
  const msgBanner = document.getElementById('msgBanner');

  function showMessage(text) {
    msgBanner.innerText = text; msgBanner.style.opacity = '1'; msgTimer = 120;
  }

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
      const m = new THREE.Mesh(geo, mat.clone()); m.position.copy(pos);
      scene.add(m);
      particles.push({ mesh: m, vel: new THREE.Vector3((Math.random() - 0.5) * spd, Math.random() * spd * 0.8 + 0.08, (Math.random() - 0.5) * spd), life, maxLife: life });
    }
  }

  function shootGun() {
    if (fireCooldown > 0) return;
    fireCooldown = currentWeapon === 1 ? 15 : 6;
    const origin = new THREE.Vector3();
    let yaw = isDriving ? currentCar.root.rotation.y : playerHuman.group.rotation.y;

    if (isDriving) {
      origin.copy(currentCar.root.position).add(new THREE.Vector3(-1.2, 1.1, -0.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
    } else {
      playerHuman.armR.rotation.x = Math.PI / 2;
      playerHuman.muzzleFlash.visible = true;
      setTimeout(() => { if (playerHuman.muzzleFlash) playerHuman.muzzleFlash.visible = false; }, 50);
      origin.copy(playerHuman.group.position).add(new THREE.Vector3(0.32, 1.32, -0.65).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
    }

    const bm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe600 }));
    bm.position.copy(origin); scene.add(bm);
    const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
    if (currentWeapon === 2) { dir.x += (Math.random() - 0.5) * 0.04; dir.z += (Math.random() - 0.5) * 0.04; }
    bullets.push({ mesh: bm, vel: dir.multiplyScalar(3.2), damage: currentWeapon === 1 ? 20 : 13, life: 55 });
  }

  function damageCar(carObj, amount) {
    if (carObj.isDestroyed) return;
    carObj.hp = Math.max(0, carObj.hp - amount);
    carObj.mainBody.scale.z *= 0.97; carObj.mainBody.scale.y *= 0.985;
    if (carObj.hp <= 0) {
      carObj.isDestroyed = true; carObj.isNpc = false; carObj.speed = 0;
      carObj.paintMat.color.setHex(0x111111); carObj.root.position.y += 1.4;
      spawnParticles(carObj.root.position, 35, 0xff4500, 0.85, 0.65, 55);
      spawnParticles(carObj.root.position, 25, 0x222222, 0.55, 0.95, 75);
      showMessage('💥 車両が大破・爆発しました！');
    }
  }

  // 乗り降り＆強奪
  function toggleVehicle() {
    if (isDriving) {
      isDriving = false; currentCar.doorOpenTimer = 42;
      const exitOff = new THREE.Vector3(-2.1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), currentCar.root.rotation.y);
      playerHuman.group.position.copy(currentCar.root.position).add(exitOff);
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
        document.getElementById('statusText').innerText = `DRIVING // ${currentCar.name}`;
      }
    }
  }

  // 入力イベント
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

  const mCtx = document.getElementById('minimap').getContext('2d');
  const mapScale = 150 / worldSize;
  function drawMinimap() {
    mCtx.clearRect(0, 0, 150, 150);
    mCtx.fillStyle = '#2d6a4f'; mCtx.fillRect(0, 0, 150, 48);
    mCtx.fillStyle = '#0077b6'; mCtx.fillRect(0, 108, 150, 42);
    mCtx.strokeStyle = '#adb5bd'; mCtx.lineWidth = 2;
    roadZCoords.forEach(z => { const pz = (z + worldSize / 2) * mapScale; mCtx.beginPath(); mCtx.moveTo(16, pz); mCtx.lineTo(134, pz); mCtx.stroke(); });
    roadCoords.forEach(x => { const px = (x + worldSize / 2) * mapScale; mCtx.beginPath(); mCtx.moveTo(px, 48); mCtx.lineTo(px, 104); mCtx.stroke(); });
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

    // 弾丸更新
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i]; b.mesh.position.add(b.vel); b.life--;
      let hit = false;
      for (const c of allCars) {
        if (isDriving && c === currentCar) continue;
        if (Math.abs(b.mesh.position.x - c.root.position.x) < 1.4 && Math.abs(b.mesh.position.z - c.root.position.z) < 2.5 && b.mesh.position.y < c.root.position.y + 1.8) {
          spawnParticles(b.mesh.position, 8, 0xffaa00, 0.35, 0.1, 20); damageCar(c, b.damage); hit = true; break;
        }
      }
      if (!hit) {
        for (const p of pedestrians) {
          if (!p.isDown && b.mesh.position.distanceTo(p.human.group.position.clone().add(new THREE.Vector3(0, 1, 0))) < 0.8) {
            p.isDown = true; p.vel.copy(b.vel).normalize().multiplyScalar(0.25); p.vel.y = 0.18;
            spawnParticles(b.mesh.position, 6, 0xd90429, 0.25, 0.1, 20); hit = true; break;
          }
        }
      }
      if (!hit) {
        for (const bld of buildings) {
          if (Math.abs(b.mesh.position.x - bld.x) < bld.halfW && Math.abs(b.mesh.position.z - bld.z) < bld.halfD) {
            spawnParticles(b.mesh.position, 6, 0xffe600, 0.3, 0.09, 18); hit = true; break;
          }
        }
      }
      if (hit || b.life <= 0) { scene.remove(b.mesh); bullets.splice(i, 1); }
    }

    // 車エフェクト
    allCars.forEach(c => {
      if (c.doorOpenTimer > 0) { c.doorOpenTimer--; c.doorPivotL.rotation.y = Math.sin((c.doorOpenTimer / 45) * Math.PI) * 1.1; }
      else c.doorPivotL.rotation.y = 0;

      if (c.isDestroyed && Math.random() > 0.35) {
        spawnParticles(c.root.position.clone().add(new THREE.Vector3(0, 1.0, 0)), 1, 0xff5500, 0.16, 0.45, 25);
        spawnParticles(c.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 1, 0x222222, 0.18, 0.65, 40);
      } else if (c.hp < 40 && Math.random() > 0.6) {
        const sPos = new THREE.Vector3(0, 0.9, -1.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.root.rotation.y).add(c.root.position);
        spawnParticles(sPos, 1, 0x555555, 0.1, 0.35, 30);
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
        p.human.legL.rotation.x = sw; p.human.legR.rotation.x = -sw; p.human.armL.rotation.x = -sw * 0.7; p.human.armR.rotation.x = sw * 0.7;
        p.human.group.position.z -= Math.cos(p.human.group.rotation.y) * p.speed;
        if (p.human.group.position.z > 200) p.human.group.rotation.y = 0;
        if (p.human.group.position.z < -200) p.human.group.rotation.y = Math.PI;
      } else {
        p.human.group.position.add(p.vel); p.vel.y -= 0.015;
        if (p.human.group.position.y <= 0.25) { p.human.group.position.y = 0.25; p.vel.set(0, 0, 0); p.human.group.rotation.x = -Math.PI / 2; }
      }
    });

    if (isDriving) {
      if (!currentCar.isDestroyed) {
        if (keys['KeyW'] || keys['ArrowUp']) currentCar.speed += 0.042;
        if (keys['KeyS'] || keys['ArrowDown']) currentCar.speed -= 0.042;
      }
      currentCar.speed *= 0.96;
      if (Math.abs(currentCar.speed) > 0.01) {
        const turn = (keys['KeyA'] || keys['ArrowLeft']) ? 0.042 : (keys['KeyD'] || keys['ArrowRight']) ? -0.042 : 0;
        currentCar.root.rotation.y += turn * Math.sign(currentCar.speed);
      }
      currentCar.wheels.forEach(w => w.rotation.x -= currentCar.speed * 1.6);

      const nx = currentCar.root.position.x - Math.sin(currentCar.root.rotation.y) * currentCar.speed;
      const nz = currentCar.root.position.z - Math.cos(currentCar.root.rotation.y) * currentCar.speed;

      let hit = false;
      for (const b of buildings) if (Math.abs(nx - b.x) < b.halfW && Math.abs(nz - b.z) < b.halfD) { hit = true; break; }
      for (const other of allCars) {
        if (other !== currentCar) {
          const dx = nx - other.root.position.x, dz = nz - other.root.position.z;
          if (Math.abs(dx) < 2.3 && Math.abs(dz) < 4.2) {
            hit = true; other.root.position.x -= dx * 0.4; other.root.position.z -= dz * 0.4;
            if (Math.abs(currentCar.speed) > 0.25) damageCar(other, Math.abs(currentCar.speed) * 45);
          }
        }
      }
      if (nz > 265) damageCar(currentCar, 1.5);

      if (!hit && Math.abs(nx) < 570 && nz > -570 && nz < 460) {
        currentCar.root.position.x = nx; currentCar.root.position.z = nz;
        currentCar.root.position.y += (getTerrainHeight(nx, nz) - currentCar.root.position.y) * 0.25;
      } else if (hit) {
        if (Math.abs(currentCar.speed) > 0.2) damageCar(currentCar, Math.abs(currentCar.speed) * 35);
        currentCar.speed = -currentCar.speed * 0.45;
      }

      hpBar.style.width = currentCar.hp + '%';
      hpBar.style.background = currentCar.hp > 50 ? '#2ecc71' : currentCar.hp > 25 ? '#f39c12' : '#e74c3c';
      speedDisplay.innerText = `${Math.round(Math.abs(currentCar.speed) * 150)} KM/H`;

      const camOff = new THREE.Vector3(0, 4.2, 8.8).applyAxisAngle(new THREE.Vector3(0, 1, 0), currentCar.root.rotation.y);
      camera.position.copy(currentCar.root.position).add(camOff);
      camera.lookAt(currentCar.root.position.x, currentCar.root.position.y + 1.3, currentCar.root.position.z);
    } else {
      let move = 0;
      if (keys['KeyW'] || keys['ArrowUp']) move = 0.28;
      if (keys['KeyS'] || keys['ArrowDown']) move = -0.2;
      if (keys['KeyA'] || keys['ArrowLeft']) playerHuman.group.rotation.y += 0.055;
      if (keys['KeyD'] || keys['ArrowRight']) playerHuman.group.rotation.y -= 0.055;

      if (move !== 0) {
        walkCycle += 0.28; const sw = Math.sin(walkCycle) * 0.65;
        playerHuman.legL.rotation.x = sw; playerHuman.legR.rotation.x = -sw; playerHuman.armL.rotation.x = -sw * 0.8;
        if (!isFiring) playerHuman.armR.rotation.x = sw * 0.8;
        const px = playerHuman.group.position.x - Math.sin(playerHuman.group.rotation.y) * move;
        const pz = playerHuman.group.position.z - Math.cos(playerHuman.group.rotation.y) * move;
        playerHuman.group.position.set(px, getTerrainHeight(px, pz) + Math.abs(Math.cos(walkCycle)) * 0.06, pz);
      } else {
        playerHuman.legL.rotation.x = 0; playerHuman.legR.rotation.x = 0; playerHuman.armL.rotation.x = 0;
        if (!isFiring) playerHuman.armR.rotation.x = 0;
      }
      speedDisplay.innerText = 'ON FOOT // ARMED';
      const camOff = new THREE.Vector3(0.75, 2.3, 4.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), playerHuman.group.rotation.y);
      camera.position.copy(playerHuman.group.position).add(camOff);
      camera.lookAt(new THREE.Vector3(0, 1.5, -10).applyAxisAngle(new THREE.Vector3(0, 1, 0), playerHuman.group.rotation.y).add(playerHuman.group.position));
    }

    allCars.forEach(c => {
      if (c.isNpc && !c.isDestroyed) {
        const dist = c.root.position.distanceTo(isDriving ? currentCar.root.position : playerHuman.group.position);
        const s = dist < 12 ? 0 : c.baseSpeed;
        c.wheels.forEach(w => w.rotation.x -= s * 1.6);
        c.root.position.x -= Math.sin(c.root.rotation.y) * s; c.root.position.z -= Math.cos(c.root.rotation.y) * s;
        if (c.root.position.x > 440) c.root.position.x = -440; if (c.root.position.x < -440) c.root.position.x = 440;
        if (c.root.position.z > 220) c.root.position.z = -220; if (c.root.position.z < -220) c.root.position.z = 220;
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
