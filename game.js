import * as THREE from './three.module.js';
import {
  worldSize, roadX, roadZ, repairZones, gunShopZone, bankZone, customShopZone,
  getTerrainHeight, buildEnvironment, createHuman, createCarObject
} from './world.js';
import { setupGameLogic } from './logic.js';

try {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xd88c7a, 0.00055);

  const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 3600);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  document.body.appendChild(renderer.domElement);

  const { buildings, oceanGeo } = buildEnvironment(scene);

  // 車両＆バイク配置（スタート地点にランボルギーニ、すぐ横にスーパースポーツバイクを配置）
  const allCars = [];
  function spawnCar(modelKey, x, z, rotY, hasDriver) {
    const c = createCarObject(scene, modelKey, x, z, rotY, hasDriver);
    allCars.push(c);
    return c;
  }

  spawnCar('car2', 0, 0, 0, false);       // スタート時の愛車：ランボルギーニ
  spawnCar('bike', 4.5, -2, 0, false);    // すぐ隣に停まっているスーパースポーツバイク

  const modelKeys = ['car1', 'car2', 'bike'];
  for (let i = 0; i < 55; i++) {
    const isH = i % 2 === 0, dir = Math.random() > 0.5 ? 1 : -1;
    const mk = modelKeys[i % modelKeys.length];
    if (isH) spawnCar(mk, (Math.random() - 0.5) * 3400, roadZ[i % roadZ.length] + (dir === 1 ? 4.2 : -4.2), dir === 1 ? -Math.PI / 2 : Math.PI / 2, true);
    else spawnCar(mk, roadX[i % roadX.length] + (dir === 1 ? -4.2 : 4.2), (Math.random() - 0.5) * 1800, dir === 1 ? Math.PI : 0, true);
  }

  const playerHuman = createHuman(0xdc2626, 0x1e293b, true);
  playerHuman.group.visible = false;
  scene.add(playerHuman.group);

  const pedestrians = [];
  const shirtCols = [0x2563eb, 0x16a34a, 0xd97706, 0x9333ea, 0xe11d48];
  for (let i = 0; i < 45; i++) {
    const ped = createHuman(shirtCols[i % shirtCols.length], 0x334155, false);
    ped.group.position.set(roadX[i % roadX.length] + (Math.random() > 0.5 ? 11.5 : -11.5), 0.25, (Math.random() - 0.5) * 1800);
    ped.group.rotation.y = Math.random() > 0.5 ? 0 : Math.PI;
    scene.add(ped.group);
    pedestrians.push({ human: ped, speed: 0.05 + Math.random() * 0.03, phase: Math.random() * 10, isDown: false, robbed: false, vel: new THREE.Vector3() });
  }

  const logic = setupGameLogic(scene, camera, renderer, buildings, allCars, playerHuman, pedestrians);
  const { state, addMoney, showMessage, checkBuildingCollision, spawnCashDrop, spawnParticles, shootGun, damageCar, shopModal, customModal, msgBanner } = logic;

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ミニマップ（SHOP・CUSTOM・BANKのラベル付き表示）
  const mCtx = document.getElementById('minimap').getContext('2d');
  const mapScale = 164 / worldSize;
  function drawMinimap() {
    mCtx.clearRect(0, 0, 164, 164);
    mCtx.fillStyle = '#2d6a4f'; mCtx.fillRect(0, 0, 164, 46);
    mCtx.fillStyle = '#0077b6'; mCtx.fillRect(0, 118, 164, 46);
    mCtx.strokeStyle = '#adb5bd'; mCtx.lineWidth = 1.4;
    roadZ.forEach(z => { const pz = (z + worldSize / 2) * mapScale; mCtx.beginPath(); mCtx.moveTo(18, pz); mCtx.lineTo(146, pz); mCtx.stroke(); });
    roadX.forEach(x => { const px = (x + worldSize / 2) * mapScale; mCtx.beginPath(); mCtx.moveTo(px, 46); mCtx.lineTo(px, 118); mCtx.stroke(); });

    mCtx.fillStyle = '#22c55e';
    repairZones.forEach(rz => { mCtx.beginPath(); mCtx.arc((rz.x + worldSize / 2) * mapScale, (rz.z + worldSize / 2) * mapScale, 3.0, 0, Math.PI * 2); mCtx.fill(); });

    const sx = (gunShopZone.x + worldSize / 2) * mapScale, sz = (gunShopZone.z + worldSize / 2) * mapScale;
    mCtx.fillStyle = '#facc15'; mCtx.beginPath(); mCtx.arc(sx, sz, 4.5, 0, Math.PI * 2); mCtx.fill();
    mCtx.font = 'bold 8px sans-serif'; mCtx.fillText('SHOP', sx - 12, sz - 5);

    const cx = (customShopZone.x + worldSize / 2) * mapScale, cz = (customShopZone.z + worldSize / 2) * mapScale;
    mCtx.fillStyle = '#38bdf8'; mCtx.beginPath(); mCtx.arc(cx, cz, 4.5, 0, Math.PI * 2); mCtx.fill();
    mCtx.fillText('MOD', cx - 10, cz - 5);

    const bx = (bankZone.x + worldSize / 2) * mapScale, bz = (bankZone.z + worldSize / 2) * mapScale;
    mCtx.fillStyle = '#c084fc'; mCtx.beginPath(); mCtx.arc(bx, bz, 4.5, 0, Math.PI * 2); mCtx.fill();
    mCtx.fillText('BANK', bx - 12, bz - 5);

    mCtx.fillStyle = '#4cc9f0';
    allCars.forEach(c => { if (c !== state.currentCar) mCtx.fillRect((c.root.position.x + worldSize / 2) * mapScale - 1.2, (c.root.position.z + worldSize / 2) * mapScale - 1.2, 2.4, 2.4); });
    const tObj = state.isDriving ? state.currentCar.root : playerHuman.group;
    mCtx.fillStyle = '#ff2a5f'; mCtx.beginPath(); mCtx.arc((tObj.position.x + worldSize / 2) * mapScale, (tObj.position.z + worldSize / 2) * mapScale, 3.8, 0, Math.PI * 2); mCtx.fill();
  }

  const hpBar = document.getElementById('hpBar'), speedDisplay = document.getElementById('speedometer');
  let walkCycle = 0, time = 0;

  function animate() {
    requestAnimationFrame(animate);
    time += 0.03;
    if (state.repairCooldown > 0) state.repairCooldown--;
    if (state.shopCooldown > 0) state.shopCooldown--;
    if (state.customCooldown > 0) state.customCooldown--;
    if (state.bankCooldown > 0) state.bankCooldown--;

    const oPos = oceanGeo.attributes.position;
    for (let i = 0; i < oPos.count; i++) oPos.setZ(i, Math.sin(oPos.getX(i) * 0.05 + time) * 0.4 + Math.cos(oPos.getY(i) * 0.08 + time) * 0.4);
    oPos.needsUpdate = true;

    if (state.msgTimer > 0 && --state.msgTimer === 0) msgBanner.style.opacity = '0';
    if (state.fireCooldown > 0) state.fireCooldown--;
    if (state.isFiring) shootGun();

    const pPos = state.isDriving ? state.currentCar.root.position : playerHuman.group.position;
    for (let i = state.cashDrops.length - 1; i >= 0; i--) {
      const cd = state.cashDrops[i];
      cd.mesh.rotation.y += 0.06;
      if (cd.mesh.position.distanceTo(pPos) < 3.4) {
        addMoney(cd.value);
        showMessage(`💵 現金を回収しました！ (+$${cd.value})`);
        scene.remove(cd.mesh);
        state.cashDrops.splice(i, 1);
      }
    }

    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i]; b.mesh.position.add(b.vel); b.life--;
      let hit = false;
      for (const c of allCars) {
        if (state.isDriving && c === state.currentCar) continue;
        if (Math.abs(b.mesh.position.x - c.root.position.x) < 1.5 && Math.abs(b.mesh.position.z - c.root.position.z) < 2.6 && b.mesh.position.y < c.root.position.y + 2.0) {
          spawnParticles(b.mesh.position, 8, 0xffaa00, 0.35, 0.1, 20);
          damageCar(c, b.damage);
          hit = true; break;
        }
      }
      if (!hit) {
        for (const p of pedestrians) {
          if (!p.isDown && b.mesh.position.distanceTo(p.human.group.position.clone().add(new THREE.Vector3(0, 1, 0))) < 0.85) {
            p.isDown = true; p.vel.copy(b.vel).normalize().multiplyScalar(0.25); p.vel.y = 0.18;
            spawnParticles(b.mesh.position, 6, 0xd90429, 0.25, 0.1, 20);
            spawnCashDrop(p.human.group.position, 150);
            hit = true; break;
          }
        }
      }
      if (!hit && checkBuildingCollision(b.mesh.position.x, b.mesh.position.z, 0.2)) {
        spawnParticles(b.mesh.position, 6, 0xffe600, 0.3, 0.09, 18); hit = true;
      }
      if (hit || b.life <= 0) { scene.remove(b.mesh); state.bullets.splice(i, 1); }
    }

    allCars.forEach(c => {
      if (c.isDestroyed && Math.random() > 0.35) {
        spawnParticles(c.root.position.clone().add(new THREE.Vector3(0, 1.0, 0)), 1, 0xff5500, 0.16, 0.45, 25);
        spawnParticles(c.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 1, 0x222222, 0.18, 0.65, 40);
      }
    });

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i]; p.mesh.position.add(p.vel); p.life--;
      p.mesh.material.opacity = (p.life / p.maxLife) * 0.9; p.mesh.scale.multiplyScalar(1.02);
      if (p.life <= 0) { scene.remove(p.mesh); state.particles.splice(i, 1); }
    }

    for (let i = state.thrownNpcs.length - 1; i >= 0; i--) {
      const t = state.thrownNpcs[i]; t.human.group.position.add(t.vel); t.vel.y -= 0.015;
      const gy = getTerrainHeight(t.human.group.position.x, t.human.group.position.z);
      if (t.human.group.position.y <= gy) { t.human.group.position.y = gy; t.vel.set(0, 0, 0); t.human.group.rotation.z = Math.PI / 2; }
      if (--t.life <= 0) { scene.remove(t.human.group); state.thrownNpcs.splice(i, 1); }
    }

    pedestrians.forEach(p => {
      if (!p.isDown) {
        if (!state.isDriving && !p.robbed && p.human.group.position.distanceTo(playerHuman.group.position) < 4.2) {
          p.robbed = true;
          p.human.armL.shoulder.rotation.x = Math.PI * 0.85;
          p.human.armR.shoulder.rotation.x = Math.PI * 0.85;
          spawnCashDrop(p.human.group.position, 200);
          showMessage('💰 歩行者を脅して現金を強奪しました！');
        }
        p.phase += 0.18; const sw = Math.sin(p.phase) * 0.5;
        p.human.legL.hip.rotation.x = sw; p.human.legR.hip.rotation.x = -sw;
        p.human.legL.knee.rotation.x = Math.max(0, -sw * 0.8); p.human.legR.knee.rotation.x = Math.max(0, sw * 0.8);
        if (!p.robbed) { p.human.armL.shoulder.rotation.x = -sw * 0.7; p.human.armR.shoulder.rotation.x = sw * 0.7; }
        p.human.group.position.z -= Math.cos(p.human.group.rotation.y) * p.speed;
        if (p.human.group.position.z > 850) p.human.group.rotation.y = 0;
        if (p.human.group.position.z < -850) p.human.group.rotation.y = Math.PI;
      } else {
        p.human.group.position.add(p.vel); p.vel.y -= 0.015;
        if (p.human.group.position.y <= 0.25) { p.human.group.position.y = 0.25; p.vel.set(0, 0, 0); p.human.group.rotation.x = -Math.PI / 2; }
      }
    });

    const car = state.currentCar;
    if (state.isDriving) {
      if (!car.isDestroyed && !state.customOpen) {
        const isShift = state.keys['ShiftLeft'] || state.keys['ShiftRight'];
        const nitroBoost = (car.hasNitro && isShift) ? 1.65 : 1.0;

        if (state.keys['KeyW'] || state.keys['ArrowUp']) car.speed += car.maxSpeed * nitroBoost;
        if (state.keys['KeyS'] || state.keys['ArrowDown']) car.speed -= car.maxSpeed * 0.8;

        // ニトロ炎パーティクル
        if (car.hasNitro && isShift && car.speed > 0.2) {
          const exhaustPos = new THREE.Vector3(0, 0.45, 1.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), car.root.rotation.y).add(car.root.position);
          spawnParticles(exhaustPos, 2, 0x38bdf8, 0.15, 0.16, 12);
        }
      }
      car.speed *= 0.94;

      let targetSteer = 0;
      if (state.keys['KeyA'] || state.keys['ArrowLeft']) targetSteer = 0.48;
      if (state.keys['KeyD'] || state.keys['ArrowRight']) targetSteer = -0.48;
      car.steerAngle += (targetSteer - car.steerAngle) * 0.18;

      if (car.steeringWheel) {
        if (car.isBike) car.steeringWheel.rotation.y = car.steerAngle * 0.9;
        else car.steeringWheel.rotation.z = car.steerAngle * 2.5;
      }
      if (car.frontWheelPivots) car.frontWheelPivots.forEach(p => { p.rotation.y = car.steerAngle; });

      if (Math.abs(car.speed) > 0.005) {
        const turnRate = car.steerAngle * (car.isBike ? 0.115 : 0.095) * Math.min(1, Math.abs(car.speed) * 4);
        car.root.rotation.y += turnRate * Math.sign(car.speed);
      }

      if (car.isBike) {
        // バイク特有の深いバンク（車体傾き）＋ Shiftキーでウイリー走行！
        const isWheelie = (state.keys['ShiftLeft'] || state.keys['ShiftRight']) && car.speed > 0.35;
        car.root.rotation.z += (car.steerAngle * car.speed * 0.65 - car.root.rotation.z) * 0.15;
        const targetPitch = isWheelie ? 0.48 : 0;
        car.root.rotation.x += (targetPitch - car.root.rotation.x) * 0.12;

        // ライダー前傾姿勢アニメーション
        playerHuman.bodyPivot.rotation.x = 0.48;
        playerHuman.armL.shoulder.rotation.set(Math.PI / 2.3, 0, 0.15);
        playerHuman.armR.shoulder.rotation.set(Math.PI / 2.3, 0, -0.15);
        playerHuman.legL.hip.rotation.set(0.7, 0, -0.2);
        playerHuman.legR.hip.rotation.set(0.7, 0, 0.2);
        playerHuman.legL.knee.rotation.x = -1.1;
        playerHuman.legR.knee.rotation.x = -1.1;
      } else {
        car.mainBody.rotation.z = -car.steerAngle * car.speed * 0.18;
        car.mainBody.rotation.x = car.speed * 0.04;
      }

      car.wheels.forEach(w => {
        if (w.isRotated90) w.mesh.rotation.z -= car.speed * 2.2;
        else w.mesh.rotation.x += car.speed * 2.2;
      });

      const nx = car.root.position.x - Math.sin(car.root.rotation.y) * car.speed;
      const nz = car.root.position.z - Math.cos(car.root.rotation.y) * car.speed;

      let hit = checkBuildingCollision(nx, nz, car.isBike ? 0.9 : 1.8);
      for (const other of allCars) {
        if (other !== car) {
          const dx = nx - other.root.position.x, dz = nz - other.root.position.z;
          if (Math.abs(dx) < 2.2 && Math.abs(dz) < 4.2) {
            hit = true; other.root.position.x -= dx * 0.4; other.root.position.z -= dz * 0.4;
            if (Math.abs(car.speed) > 0.25) damageCar(other, Math.abs(car.speed) * 45);
          }
        }
      }
      if (nz > 1100) damageCar(car, 1.5);

      if (!hit && Math.abs(nx) < 2200 && nz > -2200 && nz < 1800) {
        car.root.position.x = nx; car.root.position.z = nz;
        car.root.position.y += (getTerrainHeight(nx, nz) - car.root.position.y) * 0.25;
      } else if (hit) {
        if (Math.abs(car.speed) > 0.2) damageCar(car, Math.abs(car.speed) * 35);
        car.speed = -car.speed * 0.4;
      }

      // 水色の光の柱（カスタムガレージ）に入ったらバイク＆車両改造メニュー表示
      if (!state.customOpen && state.customCooldown === 0 && Math.hypot(car.root.position.x - customShopZone.x, car.root.position.z - customShopZone.z) < 4.2) {
        state.customOpen = true;
        car.speed = 0;
        if (document.pointerLockElement) document.exitPointerLock();
        customModal.style.display = 'block';
      }

      if (state.repairCooldown === 0 && car.hp < car.maxHp && state.money >= 100) {
        for (const rz of repairZones) {
          if (Math.hypot(car.root.position.x - rz.x, car.root.position.z - rz.z) < 4.2) {
            addMoney(-100); car.hp = car.maxHp; car.mainBody.scale.set(1, 1, 1);
            state.repairCooldown = 180; spawnParticles(car.root.position, 20, 0x22c55e, 0.4, 0.2, 30);
            showMessage('🔧 ガレージで完全修理しました！ (-$100)');
            break;
          }
        }
      }

      hpBar.style.width = (car.hp / car.maxHp * 100) + '%';
      hpBar.style.background = car.hp > car.maxHp * 0.5 ? '#2ecc71' : car.hp > car.maxHp * 0.25 ? '#f39c12' : '#e74c3c';
      speedDisplay.innerText = `${Math.round(Math.abs(car.speed) * 165)} KM/H`;

      if (state.isFirstPerson) {
        const seatPos = new THREE.Vector3(car.isBike ? 0 : -0.35, car.isBike ? 1.45 : 1.15, -0.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), car.root.rotation.y);
        camera.position.copy(car.root.position).add(seatPos);
        const lookAhead = new THREE.Vector3(-Math.sin(car.root.rotation.y) * 15, 1.25, -Math.cos(car.root.rotation.y) * 15).add(car.root.position);
        camera.lookAt(lookAhead);
      } else {
        const camDist = car.isBike ? 6.2 : 9.2;
        const camHeight = car.isBike ? 3.2 : 4.2;
        const camOff = new THREE.Vector3(0, camHeight, camDist).applyAxisAngle(new THREE.Vector3(0, 1, 0), car.root.rotation.y);
        camera.position.copy(car.root.position).add(camOff);
        camera.lookAt(car.root.position.x, car.root.position.y + 1.3, car.root.position.z);
      }

    } else {
      let forward = 0, strafe = 0;
      if (state.keys['KeyW'] || state.keys['ArrowUp']) forward = 0.28;
      if (state.keys['KeyS'] || state.keys['ArrowDown']) forward = -0.22;
      if (state.keys['KeyA'] || state.keys['ArrowLeft']) strafe = -0.24;
      if (state.keys['KeyD'] || state.keys['ArrowRight']) strafe = 0.24;

      const isMoving = (forward !== 0 || strafe !== 0);

      if (isMoving && !state.shopOpen && !state.customOpen) {
        state.emoteType = 0;
        walkCycle += 0.28;
        const sw = Math.sin(walkCycle) * 0.6;
        playerHuman.bodyPivot.rotation.x = 0.06;
        playerHuman.legL.hip.rotation.x = sw; playerHuman.legR.hip.rotation.x = -sw;
        playerHuman.legL.knee.rotation.x = Math.max(0, -sw * 0.9); playerHuman.legR.knee.rotation.x = Math.max(0, sw * 0.9);

        const yaw = playerHuman.group.rotation.y;
        const moveX = (-Math.sin(yaw) * forward) + (Math.cos(yaw) * strafe);
        const moveZ = (-Math.cos(yaw) * forward) + (-Math.sin(yaw) * strafe);
        const px = playerHuman.group.position.x + moveX;
        const pz = playerHuman.group.position.z + moveZ;

        let blocked = checkBuildingCollision(px, pz, 0.55);
        for (const c of allCars) {
          if (Math.abs(px - c.root.position.x) < 1.3 && Math.abs(pz - c.root.position.z) < 2.4) { blocked = true; break; }
        }
        if (!blocked && Math.abs(px) < 2200 && pz > -2200 && pz < 1800) {
          playerHuman.group.position.set(px, getTerrainHeight(px, pz) + Math.abs(Math.cos(walkCycle)) * 0.04, pz);
        }
      } else if (state.emoteType > 0 && state.emoteTimer > 0) {
        state.emoteTimer--;
        if (state.emoteTimer === 0) state.emoteType = 0;
        const t = time * 4;
        if (state.emoteType === 1) {
          playerHuman.bodyPivot.position.y = Math.abs(Math.sin(t * 2)) * 0.08;
          playerHuman.bodyPivot.rotation.z = Math.sin(t) * 0.15;
          playerHuman.armL.shoulder.rotation.z = -1.2 + Math.sin(t * 2) * 0.5;
          playerHuman.armR.shoulder.rotation.z = 1.2 - Math.cos(t * 2) * 0.5;
          playerHuman.legL.hip.rotation.z = Math.sin(t) * 0.2;
          playerHuman.legR.hip.rotation.z = -Math.sin(t) * 0.2;
        } else if (state.emoteType === 2) {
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
      }

      if (state.emoteType === 0) {
        const recoil = state.fireCooldown > 0 ? Math.sin((state.fireCooldown / 15) * Math.PI) * 0.14 : 0;
        if (state.isFiring || state.fireCooldown > 0) {
          playerHuman.bodyPivot.rotation.y = 0.22;
          playerHuman.armR.shoulder.rotation.set(Math.PI / 2.15 + state.aimPitch + recoil, -0.15, -0.05);
          playerHuman.armR.elbow.rotation.set(0.18 - recoil * 0.5, 0, 0);
          if (state.currentWeapon >= 2) {
            playerHuman.armL.shoulder.rotation.set(Math.PI / 2.5 + state.aimPitch + recoil * 0.7, 0.35, 0.45);
            playerHuman.armL.elbow.rotation.set(0.75, 0, 0);
          } else {
            playerHuman.armL.shoulder.rotation.set(Math.PI / 2.2 + state.aimPitch + recoil, 0.42, 0.25);
            playerHuman.armL.elbow.rotation.set(0.35, 0, 0);
          }
        } else {
          playerHuman.bodyPivot.rotation.y = 0;
          playerHuman.armR.shoulder.rotation.set(0.55, -0.1, -0.08);
          playerHuman.armR.elbow.rotation.set(0.55, 0, 0);
          if (state.currentWeapon >= 2) {
            playerHuman.armL.shoulder.rotation.set(0.65, 0.3, 0.4);
            playerHuman.armL.elbow.rotation.set(0.75, 0, 0);
          } else {
            const armSwing = isMoving ? -Math.sin(walkCycle) * 0.45 : 0;
            playerHuman.armL.shoulder.rotation.set(armSwing, 0, 0.1);
            playerHuman.armL.elbow.rotation.set(0.2, 0, 0);
          }
        }
      }

      if (!state.shopOpen && state.shopCooldown === 0 && Math.hypot(playerHuman.group.position.x - gunShopZone.x, playerHuman.group.position.z - gunShopZone.z) < 3.8) {
        state.shopOpen = true; state.isFiring = false;
        if (document.pointerLockElement) document.exitPointerLock();
        shopModal.style.display = 'block';
      }

      if (state.bankCooldown === 0 && Math.hypot(playerHuman.group.position.x - bankZone.x, playerHuman.group.position.z - bankZone.z) < 4.2) {
        state.bankCooldown = 600; addMoney(1000);
        spawnParticles(playerHuman.group.position, 25, 0xa855f7, 0.5, 0.25, 35);
        showMessage('🏦 銀行強盗に成功！！ (+$1,000 獲得)');
      }

      speedDisplay.innerText = 'ON FOOT // ARMED';
      const totalYaw = playerHuman.group.rotation.y + state.aimYawOffset;
      if (state.emoteType > 0) {
        const frontOff = new THREE.Vector3(0, 1.8, -3.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), playerHuman.group.rotation.y);
        camera.position.copy(playerHuman.group.position).add(frontOff);
        camera.lookAt(playerHuman.group.position.x, playerHuman.group.position.y + 1.1, playerHuman.group.position.z);
      } else {
        const camOff = new THREE.Vector3(0.75, 2.2 - state.aimPitch * 1.2, 4.0).applyAxisAngle(new THREE.Vector3(0, 1, 0), totalYaw);
        camera.position.copy(playerHuman.group.position).add(camOff);
        const lookTarget = new THREE.Vector3(-Math.sin(totalYaw) * 12, 1.5 + Math.sin(state.aimPitch) * 12, -Math.cos(totalYaw) * 12).add(playerHuman.group.position);
        camera.lookAt(lookTarget);
      }
    }

    allCars.forEach(c => {
      if (c.isNpc && !c.isDestroyed) {
        const dist = c.root.position.distanceTo(state.isDriving ? car.root.position : playerHuman.group.position);
        const s = dist < 13 ? 0 : c.baseSpeed;
        c.wheels.forEach(w => {
          if (w.isRotated90) w.mesh.rotation.z -= s * 2.2;
          else w.mesh.rotation.x += s * 2.2;
        });
        c.root.position.x -= Math.sin(c.root.rotation.y) * s; c.root.position.z -= Math.cos(c.root.rotation.y) * s;
        if (c.root.position.x > 1800) c.root.position.x = -1800; if (c.root.position.x < -1800) c.root.position.x = 1800;
        if (c.root.position.z > 900) c.root.position.z = -900; if (c.root.position.z < -900) c.root.position.z = 900;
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
