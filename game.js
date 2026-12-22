    // プレイヤー操作（リアルグリップ＆ステアリング物理）
    if (isDriving) {
      if (!currentCar.isDestroyed) {
        if (keys['KeyW'] || keys['ArrowUp']) currentCar.speed += currentCar.maxSpeed;
        if (keys['KeyS'] || keys['ArrowDown']) currentCar.speed -= currentCar.maxSpeed * 0.8;
      }
      // 路面グリップ摩擦（スッと自然に減速して横滑りを防ぐ）
      currentCar.speed *= 0.94;

      // ステアリング角度（滑らかにハンドルを切る・戻す）
      let targetSteer = 0;
      if (keys['KeyA'] || keys['ArrowLeft']) targetSteer = 0.45;
      if (keys['KeyD'] || keys['ArrowRight']) targetSteer = -0.45;
      currentCar.steerAngle += (targetSteer - currentCar.steerAngle) * 0.18;

      // 前輪タイヤを左右に曲げる
      if (currentCar.frontWheelPivots) {
        currentCar.frontWheelPivots.forEach(p => { p.rotation.y = currentCar.steerAngle; });
      }

      // 車速に応じた旋回（アッカーマン・ステアリング風）
      if (Math.abs(currentCar.speed) > 0.005) {
        const turnRate = currentCar.steerAngle * 0.095 * Math.min(1, Math.abs(currentCar.speed) * 4);
        currentCar.root.rotation.y += turnRate * Math.sign(currentCar.speed);
      }

      // カーブ時の車体ロール（外側に少し傾く）＆加減速ピッチ
      currentCar.mainBody.rotation.z = -currentCar.steerAngle * currentCar.speed * 0.18;
      currentCar.mainBody.rotation.x = currentCar.speed * 0.04;

      // 全タイヤの回転（Kenneyモデルは180度反転しているため+方向で前進回転）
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
    }
