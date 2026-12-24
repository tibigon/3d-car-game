import * as THREE from './three.module.js';
import { getTerrainHeight } from './world.js';

export function setupGameLogic(scene, camera, renderer, buildings, allCars, playerHuman, pedestrians) {
  const state = {
    currentCar: allCars[0],
    isDriving: true,
    isFirstPerson: false,
    money: 1000,
    msgTimer: 0,
    ammo: { 1: 30, 2: 0, 3: 0 },
    unlockedWeapons: { 1: true, 2: false, 3: false },
    currentWeapon: 1,
    isFiring: false,
    fireCooldown: 0,
    shopOpen: false,
    shopCooldown: 0,
    customOpen: false,
    customCooldown: 0,
    bankCooldown: 0,
    repairCooldown: 0,
    emoteType: 0,
    emoteTimer: 0,
    gyroEnabled: false,
    aimPitch: 0,
    aimYawOffset: 0,
    baseBeta: null,
    baseGamma: null,
    keys: {},
    cashDrops: [],
    bullets: [],
    particles: [],
    thrownNpcs: []
  };

  const moneyText = document.getElementById('moneyText');
  const ammoText = document.getElementById('ammoText');
  const msgBanner = document.getElementById('msgBanner');
  const shopModal = document.getElementById('shopModal');
  const customModal = document.getElementById('customModal');

  function addMoney(amount) {
    state.money = Math.max(0, state.money + amount);
    moneyText.innerText = `$ ${state.money.toLocaleString()}`;
  }

  function updateAmmoUI() {
    ammoText.innerText = `AMMO // ${state.ammo[state.currentWeapon]} 発`;
  }

  function showMessage(text) {
    msgBanner.innerText = text;
    msgBanner.style.opacity = '1';
    state.msgTimer = 140;
  }

  function checkBuildingCollision(x, z, margin) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (Math.abs(x - b.x) < b.halfW + margin && Math.abs(z - b.z) < b.halfD + margin) return true;
    }
    return false;
  }

  function spawnCashDrop(pos, value) {
    const bill = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.25, 0.45),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    bill.position.set(pos.x + (Math.random() - 0.5) * 1.2, 0.4, pos.z + (Math.random() - 0.5) * 1.2);
    scene.add(bill);
    state.cashDrops.push({ mesh: bill, value });
  }

  function spawnParticles(pos, count, color, spd, size, life) {
    const geo = new THREE.SphereGeometry(size, 5, 5);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
      m.position.copy(pos);
      scene.add(m);
      state.particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * spd, Math.random() * spd * 0.8 + 0.08, (Math.random() - 0.5) * spd),
        life, maxLife: life
      });
    }
  }

  function switchWeapon(num) {
    if (!state.unlockedWeapons[num]) {
      showMessage('未所持の武器です！黄色の光の柱（武器屋）で買えます');
      return;
    }
    state.currentWeapon = num;
    playerHuman.pistolMesh.visible = num === 1;
    playerHuman.rifleMesh.visible = num === 2;
    playerHuman.rpgMesh.visible = num === 3;
    const wNames = ['', 'WEAPON // ピストル', 'WEAPON // アサルトライフル', 'WEAPON // ショットガン'];
    document.getElementById('weaponText').innerText = wNames[num];
    updateAmmoUI();
  }

  // 武器ショップ購入イベント
  document.getElementById('buyPistolAmmo').addEventListener('click', () => {
    if (state.money < 100) { showMessage('お金が足りません（強盗して稼ごう！）'); return; }
    addMoney(-100); state.ammo[1] += 30; updateAmmoUI();
    showMessage('ピストル弾 +30発 を購入しました！');
  });

  document.getElementById('buyRifle').addEventListener('click', () => {
    if (state.money < 400) { showMessage('お金が足りません（$400必要）'); return; }
    addMoney(-400); state.unlockedWeapons[2] = true; state.ammo[2] += 90;
    switchWeapon(2);
    showMessage('アサルトライフル＋弾90発 を購入！');
  });

  document.getElementById('buyRpg').addEventListener('click', () => {
    if (state.money < 1000) { showMessage('お金が足りません（$1,000必要）'); return; }
    addMoney(-1000); state.unlockedWeapons[3] = true; state.ammo[3] += 12;
    switchWeapon(3);
    showMessage('ショットガン＋弾12発 を購入！');
  });

  document.getElementById('closeShop').addEventListener('click', () => {
    shopModal.style.display = 'none';
    state.shopOpen = false;
    state.shopCooldown = 180;
  });

  // バイク＆車両カスタムガレージ購入イベント
  function applyVehiclePaint(hexColor) {
    const car = state.currentCar;
    if (car.paintMat) {
      car.paintMat.color.setHex(hexColor);
    } else {
      car.mainBody.traverse((child) => {
        if (child.isMesh && child.material && child.material.color) {
          child.material = child.material.clone();
          child.material.color.setHex(hexColor);
        }
      });
    }
  }

  document.getElementById('tuneSpeed').addEventListener('click', () => {
    if (state.money < 300) { showMessage('お金が足りません（$300必要）'); return; }
    addMoney(-300);
    state.currentCar.maxSpeed *= 1.35;
    spawnParticles(state.currentCar.root.position, 20, 0x38bdf8, 0.4, 0.2, 30);
    showMessage('⚡ エンジン最高速チューン完了！ (+35% UP)');
  });

  document.getElementById('tuneNitro').addEventListener('click', () => {
    if (state.money < 400) { showMessage('お金が足りません（$400必要）'); return; }
    addMoney(-400);
    state.currentCar.hasNitro = true;
    spawnParticles(state.currentCar.root.position, 25, 0xf97316, 0.5, 0.25, 35);
    showMessage('🔥 ニトロブースト搭載完了！運転中に Shiftキー で爆速加速！');
  });

  document.getElementById('paintBlue').addEventListener('click', () => {
    if (state.money < 150) { showMessage('お金が足りません（$150必要）'); return; }
    addMoney(-150);
    applyVehiclePaint(0x0284c7);
    showMessage('🎨 ネオンブルーに全塗装しました！');
  });

  document.getElementById('paintGold').addEventListener('click', () => {
    if (state.money < 200) { showMessage('お金が足りません（$200必要）'); return; }
    addMoney(-200);
    applyVehiclePaint(0xeab308);
    showMessage('✨ ゴールドメタリックに全塗装しました！');
  });

  document.getElementById('closeCustom').addEventListener('click', () => {
    customModal.style.display = 'none';
    state.customOpen = false;
    state.customCooldown = 180;
  });

  function triggerEmote() {
    if (state.isDriving) { showMessage('乗り物から降りるとエモートできます（Fキー）'); return; }
    state.emoteType = (state.emoteType % 3) + 1;
    state.emoteTimer = 240;
    const names = ['', '💃 ストリートダンス', '🙌 勝利のガッツポーズ', '👋 ウェーブ'];
    showMessage(`エモート: ${names[state.emoteType]}`);
  }

  function shootGun() {
    if (state.fireCooldown > 0 || state.shopOpen || state.customOpen) return;
    if (state.ammo[state.currentWeapon] <= 0) {
      showMessage('弾切れ！黄色い光の柱（武器ショップ）で弾を買ってください');
      state.fireCooldown = 30;
      return;
    }
    state.ammo[state.currentWeapon]--;
    updateAmmoUI();
    state.emoteType = 0;
    state.fireCooldown = state.currentWeapon === 1 ? 15 : state.currentWeapon === 2 ? 6 : 32;

    const origin = new THREE.Vector3();
    const baseYaw = state.isDriving ? state.currentCar.root.rotation.y : playerHuman.group.rotation.y;
    const totalYaw = baseYaw + state.aimYawOffset;

    if (state.isDriving) {
      origin.copy(state.currentCar.root.position).add(new THREE.Vector3(-0.8, 1.1, -0.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), baseYaw));
    } else {
      playerHuman.armR.shoulder.rotation.x = Math.PI / 2 + state.aimPitch;
      playerHuman.muzzleFlash.visible = true;
      setTimeout(() => { if (playerHuman.muzzleFlash) playerHuman.muzzleFlash.visible = false; }, 55);
      origin.copy(playerHuman.group.position).add(new THREE.Vector3(0.28, 1.38, -0.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), totalYaw));

      pedestrians.forEach(p => {
        if (!p.isDown && !p.robbed && p.human.group.position.distanceTo(playerHuman.group.position) < 8.5) {
          p.robbed = true;
          p.human.armL.shoulder.rotation.x = Math.PI * 0.85;
          p.human.armR.shoulder.rotation.x = Math.PI * 0.85;
          spawnCashDrop(p.human.group.position, 200);
          showMessage('💰 銃声で威嚇して歩行者から現金を強奪！');
        }
      });
    }

    const pelletCount = state.currentWeapon === 3 ? 5 : 1;
    for (let k = 0; k < pelletCount; k++) {
      const bm = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe600 }));
      bm.position.copy(origin);
      scene.add(bm);

      const dir = new THREE.Vector3(
        -Math.sin(totalYaw) * Math.cos(state.aimPitch),
        Math.sin(state.aimPitch),
        -Math.cos(totalYaw) * Math.cos(state.aimPitch)
      ).normalize();

      if (state.currentWeapon === 2) { dir.x += (Math.random() - 0.5) * 0.03; dir.z += (Math.random() - 0.5) * 0.03; }
      if (state.currentWeapon === 3) { dir.x += (Math.random() - 0.5) * 0.14; dir.y += (Math.random() - 0.5) * 0.08; dir.z += (Math.random() - 0.5) * 0.14; }

      state.bullets.push({
        mesh: bm,
        vel: dir.multiplyScalar(3.8),
        damage: state.currentWeapon === 1 ? 25 : state.currentWeapon === 2 ? 15 : 22,
        life: state.currentWeapon === 3 ? 35 : 65
      });
    }
  }

  function damageCar(carObj, amount) {
    if (carObj.isDestroyed) return;
    carObj.hp = Math.max(0, carObj.hp - amount);
    if (!carObj.isBike) {
      carObj.mainBody.scale.z *= 0.975;
      carObj.mainBody.scale.y *= 0.985;
    }
    if (carObj.hp <= 0) {
      carObj.isDestroyed = true; carObj.isNpc = false; carObj.speed = 0;
      carObj.root.position.y += 1.2;
      spawnParticles(carObj.root.position, 35, 0xff4500, 0.85, 0.65, 55);
      spawnParticles(carObj.root.position, 25, 0x222222, 0.55, 0.95, 75);
      spawnCashDrop(carObj.root.position, 300);
      showMessage('💥 車両を爆破！札束が散らばりました');
    }
  }

  // 乗り降り＆強奪（バイク乗車時はプレイヤー人間がバイクに跨がる！）
  function toggleVehicle() {
    if (state.isDriving) {
      state.isDriving = false; state.isFirstPerson = false;
      if (state.currentCar.isBike) {
        state.currentCar.root.remove(playerHuman.group);
        scene.add(playerHuman.group);
        playerHuman.group.scale.setScalar(1);
        playerHuman.bodyPivot.rotation.set(0, 0, 0);
        playerHuman.legL.hip.rotation.set(0, 0, 0);
        playerHuman.legR.hip.rotation.set(0, 0, 0);
        playerHuman.legL.knee.rotation.x = 0;
        playerHuman.legR.knee.rotation.x = 0;
      }
      const exitOff = new THREE.Vector3(-1.8, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), state.currentCar.root.rotation.y);
      const px = state.currentCar.root.position.x + exitOff.x, pz = state.currentCar.root.position.z + exitOff.z;
      playerHuman.group.position.set(px, getTerrainHeight(px, pz), pz);
      playerHuman.group.rotation.y = state.currentCar.root.rotation.y;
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
        state.emoteType = 0;
        if (nearest.driver) {
          const npcH = nearest.driver; nearest.root.remove(npcH.group); scene.add(npcH.group);
          const ePos = new THREE.Vector3(-1.8, 0.4, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), nearest.root.rotation.y);
          npcH.group.position.copy(nearest.root.position).add(ePos); npcH.group.scale.setScalar(1);
          const tDir = new THREE.Vector3(-0.34, 0.24, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), nearest.root.rotation.y);
          state.thrownNpcs.push({ human: npcH, vel: tDir, life: 180 });
          nearest.driver = null; nearest.isNpc = false;
          spawnCashDrop(npcH.group.position, 150);
          showMessage(`${nearest.name} を強奪！（現金ドロップ）`);
        }
        state.currentCar = nearest; state.isDriving = true;
        state.aimPitch = 0; state.aimYawOffset = 0;

        if (nearest.isBike) {
          // バイクに乗る時はライダーとしてシートに跨がる
          scene.remove(playerHuman.group);
          nearest.root.add(playerHuman.group);
          playerHuman.group.position.set(0, 0.18, 0.18);
          playerHuman.group.rotation.set(0, 0, 0);
          playerHuman.group.scale.setScalar(0.85);
          playerHuman.group.visible = true;
        } else {
          playerHuman.group.visible = false;
        }
        document.getElementById('statusText').innerText = `DRIVING // ${state.currentCar.name}`;
      }
    }
  }

  const gyroBtn = document.getElementById('gyroBtn');
  gyroBtn.addEventListener('click', async () => {
    if (!state.gyroEnabled) {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        try { const perm = await DeviceOrientationEvent.requestPermission(); if (perm !== 'granted') return; } catch (e) {}
      }
      state.gyroEnabled = true; state.baseBeta = null; state.baseGamma = null;
      gyroBtn.innerText = 'ジャイロ照準: ON'; gyroBtn.style.background = '#27ae60';
    } else {
      state.gyroEnabled = false; state.aimPitch = 0; state.aimYawOffset = 0;
      gyroBtn.innerText = 'ジャイロ照準 ON / OFF'; gyroBtn.style.background = '#8e44ad';
    }
  });

  window.addEventListener('deviceorientation', (e) => {
    if (!state.gyroEnabled || e.beta === null || e.gamma === null) return;
    if (state.baseBeta === null) { state.baseBeta = e.beta; state.baseGamma = e.gamma; }
    state.aimPitch = THREE.MathUtils.clamp(-(e.beta - state.baseBeta) * 0.015, -0.5, 0.6);
    state.aimYawOffset = THREE.MathUtils.clamp(-(e.gamma - state.baseGamma) * 0.015, -0.7, 0.7);
  });

  window.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === renderer.domElement && !state.shopOpen && !state.customOpen) {
      if (!state.isDriving) {
        playerHuman.group.rotation.y -= e.movementX * 0.0028;
        state.aimPitch = THREE.MathUtils.clamp(state.aimPitch - e.movementY * 0.0028, -0.65, 0.75);
      } else {
        state.aimYawOffset = THREE.MathUtils.clamp(state.aimYawOffset - e.movementX * 0.0028, -1.2, 1.2);
      }
    } else if (!state.gyroEnabled && !state.isDriving && !state.shopOpen && !state.customOpen) {
      state.aimYawOffset = -((e.clientX / window.innerWidth) * 2 - 1) * 0.5;
      state.aimPitch = -((e.clientY / window.innerHeight) * 2 - 1) * 0.45;
    }
  });

  window.addEventListener('keydown', (e) => {
    state.keys[e.code] = true;
    if (e.code === 'KeyF') toggleVehicle();
    if (e.code === 'KeyC' && state.isDriving) state.isFirstPerson = !state.isFirstPerson;
    if (e.code === 'KeyE') triggerEmote();
    if (e.code === 'Digit1') switchWeapon(1);
    if (e.code === 'Digit2') switchWeapon(2);
    if (e.code === 'Digit3') switchWeapon(3);
    if (e.code === 'Space') state.isFiring = true;
  });
  window.addEventListener('keyup', (e) => { state.keys[e.code] = false; if (e.code === 'Space') state.isFiring = false; });

  window.addEventListener('mousedown', (e) => {
    if (e.target.tagName !== 'BUTTON' && !state.shopOpen && !state.customOpen) {
      state.isFiring = true;
      if (document.pointerLockElement !== renderer.domElement && renderer.domElement.requestPointerLock) {
        renderer.domElement.requestPointerLock();
      }
    }
  });
  window.addEventListener('mouseup', () => state.isFiring = false);

  document.getElementById('actionBtn').addEventListener('click', toggleVehicle);
  document.getElementById('camBtn').addEventListener('click', () => { if (state.isDriving) state.isFirstPerson = !state.isFirstPerson; });
  document.getElementById('emoteBtn').addEventListener('click', triggerEmote);
  document.getElementById('weaponBtn').addEventListener('click', () => {
    let next = (state.currentWeapon % 3) + 1;
    if (!state.unlockedWeapons[next]) next = 1;
    switchWeapon(next);
  });

  const sBtn = document.getElementById('shootBtn');
  sBtn.addEventListener('mousedown', () => state.isFiring = true); sBtn.addEventListener('mouseup', () => state.isFiring = false);
  sBtn.addEventListener('touchstart', (e) => { e.preventDefault(); state.isFiring = true; }); sBtn.addEventListener('touchend', () => state.isFiring = false);

  const bindBtn = (id, code) => {
    const b = document.getElementById(id);
    b.addEventListener('mousedown', () => state.keys[code] = true); b.addEventListener('mouseup', () => state.keys[code] = false); b.addEventListener('mouseleave', () => state.keys[code] = false);
    b.addEventListener('touchstart', (e) => { e.preventDefault(); state.keys[code] = true; }); b.addEventListener('touchend', () => state.keys[code] = false);
  };
  bindBtn('up', 'ArrowUp'); bindBtn('down', 'ArrowDown'); bindBtn('left', 'ArrowLeft'); bindBtn('right', 'ArrowRight');

  return {
    state, addMoney, showMessage, checkBuildingCollision,
    spawnCashDrop, spawnParticles, shootGun, damageCar, shopModal, customModal, msgBanner
  };
}
