
export class Loot {
  constructor(THREE, scene, spawnPoints = []) {
    this.THREE = THREE;
    this.scene = scene;
    this.spawnPoints = spawnPoints;
    this.items = [];
    this.nearby = null;
    this.pickupDistance = 2.8;

    this.definitions = [
      {
        id: 'kit-cura',
        name: 'Kit de primeiros socorros',
        type: 'cura',
        color: 0x42c878,
        stackable: true,
        slots: 1,
        quantity: 1
      },
      {
        id: 'suprimentos',
        name: 'Suprimentos',
        type: 'suprimento',
        color: 0xe0b84d,
        stackable: true,
        slots: 1,
        quantity: 1
      },
      {
        id: 'mochila-pequena',
        name: 'Mochila pequena',
        type: 'mochila',
        backpack: 'pequena',
        color: 0x4b91d1,
        slots: 1,
        quantity: 1
      },
      {
        id: 'mochila-media',
        name: 'Mochila média',
        type: 'mochila',
        backpack: 'media',
        color: 0x3978b8,
        slots: 1,
        quantity: 1
      },
      {
        id: 'mochila-grande',
        name: 'Mochila grande',
        type: 'mochila',
        backpack: 'grande',
        color: 0x28558c,
        slots: 1,
        quantity: 1
      }
    ];
  }

  spawn(x, z, definition = null) {
    const item = definition || this.definitions[
      Math.floor(Math.random() * this.definitions.length)
    ];

    const geometry = new this.THREE.BoxGeometry(
      0.65, 0.45, 0.65
    );

    const material = new this.THREE.MeshLambertMaterial({
      color: item.color
    });

    const mesh = new this.THREE.Mesh(geometry, material);

    mesh.position.set(x, 0.45, z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    this.scene.add(mesh);

    const drop = {
      mesh,
      item: { ...item },
      baseY: 0.45,
      phase: Math.random() * Math.PI * 2
    };

    this.items.push(drop);

    return drop;
  }

  spawnAll(points = this.spawnPoints) {
    this.clear();

    for (const point of points) {
      if (Math.random() > 0.65) continue;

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

      drop.mesh.rotation.y += dt * 0.8;
      drop.mesh.position.y =
        drop.baseY + Math.sin(drop.phase) * 0.08;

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
    return this.nearby
      ? this.nearby.item
      : null;
  }

  collect(inventory) {
    if (!this.nearby) return false;

    const drop = this.nearby;

    if (!inventory.add(drop.item)) {
      return false;
    }

    this.scene.remove(drop.mesh);

    drop.mesh.geometry.dispose();
    drop.mesh.material.dispose();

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
      drop.mesh.geometry.dispose();
      drop.mesh.material.dispose();
    }

    this.items = [];
    this.nearby = null;
  }
}
