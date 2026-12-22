import * as THREE from './three.module.js';

// 1. リアルプロポーション人間モデル（肘・膝の二段関節・ジャケット・靴・銃装備）
export function createRealisticHuman(shirtColor, pantsColor = 0x1e272e, hasGun = false) {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.55 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xecf0f1, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x2f3640, roughness: 0.5 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf5f6fa, roughness: 0.4 });

  // 胴体（胸板＋腰のくびれ＋ジャケット前開き）
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.42, 14), jacketMat);
  chest.scale.set(1.25, 1, 0.72);
  chest.position.y = 1.24;
  chest.castShadow = true;

  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.4, 0.26), innerMat);
  innerShirt.position.set(0, 1.24, -0.02);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.22, 14), pantsMat);
  pelvis.scale.set(1.2, 1, 0.75);
  pelvis.position.y = 0.93;
  pelvis.castShadow = true;

  // 首・頭部・立体的な髪型・目鼻立ち
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.14, 12), skinMat);
  neck.position.y = 1.49;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 18), skinMat);
  head.scale.set(0.9, 1.08, 0.96);
  head.position.y = 1.66;
  head.castShadow = true;

  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.175, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairTop.position.set(0, 1.68, 0.015);
  hairTop.rotation.x = -0.18;

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.14), hairMat);
  hairBack.position.set(0, 1.61, 0.11);

  root.add(chest, innerShirt, pelvis, neck, head, hairTop, hairBack);

  // 二段関節の腕（肩 → 上腕 → 肘 → 前腕 → 手）
  function makeArm(side) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.29, 1.41, 0);

    const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), jacketMat);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.28, 10), jacketMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.28, 0);

    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.26, 10), skinMat);
    foreArm.position.y = -0.13;
    foreArm.castShadow = true;

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), skinMat);
    hand.position.y = -0.27;

    elbowPivot.add(foreArm, hand);
    shoulderPivot.add(shoulderJoint, upperArm, elbowPivot);
    root.add(shoulderPivot);
    return { shoulder: shoulderPivot, elbow: elbowPivot };
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // 銃モデル（ハンドガン＆アサルトライフル）
  let pistolMesh = null, rifleMesh = null, muzzleFlash = null;
  if (hasGun) {
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.85, roughness: 0.2 });

    pistolMesh = new THREE.Group();
    const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.065, 0.24), gunMat);
    pSlide.position.set(0, -0.26, -0.11);
    const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.12, 0.06), gunMat);
    pGrip.position.set(0, -0.32, -0.02);
    pGrip.rotation.x = 0.22;
    pistolMesh.add(pSlide, pGrip);

    rifleMesh = new THREE.Group();
    const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.095, 0.62), gunMat);
    rBody.position.set(0, -0.26, -0.24);
    const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.08), gunMat);
    rMag.position.set(0, -0.38, -0.2);
    rMag.rotation.x = 0.22;
    rifleMesh.add(rBody, rMag);
    rifleMesh.visible = false;

    muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd000 })
    );
    muzzleFlash.position.set(0, -0.26, -0.52);
    muzzleFlash.visible = false;

    armR.elbow.add(pistolMesh, rifleMesh, muzzleFlash);
  }

  // 二段関節の脚（股関節 → 太もも → 膝 → すね → スニーカー）
  function makeLeg(side) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.12, 0.84, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.076, 0.38, 12), pantsMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.38, 0);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.38, 12), pantsMat);
    shin.position.y = -0.19;
    shin.castShadow = true;

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.25), shoeMat);
    shoe.position.set(0, -0.4, -0.04);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.025, 0.26), soleMat);
    sole.position.set(0, -0.44, -0.04);

    kneePivot.add(shin, shoe, sole);
    hipPivot.add(thigh, kneePivot);
    root.add(hipPivot);
    return { hip: hipPivot, knee: kneePivot };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  return { group: root, armL, armR, legL, legR, pistolMesh, rifleMesh, muzzleFlash };
}

