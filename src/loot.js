
export class Loot {
  constructor(THREE, scene, spawnPoints = []) {
    this.THREE = THREE;
    this.scene = scene;
    this.spawnPoints = spawnPoints;

    this.items = [];
    this.nearby = null;
    this.pickupDistance = 3;

    this.textures = new Map();

    this.definitions = [
      {
        id: 'kit-cura',
        name: 'Kit de primeiros socorros',
        type: 'cura',
        color: '#d84b4b',
        symbol: '+',
        stackable: true,
        slots: 1,
        quantity: 1
      },
      {
        id: 'suprimentos',
        name: 'Suprimentos',
        type: 'suprimento',
        color: '#d6a747',
        symbol: 'S',
        stackable: true,
        slots: 1,
        quantity: 1
      },
      {
        id: 'mochila-pequena',
        name: 'Mochila pequena',
        type: 'mochila',
        backpack: 'pequena',
        color: '#4b91d1',
        symbol: 'P',
        slots: 1,
        quantity: 1
      },
      {
        id: 'mochila-media',
        name: 'Mochila média',
        type: 'mochila',
        backpack: 'media',
        color: '#3978b8',
        symbol: 'M',
        slots: 1,
        quantity: 1
      },
      {
        id: 'mochila-grande',
        name: 'Mochila grande',
        type: 'mochila',
        backpack: 'grande',
        color: '#28558c',
        symbol: 'G',
        slots: 1,
        quantity: 1
      }
    ];
  }

  createTexture(item) {
    if (this.textures.has(item.id)) {
      return this.textures.get(item.id);
    }

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;

    const ctx = canvas.getContext('2d');

    ctx.fillStyle = item.color;
    ctx.fillRect(0, 0, 128, 128);

    // Textura de tecido
    for (let i = 0; i < 220; i++) {
      const x = Math.random() * 128;
      const y = Math.random() * 128;

      ctx.fillStyle = Math.random() > 0.5
        ? '#ffffff18'
        : '#00000018';

      ctx.fillRect(x, y, 2, 2);
    }

    // Bordas
    ctx.strokeStyle = '#17202a';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 120, 120);

    // Detalhes
    ctx.fillStyle = '#202830';
    ctx.fillRect(12, 12, 104, 12);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 66px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.symbol, 64, 72);

    ctx.fillStyle = '#ffffffaa';
    ctx.fillRect(12, 105, 104, 5);

    const texture = new this.THREE.CanvasTexture(canvas);
    texture.colorSpace = this.THREE.SRGBColorSpace;
    texture.anisotropy = 2;

    this.textures.set(item.id, texture);

    return texture;
  }

  createMesh(item, x, z) {
    const THREE = this.THREE;

    const group = new THREE.Group();

    const texture = this.createTexture(item);

    const material = new THREE.MeshLambertMaterial({
      map: texture
    });

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.55, 0.8),
      material
    );

    body.castShadow = false;
    body.receiveShadow = false;

    group.add(body);

    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.07, 0.84),
      new THREE.MeshLambertMaterial({
        color: 0x252a30
      })
    );

    strap.position.y = -0.12;
    group.add(strap);

    group.position.set(x, 0.55, z);

    this.scene.add(group);

    return group;
  }

  spawn(x, z, definition = null) {
    const item = definition ||
      this.definitions[
        Math.floor(Math.random() * this.definitions.length)
      ];

    const mesh = this.createMesh(item, x, z);

    const drop = {
      mesh,
      item: { ...item },
      baseY: 0.55,
      phase: Math.random() * Math.PI * 2,
      rotationSpeed: 0.5 + Math.random() * 0.5
    };

    this.items.push(drop);

    return drop;
  }

  spawnAll(points = this.spawnPoints) {
    this.clear();

    if (!points || points.length === 0) return;

    const available = [...points];

    // Embaralha os pontos
    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));

      [available[i], available[j]] =
        [available[j], available[i]];
    }

    // Garante uma quantidade inicial de itens
    const count = Math.min(
      available.length,
      Math.max(4, Math.ceil(available.length * 0.65))
    );

    for (let i = 0; i < count; i++) {
      const point = available[i];

      const x = Array.isArray(point) ? point[0] : point.x;
      const z = Array.isArray(point) ? point[1] : point.z;

      if (!Number.isFinite(x) || !Number.isFinite(z)) {
        continue;
      }

      this.spawn(x, z);
    }
  }

  update(dt, playerPosition) {
    this.nearby = null;

    let closestDistance = this.pickupDistance;

    for (const drop of this.items) {
      drop.phase += dt * 2;

      drop.mesh.rotation.y += dt * drop.rotationSpeed;

      drop.mesh.position.y =
        drop.baseY + Math.sin(drop.phase) * 0.09;

      const dx = drop.mesh.position.x - playerPosition.x;
      const dz = drop.mesh.position.z - playerPosition.z;

      const distance = Math.hypot(dx, dz);

      if (distance < closestDistance) {
        closestDistance = distance;
        this.nearby = drop;
      }
    }
  }

  getNearby() {
    return this.nearby ? this.nearby.item : null;
  }

  collect(inventory) {
    if (!this.nearby) return false;

    const drop = this.nearby;

    if (!inventory.add(drop.item)) {
      return false;
    }

    this.scene.remove(drop.mesh);

    drop.mesh.traverse(object => {
      if (object.geometry) {
        object.geometry.dispose();
      }

      // A textura é compartilhada e não deve ser descartada aqui.
      if (object.material && object.material !== undefined) {
        if (Array.isArray(object.material)) {
          object.material.forEach(material => material.dispose());
        } else {
          object.material.dispose();
        }
      }
    });

    const index = this.items.indexOf(drop);

    if (index !== -1) {
      this.items.splice(index, 1);
    }

    this.nearby = null;

    return true;
  }

  clear() {
    for (const drop of this.items) {
      this.scene.remove(drop.mesh);

      drop.mesh.traverse(object => {
        if (object.geometry) {
          object.geometry.dispose();
        }

        if (object.material) {
          if (Array.isArray(object.material)) {
            object.material.forEach(material => material.dispose());
          } else {
            object.material.dispose();
          }
        }
      });
    }

    this.items = [];
    this.nearby = null;
  }
}
