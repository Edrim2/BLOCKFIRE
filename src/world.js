
export function createWorld(THREE, scene) {
  const colliders = [];
  const targets = [];

  const material = (color) =>
    new THREE.MeshLambertMaterial({ color });

  // Chão da cidade
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    material(0x59636b)
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.1;
  scene.add(ground);

  // Estrada central
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 180),
    material(0x30343a)
  );
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0;
  scene.add(road);

  // Calçadas
  for (const x of [-11, 11]) {
    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(4, 0.25, 180),
      material(0x92999b)
    );
    sidewalk.position.set(x, 0.1, 0);
    scene.add(sidewalk);
  }

  // Prédios low-poly
  const buildings = [
    [-19, -15, 12, 22, 0x9c755b],
    [19, -15, 14, 18, 0x647d91],
    [-21, 18, 16, 27, 0xb1a17c],
    [21, 20, 12, 24, 0x777b87],
    [-35, 0, 18, 30, 0x8b695b],
    [35, 5, 20, 25, 0x637b70],
    [-15, 48, 14, 20, 0x9a8b75],
    [17, 52, 18, 28, 0x778b9b],
    [-38, 55, 15, 22, 0x8d7866],
    [38, 58, 16, 30, 0x777b87]
  ];

  for (const [x, z, width, height, color] of buildings) {
    const building = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, 14),
      material(color)
    );

    building.position.set(x, height / 2, z);
    scene.add(building);

    colliders.push({
      minX: x - width / 2,
      maxX: x + width / 2,
      minZ: z - 7,
      maxZ: z + 7
    });

    // Janelas
    const windowMaterial = material(0x9ed4df);

    for (let y = 3; y < height - 2; y += 4) {
      for (let wx = -width / 2 + 2; wx < width / 2 - 1; wx += 4) {
        const windowMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 2, 0.12),
          windowMaterial
        );

        windowMesh.position.set(x + wx, y, z + 7.06);
        scene.add(windowMesh);
      }
    }
  }

  // Alvos de treinamento
  for (let i = 0; i < 6; i++) {
    const target = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 2, 1.2),
      material(0xe34d4d)
    );

    target.position.set(
      -5 + (i % 3) * 5,
      1,
      -25 - Math.floor(i / 3) * 7
    );

    scene.add(target);
    targets.push(target);
  }

  return { colliders, targets };
}
