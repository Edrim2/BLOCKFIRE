
export class Loot {
  constructor(THREE, scene, spawnPoints = []) {
    this.THREE = THREE;
    this.scene = scene;
    this.spawnPoints = spawnPoints;

    this.items = [];
    this.nearby = null;
    this.pickupDistance = 3;

    this.textures = new Map();
    this.materials = new Map();

    this.geometry = {
      box: new THREE.BoxGeometry(0.8, 0.55, 0.8),
      band: new THREE.BoxGeometry(0.84, 0.07, 0.84),
      detail: new THREE.BoxGeometry(0.12, 0.12, 0.12)
    };

    this.darkMaterial = new THREE.MeshLambertMaterial({
      color: 0x252a30
    });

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
        stackable: false,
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
        stackable: false,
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
        stackable: false,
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
    canvas.width = 256;
    canvas.height = 256;

    const ctx = canvas.getContext('2d');

    if (!ctx) return null;

    // Fundo principal.
    ctx.fillStyle = item.color;
    ctx.fillRect(0, 0, 256, 256);

    // Degradê para dar profundidade.
    const gradient = ctx.createLinearGradient(0, 0, 256, 256);
    gradient.addColorStop(0, '#ffffff44');
    gradient.addColorStop(1, '#00000066');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);

    // Textura visual.
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0
        ? '#ffffff20'
        : '#00000020';

      const x = Math.random() * 256;
      const y = Math.random() * 256;

      ctx.fillRect(x, y, 3, 3);
    }

    // Moldura externa.
    ctx.strokeStyle = '#17202a';
    ctx.lineWidth = 15;
    ctx.strokeRect(8, 8, 240, 240);

    // Faixa superior.
    ctx.fillStyle = '#202830';
    ctx.fillRect(18, 18, 220, 28);

    // Símbolo central.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 150px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.symbol, 128, 140);

    // Faixa inferior.
    ctx.fillStyle = '#202830';
    ctx.fillRect(18, 218, 220, 20);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(30, 224, 196, 5);

    const texture = new this.THREE.CanvasTexture(canvas);

    texture.colorSpace = this.THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;

    this.textures.set(item.id, texture);

    return texture;
  }

  getMaterial(item) {
    if (this.materials.has(item.id)) {
      return this.materials.get(item.id);
    }

    const texture = this.createTexture(item);

    const material = new this.THREE.MeshLambertMaterial({
      map: texture,
      color: 0xffffff
    });

    this.materials.set(item.id, material);

    return material;
  }

  createMesh(item, x, z) {
    const THREE = this.THREE;
    const group = new THREE.Group();

    const body = new THREE.Mesh(
      this.geometry.box,
      this.getMaterial(item)
    );

    body.castShadow = false;
    body.receiveShadow = false;
    body.userData.lootItem = item;

    group.add(body);

    const strap = new THREE.Mesh(
      this.geometry.band,
      this.darkMaterial
    );

    strap.position.y = -0.12;
    group.add(strap);

    // Pequenos detalhes laterais.
    for (const side of [-1, 1]) {
      const detail = new THREE.Mesh(
        this.geometry.detail,
        this.darkMaterial
      );

      detail.position.set(side * 0.34, 0.12, 0.34);
      group.add(detail);
    }

    group.position.set(x, 0.55, z);

    this.scene.add(group);

    return group;
  }

  spawn(x, z, definition = null) {
    const source = definition ||
      this.definitions[
        Math.floor(Math.random() * this.definitions.length)
      ];

    const item = { ...source };
    const mesh = this.createMesh(item, x, z);

    const drop = {
      mesh,
      item,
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

    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));

      [available[i], available[j]] =
        [available[j], available[i]];
    }

    const count = Math.min(
      available.length,
      Math.max(4, Math.ceil(available.length * 0.65))
    );

    for (let i = 0; i < count; i++) {
      const point = available[i];

      const x = Array.isArray(point) ? point[0] : point.x;
      const z = Array.isArray(point) ? point[1] : point.z;

      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;

      this.spawn(x, z);
    }
  }

  update(dt, playerPosition) {
    this.nearby = null;

    if (!playerPosition) return;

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
    if (!this.nearby || !inventory) return false;

    const drop = this.nearby;

    if (!inventory.add(drop.item)) {
      return false;
    }

    this.scene.remove(drop.mesh);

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
    }

    this.items = [];
    this.nearby = null;

    // Recursos compartilhados são liberados uma única vez.
    for (const material of this.materials.values()) {
      material.dispose();
    }

    for (const texture of this.textures.values()) {
      texture.dispose();
    }

    this.materials.clear();
    this.textures.clear();
  }
}