// 2. 4種類のリアル車両ビルダー（スーパーカー・SUV・パトカー・トラック）
export function createVehicle(type, colorHex, x, z, rotY, hasDriver = false) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = rotY;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex, metalness: 0.72, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.1
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x16181d, metalness: 0.4, roughness: 0.5 });
  const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xf5f6fa, metalness: 0.5, roughness: 0.2, clearcoat: 1.0 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b131e, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.85
  });

  const mainBody = new THREE.Group();
  let name = 'GTスーパーカー';
  let maxSpeed = 0.048;
  let maxHp = 100;
  let sirenRed = null, sirenBlue = null;

  if (type === 'supercar') {
    name = 'V12 スーパーカー';
    maxSpeed = 0.052;
    maxHp = 100;

    // 低いワイドボディ（分割パーツで自然な流線形を構築）
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.42, 4.7), paintMat);
    lowerHull.position.y = 0.48;
    const frontHood = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 1.55), paintMat);
    frontHood.position.set(0, 0.72, -1.52);
    frontHood.rotation.x = 0.12;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.44, 1.65), glassMat);
    cabin.position.set(0, 1.02, 0.05);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 1.25), paintMat);
    roof.position.set(0, 1.25, 0.12);
    const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.34, 1.35), paintMat);
    rearDeck.position.set(0, 0.78, 1.62);
    const gtWing = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.06, 0.32), blackMat);
    gtWing.position.set(0, 1.15, 2.18);
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.07, 4.82), blackMat);
    splitter.position.y = 0.26;

    mainBody.add(lowerHull, frontHood, cabin, roof, rearDeck, gtWing, splitter);

  } else if (type === 'suv') {
    name = 'ラグジュアリーSUV';
    maxSpeed = 0.038;
    maxHp = 140;

    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.62, 4.85), paintMat);
    lowerHull.position.y = 0.68;
    const frontHood = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.28, 1.35), paintMat);
    frontHood.position.set(0, 1.04, -1.7);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.66, 3.15), glassMat);
    cabin.position.set(0, 1.48, 0.55);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.1, 3.22), paintMat);
    roof.position.set(0, 1.84, 0.55);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.28, 4.95), blackMat);
    bumper.position.y = 0.42;

    mainBody.add(lowerHull, frontHood, cabin, roof, bumper);

  } else if (type === 'police') {
    name = 'LSPD パトカー';
    maxSpeed = 0.048;
    maxHp = 120;

    // 黒と白のツートンパトカー造形
    const frontRearBlack = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.52, 4.75), blackMat);
    frontRearBlack.position.y = 0.56;
    const centerDoorsWhite = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.53, 1.85), whiteMat);
    centerDoorsWhite.position.set(0, 0.56, 0.05);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.52, 2.15), glassMat);
    cabin.position.set(0, 1.12, 0.1);
    const roofWhite = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 1.85), whiteMat);
    roofWhite.position.set(0, 1.4, 0.12);
    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.25), blackMat);
    pushBar.position.set(0, 0.58, -2.45);

    // パトライト（赤青回転灯）
    const lightBarBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.24), blackMat);
    lightBarBase.position.set(0, 1.46, 0.1);
    sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.22), new THREE.MeshBasicMaterial({ color: 0xff1111 }));
    sirenRed.position.set(-0.32, 1.52, 0.1);
    sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.22), new THREE.MeshBasicMaterial({ color: 0x1166ff }));
    sirenBlue.position.set(0.32, 1.52, 0.1);

    mainBody.add(frontRearBlack, centerDoorsWhite, cabin, roofWhite, pushBar, lightBarBase, sirenRed, sirenBlue);

  } else {
    // ピックアップトラック
    name = '4x4 ピックアップ';
    maxSpeed = 0.04;
    maxHp = 150;

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.56, 5.1), paintMat);
    chassis.position.y = 0.68;
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.62, 1.55), glassMat);
    cabGlass.position.set(0, 1.44, -0.35);
    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.1, 1.62), paintMat);
    cabRoof.position.set(0, 1.78, -0.35);
    // 荷台（凹み空間）
    const bedWallL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 2.1), paintMat);
    bedWallL.position.set(-1.02, 1.15, 1.45);
    const bedWallR = bedWallL.clone(); bedWallR.position.x = 1.02;
    const bedBack = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.55, 0.18), paintMat);
    bedBack.position.set(0, 1.15, 2.45);

    mainBody.add(chassis, cabGlass, cabRoof, bedWallL, bedWallR, bedBack);
  }

  mainBody.traverse(obj => { if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; } });

  // 開閉する左ドア
  const doorPivotL = new THREE.Group();
  doorPivotL.position.set(-1.06, 0.68, -0.6);
  const doorMat = type === 'police' ? whiteMat : paintMat;
  const doorMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 1.32), doorMat);
  doorMeshL.position.set(0, 0, 0.66);
  doorPivotL.add(doorMeshL);

  // LEDヘッドライト＆テールランプ
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.1), new THREE.MeshBasicMaterial({ color: 0xeef9ff }));
  hlL.position.set(-0.74, 0.65, -2.42);
  const hlR = hlL.clone(); hlR.position.x = 0.74;
  const tl = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: 0xff1111 }));
  tl.position.set(0, 0.78, 2.42);

  root.add(mainBody, doorPivotL, hlL, hlR, tl);

  // タイヤ4本（SUVやトラックは大きめタイヤ）
  const wheelScale = (type === 'suv' || type === 'truck') ? 1.18 : 1.0;
  const wheels = [];
  const tireGeo = new THREE.CylinderGeometry(0.42 * wheelScale, 0.42 * wheelScale, 0.35, 20);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.85 });
  const rimGeo = new THREE.CylinderGeometry(0.27 * wheelScale, 0.27 * wheelScale, 0.36, 14);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd5d8dc, metalness: 0.9, roughness: 0.15 });

  [[-1.08, 0.42 * wheelScale, -1.48], [1.08, 0.42 * wheelScale, -1.48], [-1.08, 0.42 * wheelScale, 1.48], [1.08, 0.42 * wheelScale, 1.48]].forEach(p => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat); tire.rotation.z = Math.PI / 2; tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat); rim.rotation.z = Math.PI / 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.5 * wheelScale, 0.07), rimMat);
    wg.add(tire, rim, spoke);
    wg.position.set(...p);
    root.add(wg);
    wheels.push(wg);
  });

  // 運転席のNPC
  let driver = null;
  if (hasDriver) {
    const shirtCol = type === 'police' ? 0x192a56 : Math.random() * 0xffffff;
    driver = createRealisticHuman(shirtCol, 0x1e272e, false);
    driver.group.position.set(-0.42, 0.28, 0.12);
    driver.group.scale.setScalar(0.84);
    root.add(driver.group);
  }

  return {
    root, mainBody, wheels, doorPivotL, paintMat, sirenRed, sirenBlue,
    driver, isNpc: hasDriver, type, name, maxSpeed, speed: 0, hp: maxHp, maxHp,
    isDestroyed: false, doorOpenTimer: 0, baseSpeed: 0.28 + Math.random() * 0.14
  };
}
