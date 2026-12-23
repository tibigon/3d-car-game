import * as THREE from './three.module.js';
import {
  worldSize, roadX, roadZ, repairZones, getTerrainHeight,
  buildEnvironment, createHuman, createCarObject
} from './world.js';

try {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xd88c7a, 0.00085);

  const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 2200);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  document.body.appendChild(renderer.domElement);

  const { buildings, oceanGeo } = buildEnvironment(scene);

  function checkBuildingCollision(x, z, margin) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (Math.abs(x - b.x) < b.halfW + margin && Math.abs(z - b.z) < b.halfD + margin) return true;
    }
    return false;
  }

  // 車両配置（car.glb / car2.glb / car3.glb）
  const allCars = [];
  function spawnCar(modelKey, x, z, rotY, hasDriver) {
    const c = createCarObject(scene, modelKey, x, z, rotY, hasDriver);
    allCars.push(c);
    return c;
  }

  let currentCar = spawnCar('car1', 0, 0, 0, false);
  let isDriving = true;
  let isFirstPerson = false;

  const modelKeys = ['car1', 'car2', 'car3'];
  for (let i = 0; i < 32; i++) {
    const isH = i % 2 === 0, dir = Math.random() > 0.5 ? 1 : -1;
    const mk = modelKeys[i % modelKeys.length];
    if (isH) spawnCar(mk, (Math.random() - 0.5) * 1400, roadZ[i % roadZ.length] + (dir === 1 ? 4.2 : -4.2), dir === 1 ? -Math.PI / 2 : Math.PI / 2, true);
    else spawnCar(mk, roadX[i % roadX.length] + (dir === 1 ? -4.2 : 4.2), (Math.random() - 0.5) * 700, dir === 1 ? Math.PI : 0, true);
  }

  // プレイヤー人間＆歩行者
  const playerHuman = createHuman(0xdc2626, 0x1e293b, true);
  playerHuman.group.visible = false;
  scene.add(playerHuman.group);

  const pedestrians = [];
  const shirtCols = [0x2563eb, 0x16a34a, 0xd97706, 0x9333ea, 0xe11d48];
  for (let i = 0; i < 24; i++) {
    const ped = createHuman(shirtCols[i % shirtCols.length], 0x334155, false);
    ped.group.position.set(roadX[i % roadX.length] + (Math.random() > 0.5 ? 11.5 : -11.5), 0.25, (Math.random() - 0.5) * 700);
    ped.group.rotation.y = Math.random() > 0.5 ? 0 : Math.PI;
    scene.add(ped.group);
    pedestrians.push({ human: ped, speed: 0.05 + Math.random() * 0.03, phase: Math.random() * 10, isDown: false, vel: new THREE.Vector3() });
  }

  // お金（$）＆メッセージ管理
  let money = 1500, msgTimer = 0;
  const moneyText = document.getElementById('moneyText');
  const msgBanner = document.getElementById('msgBanner');
  function addMoney(amount) {
    money = Math.max(0, money + amount);
    moneyText.innerText = `$ ${money.toLocaleString()}`;
  }
  function showMessage(text) {
    msgBanner.innerText = text; msgBanner.style.opacity = '1'; msgTimer = 130;
  }

  // エモートシステム（1: ダンス / 2: ガッツポーズ / 3: 手を振る）
  let emoteType = 0, emoteTimer = 0;
  function triggerEmote() {
    if (isDriving) {
      showMessage('車から降りるとエモートできます（Fキーで降車）');
      return;
    }
    emoteType = (emoteType % 3) + 1;
    emoteTimer = 240;
    const names = ['', '💃 ストリートダンス', '🙌 勝利のガッツポーズ', '👋 ウェーブ'];
    showMessage(`エモート発動: ${names[emoteType]}`);
  }

  // ジャイロ照準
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

  // 銃撃＆ロケットランチャー
  const bullets = [], particles = [], thrownNpcs = [];
  let currentWeapon = 1, isFiring = false, fireCooldown = 0;

  function switchWeapon(num) {
    currentWeapon = num;
    playerHuman.pistolMesh.visible = num === 1;
    playerHuman.rifleMesh.visible = num === 2;
    playerHuman.rpgMesh.visible = num === 3;
    const wNames = ['', 'WEAPON // 9mm ハンドガン', 'WEAPON // アサルトライフル', 'WEAPON // ロケットランチャー'];
    document.getElementById('weaponText').innerText = wNames[num];
  }

  function spawnParticles(pos, count, color, spd, size, life) {
    const geo = new THREE.SphereGeometry(size, 5, 5);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone()); m.position.copy(pos); scene.add(m);
      particles.push({ mesh: m, vel: new THREE.Vector3((Math.random() - 0.5) * spd, Math.random() * spd * 0.8 + 0.08, (Math.random() - 0.5) * spd), life, maxLife: life });
    }
  }

  function triggerRocketExplosion(pos) {
    spawnParticles(pos, 45, 0xff4500, 1.1, 0.85, 55);
    spawnParticles(pos, 30, 0x1e293b, 0.7, 1.2, 80);
    allCars.forEach(c => {
      if (isDriving && c === currentCar) return;
      if (c.root.position.distanceTo(pos) < 16) {
        damageCar(c, 150);
        const pushDir = c.root.position.clone().sub(pos).normalize();
        c.root.position.add(pushDir.multiplyScalar(2.5));
      }
    });
    pedestrians.forEach(p => {
      if (!p.isDown && p.human.group.position.distanceTo(pos) < 15) {
        p.isDown = true;
        const pushDir = p.human.group.position.clone().sub(pos).normalize();
        p.vel.set(pushDir.x * 0.45, 0.35, pushDir.z * 0.45);
        addMoney(50);
      }
    });
  }

  function shootGun() {
    if (fireCooldown > 0) return;
    emoteType = 0;
    fireCooldown = currentWeapon === 1 ? 15 : currentWeapon === 2 ? 6 : 45;

    const origin = new THREE.Vector3();
    const baseYaw = isDriving ? currentCar.root.rotation.y : playerHuman.group.rotation.y;
    const totalYaw = baseYaw + aimYawOffset;

    if (isDriving) {
      origin.copy(currentCar.root.position).add(new THREE.Vector3(-1.2, 1.15, -0.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), baseYaw));
    } else {
      playerHuman.armR.shoulder.rotation.x = Math.PI / 2 + aimPitch;
      playerHuman.muzzleFlash.visible = true;
      setTimeout(() => { if (playerHuman.muzzleFlash) playerHuman.muzzleFlash.visible = false; }, 55);
      origin.copy(playerHuman.group.position).add(new THREE.Vector3(0.3, 1.38, -0.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), totalYaw));
    }

    const isRpg = currentWeapon === 3;
    const bm = new THREE.Mesh(
      new THREE.SphereGeometry(isRpg ? 0.24 : 0.12, 8, 8),
      new THREE.MeshBasicMaterial({ color: isRpg ? 0xff4500 : 0xffe600 })
    );
    bm.position.copy(origin); scene.add(bm);

    const dir = new THREE.Vector3(-Math.sin(totalYaw) * Math.cos(aimPitch), Math.sin(aimPitch), -Math.cos(totalYaw) * Math.cos(aimPitch)).normalize();
    if (currentWeapon === 2) { dir.x += (Math.random() - 0.5) * 0.03; dir.z += (Math.random() - 0.5) * 0.03; }

    bullets.push({
      mesh: bm, vel: dir.multiplyScalar(isRpg ? 2.4 : 3.5),
      damage: currentWeapon === 1 ? 22 : currentWeapon === 2 ? 14 : 150,
      isRocket: isRpg, life: isRpg ? 90 : 65
    });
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
      addMoney(250);
      showMessage('💥 車両を爆破！ (+$250)');
    }
  }

  // 乗り降り＆強奪
  function toggleVehicle() {
    if (isDriving) {
      isDriving = false; isFirstPerson = false; currentCar.doorOpenTimer = 42;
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
        nearest.doorOpenTimer = 45; emoteType = 0;
        if (nearest.driver) {
          const npcH = nearest.driver; nearest.root.remove(npcH.group); scene.add(npcH.group);
          const ePos = new THREE.Vector3(-2.0, 0.4, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), nearest.root.rotation.y);
          npcH.group.position.copy(nearest.root.position).add(ePos); npcH.group.scale.setScalar(1);
          const tDir = new THREE.Vector3(-0.34, 0.24, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), nearest.root.rotation.y);
          thrownNpcs.push({ human: npcH, vel: tDir, life: 180 });
          nearest.driver = null; nearest.isNpc = false;
          showMessage(`${nearest.name} を強奪しました！`);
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
    if (e.code === 'KeyC' && isDriving) isFirstPerson = !isFirstPerson;
    if (e.code === 'KeyE') triggerEmote();
    if (e.code === 'Digit1') switchWeapon(1);
    if (e.code === 'Digit2') switchWeapon(2);
    if (e.code === 'Digit3') switchWeapon(3);
    if (e.code === 'Space') isFiring = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Space') isFiring = false; });
  window.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'BUTTON') isFiring = true; });
  window.addEventListener('mouseup', () => isFiring = false);

  document.getElementById('actionBtn').addEventListener('click', toggleVehicle);
  document.getElementById('camBtn').addEventListener('click', () => { if (isDriving) isFirstPerson = !isFirstPerson; });
  document.getElementById('emoteBtn').addEventListener('click', triggerEmote);
  document.getElementById('weaponBtn').addEventListener('click', () => switchWeapon((currentWeapon % 3) + 1));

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

    mCtx.fillStyle = '#22c55e';
    repairZones.forEach(rz => {
      mCtx.beginPath(); mCtx.arc((rz.x + worldSize / 2) * mapScale, (rz.z + worldSize / 2) * mapScale, 3.5, 0, Math.PI * 2); mCtx.fill();
    });

    mCtx.fillStyle = '#4cc9f0';
    allCars.forEach(c => { if (c !== currentCar) mCtx.fillRect((c.root.position.x + worldSize / 2) * mapScale - 1.5, (c.root.position.z + worldSize / 2) * mapScale - 1.5, 3, 3); });
    const tObj = isDriving ? currentCar.root : playerHuman.group;
    mCtx.fillStyle = '#ff2a5f'; mCtx.beginPath(); mCtx.arc((tObj.position.x + worldSize / 2) * mapScale, (tObj.position.z + worldSize / 2) * mapScale, 4, 0, Math.PI * 2); mCtx.fill();
  }

  const hpBar = document.getElementById('hpBar'), speedDisplay = document.getElementById('speedometer');
  let walkCycle = 0, time = 0, repairCooldown = 0;

  function animate() {
    requestAnimationFrame(animate);
    time += 0.03;
    if (repairCooldown > 0) repairCooldown--;

    const oPos = oceanGeo.attributes.position;
    for (let i = 0; i < oPos.count; i++) oPos.setZ(i, Math.sin(oPos.getX(i) * 0.05 + time) * 0.4 + Math.cos(oPos.getY(i) * 0.08 + time) * 0.4);
    oPos.needsUpdate = true;

    if (msgTimer > 0 && --msgTimer === 0) msgBanner.style.opacity = '0';
    if (fireCooldown > 0) fireCooldown--;
    if (isFiring) shootGun();

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i]; b.mesh.position.add(b.vel); b.life--;
      if (b.isRocket) spawnParticles(b.mesh.position, 1, 0x94a3b8, 0.08, 0.18, 18);

      let hit = false;
      for (const c of allCars) {
        if (isDriving && c === currentCar) continue;
        if (Math.abs(b.mesh.position.x - c.root.position.x) < 1.5 && Math.abs(b.mesh.position.z - c.root.position.z) < 2.6 && b.mesh.position.y < c.root.position.y + 2.0) {
          spawnParticles(b.mesh.position, 8, 0xffaa00, 0.35, 0.1, 20);
          if (!b.isRocket) damageCar(c, b.damage);
          hit = true; break;
        }
      }
      if (!hit) {
        for (const p of pedestrians) {
          if (!p.isDown && b.mesh.position.distanceTo(p.human.group.position.clone().add(new THREE.Vector3(0, 1, 0))) < 0.85) {
            p.isDown = true; p.vel.copy(b.vel).normalize().multiplyScalar(0.25); p.vel.y = 0.18;
            spawnParticles(b.mesh.position, 6, 0xd90429, 0.25, 0.1, 20);
            addMoney(50);
            hit = true; break;
          }
        }
      }
      if (!hit && checkBuildingCollision(b.mesh.position.x, b.mesh.position.z, 0.2)) {
        spawnParticles(b.mesh.position, 6, 0xffe600, 0.3, 0.09, 18); hit = true;
      }
      if (!hit && b.mesh.position.y <= 0.1) hit = true;

      if (hit || b.life <= 0) {
        if (b.isRocket) triggerRocketExplosion(b.mesh.position);
        scene.remove(b.mesh); bullets.splice(i, 1);
      }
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

      if (currentCar.steeringWheel) currentCar.steeringWheel.rotation.z = currentCar.steerAngle * 2.5;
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

      if (repairCooldown === 0 && currentCar.hp < currentCar.maxHp && money >= 100) {
        for (const rz of repairZones) {
          if (Math.hypot(currentCar.root.position.x - rz.x, currentCar.root.position.z - rz.z) < 4.2) {
            addMoney(-100);
            currentCar.hp = currentCar.maxHp;
            currentCar.mainBody.scale.set(1, 1, 1);
            repairCooldown = 180;
            spawnParticles(currentCar.root.position, 20, 0x22c55e, 0.4, 0.2, 30);
            showMessage('🔧 ガレージで車を完全修理しました！ (-$100)');
            break;
          }
        }
      }

      hpBar.style.width = (currentCar.hp / currentCar.maxHp * 100) + '%';
      hpBar.style.background = currentCar.hp > currentCar.maxHp * 0.5 ? '#2ecc71' : currentCar.hp > currentCar.maxHp * 0.25 ? '#f39c12' : '#e74c3c';
      speedDisplay.innerText = `${Math.round(Math.abs(currentCar.speed) * 150)} KM/H`;

      if (isFirstPerson) {
        const seatPos = new THREE.Vector3(-0.38, 1.32, -0.15).applyAxisAngle(new THREE.Vector3(0, 1, 0), currentCar.root.rotation.y);
        camera.position.copy(currentCar.root.position).add(seatPos);
        const lookAhead = new THREE.Vector3(-Math.sin(currentCar.root.rotation.y) * 15, 1.25, -Math.cos(currentCar.root.rotation.y) * 15).add(currentCar.root.position);
        camera.lookAt(lookAhead);
      } else {
        const camOff = new THREE.Vector3(0, 4.4, 9.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), currentCar.root.rotation.y);
        camera.position.copy(currentCar.root.position).add(camOff);
        camera.lookAt(currentCar.root.position.x, currentCar.root.position.y + 1.4, currentCar.root.position.z);
      }

    } else {
      let move = 0;
      if (keys['KeyW'] || keys['ArrowUp']) move = 0.28;
      if (keys['KeyS'] || keys['ArrowDown']) move = -0.2;
      if (keys['KeyA'] || keys['ArrowLeft']) playerHuman.group.rotation.y += 0.055;
      if (keys['KeyD'] || keys['ArrowRight']) playerHuman.group.rotation.y -= 0.055;

      if (move !== 0) {
        emoteType = 0;
        walkCycle += 0.28; const sw = Math.sin(walkCycle) * 0.65;
        playerHuman.bodyPivot.rotation.x = 0.08;
        playerHuman.legL.hip.rotation.x = sw; playerHuman.legR.hip.rotation.x = -sw;
        playerHuman.legL.knee.rotation.x = Math.max(0, -sw * 0.95); playerHuman.legR.knee.rotation.x = Math.max(0, sw * 0.95);
        playerHuman.armL.shoulder.rotation.x = -sw * 0.85;
        playerHuman.armL.elbow.rotation.x = 0.4;
        if (!isFiring) { playerHuman.armR.shoulder.rotation.x = sw * 0.85; playerHuman.armR.elbow.rotation.x = 0.4; }

        const px = playerHuman.group.position.x - Math.sin(playerHuman.group.rotation.y) * move;
        const pz = playerHuman.group.position.z - Math.cos(playerHuman.group.rotation.y) * move;

        let blocked = checkBuildingCollision(px, pz, 0.55);
        for (const c of allCars) {
          if (Math.abs(px - c.root.position.x) < 1.3 && Math.abs(pz - c.root.position.z) < 2.4) { blocked = true; break; }
        }
        if (!blocked && Math.abs(px) < 1140 && pz > -1140 && pz < 900) {
          playerHuman.group.position.set(px, getTerrainHeight(px, pz) + Math.abs(Math.cos(walkCycle)) * 0.05, pz);
        }
      } else if (emoteType > 0 && emoteTimer > 0) {
        emoteTimer--;
        if (emoteTimer === 0) emoteType = 0;
        const t = time * 4;
        if (emoteType === 1) {
          playerHuman.bodyPivot.position.y = Math.abs(Math.sin(t * 2)) * 0.08;
          playerHuman.bodyPivot.rotation.z = Math.sin(t) * 0.15;
          playerHuman.armL.shoulder.rotation.z = -1.2 + Math.sin(t * 2) * 0.5;
          playerHuman.armR.shoulder.rotation.z = 1.2 - Math.cos(t * 2) * 0.5;
          playerHuman.legL.hip.rotation.z = Math.sin(t) * 0.2;
          playerHuman.legR.hip.rotation.z = -Math.sin(t) * 0.2;
        } else if (emoteType === 2) {
          playerHuman.armL.shoulder.rotation.x = Math.PI * 0.85;
          playerHuman.armR.shoulder.rotation.x = Math.PI * 0.85;
          playerHuman.bodyPivot.position.y = Math.abs(Math.sin(t * 1.5)) * 0.06;
        } else {
          playerHuman.armR.shoulder.rotation.z = 2.4;
          playerHuman.armR.elbow.rotation.z = Math.sin(t * 3) * 0.5;
        }
      } else {
        playerHuman.bodyPivot.position.y = Math.sin(time * 1.5) * 0.015;
        playerHuman.bodyPivot.rotation.set(0, 0, 0);
        playerHuman.legL.hip.rotation.set(0, 0, 0); playerHuman.legR.hip.rotation.set(0, 0, 0);
        playerHuman.legL.knee.rotation.x = 0; playerHuman.legR.knee.rotation.x = 0;
        playerHuman.armL.shoulder.rotation.set(0, 0, 0); playerHuman.armL.elbow.rotation.set(0, 0, 0);
        if (!isFiring) { playerHuman.armR.shoulder.rotation.set(0, 0, 0); playerHuman.armR.elbow.rotation.set(0, 0, 0); }
      }

      speedDisplay.innerText = 'ON FOOT // ARMED';
      const totalYaw = playerHuman.group.rotation.y + aimYawOffset;
      if (emoteType > 0) {
        const frontOff = new THREE.Vector3(0, 1.8, -3.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), playerHuman.group.rotation.y);
        camera.position.copy(playerHuman.group.position).add(frontOff);
        camera.lookAt(playerHuman.group.position.x, playerHuman.group.position.y + 1.1, playerHuman.group.position.z);
      } else {
        const camOff = new THREE.Vector3(0.75, 2.2 - aimPitch * 1.2, 4.0).applyAxisAngle(new THREE.Vector3(0, 1, 0), totalYaw);
        camera.position.copy(playerHuman.group.position).add(camOff);
        const lookTarget = new THREE.Vector3(-Math.sin(totalYaw) * 12, 1.5 + Math.sin(aimPitch) * 12, -Math.cos(totalYaw) * 12).add(playerHuman.group.position);
        camera.lookAt(lookTarget);
      }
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
