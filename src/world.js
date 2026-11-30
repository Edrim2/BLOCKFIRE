

export function createWorld(THREE, scene) {
  const colliders = [];
  const targets = [];

  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const CONE = new THREE.ConeGeometry(1, 1, 6);
  const materials = new Map();

  const mat = (color) => {
    if (!materials.has(color)) {
      materials.set(color, new THREE.MeshLambertMaterial({ color }));
    }
    return materials.get(color);
  };

  // Bloco com posição e tamanho. Se collide for true, vira colisor AABB.
  const block = (x, y, z, sx, sy, sz, color, collide = false) => {
    const mesh = new THREE.Mesh(BOX, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    scene.add(mesh);

    if (collide) {
      colliders.push({
        minX: x - sx / 2,
        maxX: x + sx / 2,
        minZ: z - sz / 2,
        maxZ: z + sz / 2
      });
    }
    return mesh;
  };

  // Cone decorativo (copa das árvores). Sem colisor.
  const cone = (x, y, z, radius, height, color) => {
    const mesh = new THREE.Mesh(CONE, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(radius, height, radius);
    scene.add(mesh);
  };

  // Chão e cruzamento
  block(0, -0.1, 0, 200, 0.2, 200, 0x59636b);
  block(0, 0.02, 0, 14, 0.04, 140, 0x30343a); // rua norte-sul
  block(0, 0.03, 0, 140, 0.04, 14, 0x30343a); // rua leste-oeste

  // Faixas centrais da rua norte-sul (só decoração)
  for (let z = -56; z <= 56; z += 8) {
    block(0, 0.05, z, 0.3, 0.02, 3, 0xf2f2f2);
  }

  // Casa com interior: paredes, porta, divisória, piso, teto, cama e mesa.
  // door: 'z-', 'z+', 'x-' ou 'x+' indica a parede que tem a porta.
  const house = ({ x, z, w, d, h, color, door, furniture = true }) => {
    const t = 0.3;
    const gap = 1.8;
    const hw = w / 2;
