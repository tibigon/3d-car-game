import * as THREE from './three.module.js';
import { GLTFLoader } from './GLTFLoader.js';

const loader = new GLTFLoader();
let cachedCarModel = null;
let cachedCar2Model = null;

loader.load('./car.glb', (gltf) => { cachedCarModel = gltf.scene; });
loader.load('./car2.glb', (gltf) => { cachedCar2Model = gltf.scene; }, undefined, () => {});

// 1. 人間モデル
export function createRealisticHuman(shirtColor, pantsColor = 0x1e272e, hasGun = false) {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.55 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xecf0f1, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x2f3640, roughness: 0.5 });

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.42, 14), jacketMat);
  chest.scale.set(1.25, 1, 0.72); chest.position.y = 1.24; chest.castShadow = true;
  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.4, 0.26), innerMat);
  innerShirt.position.set(0, 1.24, -0.02);
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.22, 14), pantsMat);
  pelvis.scale.set(1.2, 1, 0.75); pelvis.position.y = 0.93; pelvis.castShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.14, 12), skinMat);
  neck.position.y = 1.49;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 18), skinMat);
  head.scale.set(0.9, 1.08, 0.96); head.position.y = 1.66; head.castShadow = true;
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.175, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hairTop.position.set(0, 1.68, 0.015); hairTop.rotation.x = -0.18;
  root.add(chest, innerShirt, pelvis, neck, head, hairTop);

  function makeArm(side) {
    const sp = new THREE.Group(); sp.position.set(side * 0.29, 1.41, 0);
    const ua = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.28, 10), jacketMat); ua.position.y = -0.14;
    const ep = new THREE.Group(); ep.position.set(0, -0.28, 0);
    const fa = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.26, 10), skinMat); fa.position.y = -0.13;
    ep.add(fa); sp.add(ua, ep); root.add(sp);
    return { shoulder: sp, elbow: ep };
  }
  const armL = makeArm(-1), armR = makeArm(1);

  let pistolMesh = null, rifleMesh = null, muzzleFlash = null;
  if (hasGun) {
    const gMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.85, roughness: 0.2 });
    pistolMesh = new THREE.Group();
    const pS = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.065, 0.24), gMat); pS.position.set(0, -0.26, -0.11);
    const pG = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.12, 0.06), gMat); pG.position.set(0, -0.32, -0.02); pG.rotation.x = 0.22;
    pistolMesh.add(pS, pG);
    rifleMesh = new THREE.Group();
    const rB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.095, 0.62), gMat); rB.position.set(0, -0.26, -0.24);
    const rM = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.08), gMat); rM.position.set(0, -0.38, -0.2); rM.rotation.x = 0.22;
    rifleMesh.add(rB, rM); rifleMesh.visible = false;
    muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd000 }));
    muzzleFlash.position.set(0, -0.26, -0.52); muzzleFlash.visible = false;
    armR.elbow.add(pistolMesh, rifleMesh, muzzleFlash);
  }

  function makeLeg(side) {
    const hp = new THREE.Group(); hp.position.set(side * 0.12, 0.84, 0);
    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.076, 0.38, 12), pantsMat); th.position.y = -0.19;
    const kp = new THREE.Group(); kp.position.set(0, -0.38, 0);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.38, 12), pantsMat); sh.position.y = -0.19;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.25), shoeMat); shoe.position.set(0, -0.4, -0.04);
    kp.add(sh, shoe); hp.add(th, kp); root.add(hp);
    return { hip: hp, knee: kp };
  }
  const legL = makeLeg(-1), legR = makeLeg(1);
  return { group: root, armL, armR, legL, legR, pistolMesh, rifleMesh, muzzleFlash };
}

// 2. Kenneyモデル＋タイヤ回転・前輪ステアリング対応の車両生成
export function createVehicle(type, colorHex, x, z, rotY, hasDriver = false) {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = rotY;

  const paintMat = new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.6, roughness: 0.25 });
  const mainBody = new THREE.Group();
  const wheels = [];
  const frontWheelPivots = [];

  function attachGlbModel(sourceModel) {
    const clone = sourceModel.clone();
    clone.rotation.y = Math.PI; // 前向き（-Z方向）に合わせる
    clone.scale.set(1.9, 1.9, 1.9);

    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
      // Kenneyモデルのタイヤパーツ（wheel-front / wheel-back）を検出して回転＆ステアリング可能にする
      if (child.name && child.name.toLowerCase().includes('wheel')) {
        if (child.name.toLowerCase().includes('front')) {
          const steerPivot = new THREE.Group();
          steerPivot.position.copy(child.position);
          child.position.set(0, 0, 0);
          child.parent.add(steerPivot);
          steerPivot.add(child);
          frontWheelPivots.push(steerPivot);
        }
        wheels.push(child);
      }
    });
    mainBody.add(clone);
  }

  const useSecond = (type === 'suv' || type === 'truck' || type === 'police');
  if (useSecond && cachedCar2Model) {
    attachGlbModel(cachedCar2Model);
  } else if (cachedCarModel) {
    attachGlbModel(cachedCarModel);
  } else {
    const targetFile = useSecond ? './car2.glb' : './car.glb';
    loader.load(targetFile, (gltf) => attachGlbModel(gltf.scene), undefined, () => {
      loader.load('./car.glb', (gltf) => attachGlbModel(gltf.scene));
    });
  }

  const doorPivotL = new THREE.Group();
  root.add(mainBody, doorPivotL);

  let driver = null;
  if (hasDriver) {
    driver = createRealisticHuman(Math.random() * 0xffffff, 0x1e272e, false);
    driver.group.position.set(-0.4, 0.35, 0.1);
    driver.group.scale.setScalar(0.82);
    root.add(driver.group);
  }

  const name = type === 'police' ? 'パトカー' : type === 'suv' ? 'SUV' : type === 'truck' ? 'トラック' : 'スポーツカー';
  const maxSpeed = type === 'supercar' ? 0.052 : 0.042;
  const maxHp = type === 'supercar' ? 100 : 140;

  return {
    root, mainBody, wheels, frontWheelPivots, steerAngle: 0,
    doorPivotL, paintMat, sirenRed: null, sirenBlue: null,
    driver, isNpc: hasDriver, type, name, maxSpeed, speed: 0, hp: maxHp, maxHp,
    isDestroyed: false, doorOpenTimer: 0, baseSpeed: 0.28 + Math.random() * 0.14
  };
}
