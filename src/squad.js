// Modo Squad: mapa híbrido (pátio com rampa em escada, deque elevado, prédio com escada
// até o telhado, blocos de cobertura e muros baixos). Fica longe da cidade, em (600, 600).
// Tem zona que encolhe, suprimentos pelo mapa e três aliados que seguem o jogador.

// Níveis de dificuldade: inimigos e seu time (aliados)
export const DIFFICULTY = {
  enemy: {
    facil: { hp: 0.7, aim: 0.6, cd: 1.4 },
    normal: { hp: 1, aim: 1, cd: 1 },
    dificil: { hp: 1.4, aim: 1.25, cd: 0.75 }
  },
  team: {
    facil: { allyHp: 150, allyDmg: 1.4 },
    normal: { allyHp: 100, allyDmg: 1 },
    dificil: { allyHp: 60, allyDmg: 0.7 }
  }
};

const OX = 600;
const OZ = 600;

const PHASES = [
  { at: 0, radius: 75 },
  { at: 45, radius: 55 },
  { at: 90, radius: 30 },
  { at: 135, radius: 12 },
  { at: 170, radius: 3 }
];

const ENEMY_SPAWNS = [
  [-50, -50], [50, -50], [-50, 50], [50, 50], [0, -55], [0, 55],
  [-55, 0], [55, 0], [-30, 30], [30, -30], [35, 35], [-35, -35]
];

export function createSquad(THREE, scene, world, state, camera) {
  const colliders = world.colliders;
  const items = [];
  const BOX = new THREE.BoxGeometry(1, 1, 1);

  // Números pseudoaleatórios fixos: o mapa é igual em todos os celulares
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  // Bloco sólido com altura: pode ser escalado se o topo for baixo
  const solid = (x, z, sx, h, sz, color) => {
    items.push({ x: OX + x, y: h / 2, z: OZ + z, sx, sy: h, sz, color });
    colliders.push({
      minX: OX + x - sx / 2,
      maxX: OX + x + sx / 2,
      minZ: OZ + z - sz / 2,
      maxZ: OZ + z + sz / 2,
      top: h
    });
  };

  // Só visual, sem colisão
  const deco = (x, y, z, sx, sy, sz, color) => {
    items.push({ x: OX + x, y, z: OZ + z, sx, sy, sz, color });
  };

  // ---------- Mapa ----------
  deco(0, -0.1, 0, 160, 0.2, 160, 0x7a7a74);       // chão
  deco(-10, 0.02, 0, 40, 0.04, 26, 0x4f4a44);      // faixa escura do pátio

  // Rampa em escada, de x -24 a -12, que sobe até o deque
  for (let i = 0; i < 6; i++) {
    solid(-24 + i * 2 + 1, 0, 2, (i + 1) * 0.5, 12, 0x9a9488);
  }
  // Deque elevado, ligado ao topo da rampa
  solid(-7, 0, 10, 3, 12, 0xb9b3a7);

  // Prédio central e escada até o telhado
  solid(20, 0, 14, 6, 14, 0xb9b3a7);
  for (let i = 0; i < 12; i++) {
    solid(5 + i * 0.667 + 0.33, 0, 0.67, (i + 1) * 0.5, 10, 0x8f8a80);
  }

  // Blocos de cobertura espalhados, fora do pátio central
  const coverColors = [0x5d5a54, 0x6b6660, 0x7b7468];
  for (let i = 0; i < 14; i++) {
    let x = 0;
    let z = 0;
    for (let tries = 0; tries < 20; tries++) {
      x = (rnd() * 2 - 1) * 48;
      z = (rnd() * 2 - 1) * 48;
      const nearCenter = Math.abs(x) < 9 && Math.abs(z) < 9;
      const nearDeque = x > -14 && x < 0 && z > -8 && z < 8;
      const nearBuilding = Math.abs(x - 20) < 9 && Math.abs(z) < 9;
      if (!nearCenter && !nearDeque && !nearBuilding) break;
    }
    const h = [1.2, 1.2, 2.4][i % 3];
    solid(x, z, 3, h, 3, coverColors[i % 3]);
  }

  // Muros baixos (dá para escalar pulando)
  solid(-30, 20, 14, 1.1, 0.6, 0x6b6660);
  solid(30, -24, 0.6, 1.1, 14, 0x6b6660);
  solid(-22, -34, 10, 1.1, 0.6, 0x6b6660);
  solid(36, 30, 12, 1.1, 0.6, 0x6b6660);

  // Desenha tudo em um lote
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(BOX, whiteMat, items.length);
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  items.forEach((it, i) => {
    p.set(it.x, it.y, it.z);
    s.set(it.sx, it.sy, it.sz);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setHex(it.color));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);

  // ---------- Suprimentos ----------
  const pickups = [];
  for (let i = 0; i < 16; i++) {
    const x = OX + (rnd() * 2 - 1) * 50;
    const z = OZ + (rnd() * 2 - 1) * 50;
    const type = i % 2 ? 'ammo' : 'heal';
    const mesh = new THREE.Mesh(
      BOX,
      new THREE.MeshLambertMaterial({ color: type === 'heal' ? 0x3fd06b : 0xffd34d })
    );
    mesh.scale.set(0.7, 0.7, 0.7);
    mesh.position.set(x, 0.7, z);
    scene.add(mesh);
    pickups.push({ mesh, type, taken: false, baseY: 0.7 });
  }

  // ---------- Zona ----------
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0x3fa9ff,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  let zoneMesh = null;
  let phase = -1;

  const setZone = (radius) => {
    if (zoneMesh) {
      scene.remove(zoneMesh);
      zoneMesh.geometry.dispose();
    }
    zoneMesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 12, 48, 1, true), zoneMat);
    zoneMesh.position.set(OX, 6, OZ);
    scene.add(zoneMesh);
  };

  // ---------- Aliados ----------
  const allies = [];
  const allyBody = new THREE.MeshLambertMaterial({ color: 0x2f6fd0 });
  const allySkin = new THREE.MeshLambertMaterial({ color: 0xd9a77e });
  const allyLegs = new THREE.MeshLambertMaterial({ color: 0x2d3446 });

  const makeAlly = () => {
    const group = new THREE.Group();
    const parts = [
      [allyLegs, 0, 0.5, 0, 0.6, 1, 0.3],
      [allyBody, 0, 1.2, 0, 0.7, 0.9, 0.4],
      [allySkin, 0, 1.85, 0, 0.42, 0.42, 0.42]
    ];
    for (const [material, x, y, z, sx, sy, sz] of parts) {
      const part = new THREE.Mesh(BOX, material);
      part.position.set(x, y, z);
      part.scale.set(sx, sy, sz);
      group.add(part);
    }
    scene.add(group);
    return { group, x: OX, z: OZ, cd: 0.5, hp: 100, dead: false };
  };

  // Traçante azul dos aliados
  const shots = [];
  const tracer = (x1, y1, z1, x2, y2, z2) => {
    const a = new THREE.Vector3(x1, y1, z1);
    const b = new THREE.Vector3(x2, y2, z2);
    const len = a.distanceTo(b);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, len, 4),
      new THREE.MeshBasicMaterial({ color: 0x6cc4ff })
    );
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    scene.add(mesh);
    shots.push({ mesh, life: 0.1 });
  };

  // Papéis: cada aliado decide sozinho, de acordo com o seu papel
  const ROLES = ['ataque', 'cobertura', 'flanco'];

  // Anda sem atravessar paredes (objetos com topo acima de 0,6 bloqueiam)
  const moveAlly = (a, dx, dz) => {
    const r = 0.5;
    const blockedAt = (x, z) => colliders.some(c =>
      x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ && (c.top ?? 99) > 0.6
    );
    if (!blockedAt(a.x + dx, a.z)) a.x += dx;
    if (!blockedAt(a.x, a.z + dz)) a.z += dz;
  };

  const updateAllies = (dt, pos, enemies) => {
    allies.forEach((a, i) => {
      // Aliado caído: some do mapa
      if (a.hp <= 0) {
        if (!a.dead) {
          a.dead = true;
          scene.remove(a.group);
        }
        return;
      }

      const role = ROLES[i % ROLES.length];
      a.jT = (a.jT || 0) + dt;

      // Inimigo mais perto deste aliado (decisão individual)
      let foe = null;
      let foeDist = 45;
      for (const e of enemies.list) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - a.x, e.z - a.z);
        if (d < foeDist) {
          foeDist = d;
          foe = e;
        }
      }

      let tx = a.x;
      let tz = a.z;
      let hold = false;

      if (role === 'ataque' && foe) {
        // Avança e fica a uns 12 metros do inimigo
        const dx = a.x - foe.x;
        const dz = a.z - foe.z;
        const d = Math.hypot(dx, dz) || 1;
        tx = foe.x + (dx / d) * 12;
        tz = foe.z + (dz / d) * 12;
      } else if (role === 'flanco' && foe) {
        // Contorna o inimigo pelo lado, a uns 10 metros de distância
        const dx = foe.x - pos.x;
        const dz = foe.z - pos.z;
        const d = Math.hypot(dx, dz) || 1;
        const side = i === 2 ? 1 : -1;
        tx = foe.x + (-dz / d) * 10 * side;
        tz = foe.z + (dx / d) * 10 * side;
      } else if (role === 'cobertura' && foe && foeDist < 25) {
        // Segura a posição perto do jogador e atira
        hold = true;
      } else {
        // Acompanha o jogador, cada um do seu jeito
        const angles = [2.6, -2.6, 0];
        const dist = [6, 7, 9];
        const ang = angles[i % 3];
        tx = pos.x + Math.sin(ang) * dist[i % 3] * -1;
        tz = pos.z + Math.cos(ang) * dist[i % 3] * -1;
        // Pequeno balanço para não andar como robô
        tx += Math.sin(a.jT * 1.3 + i) * 0.8;
        tz += Math.cos(a.jT * 1.1 + i) * 0.8;
      }

      if (!hold) {
        const dx = tx - a.x;
        const dz = tz - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.8) {
          const step = Math.min(d, 6 * dt);
          moveAlly(a, (dx / d) * step, (dz / d) * step);
        }
      }

      // Olha para o inimigo mais perto, ou para o jogador
      const lookX = foe ? foe.x : pos.x;
      const lookZ = foe ? foe.z : pos.z;
      a.group.position.set(a.x, 0, a.z);
      a.group.rotation.y = Math.atan2(lookX - a.x, lookZ - a.z);

      // Tiro individual: o inimigo vivo mais perto com linha de visão livre
      a.cd -= dt;
      if (a.cd > 0) return;
      let best = null;
      let bestDist = 30;
      for (const e of enemies.list) {
        if (!e.alive) continue;
        const ed = Math.hypot(e.x - a.x, e.z - a.z);
        if (ed < bestDist && enemies.lineOfSight(a.x, a.z, e.x, e.z)) {
          bestDist = ed;
          best = e;
        }
      }
      if (best) {
        tracer(a.x, 1.4, a.z, best.x, 1.3, best.z);
        enemies.applyHit({ userData: { enemy: best, head: false } }, 14 * allyDmgMul);
        a.cd = 0.9 + Math.random() * 0.4;
      } else {
        a.cd = 0.4;
      }
    });
  };

  // ---------- Modo ----------
  let active = false;
  let allyDmgMul = 1;
  let allyHpMax = 100;
  let over = false;
  let t = 0;

  // Entra no mapa squad: limpa a cidade, cria inimigos e aliados
  const enter = (enemies, player, diff = {}) => {
    const en = DIFFICULTY.enemy[diff.enemy] || DIFFICULTY.enemy.normal;
    const tm = DIFFICULTY.team[diff.team] || DIFFICULTY.team.normal;
    enemies.tuning = { hp: en.hp, aim: en.aim, cd: en.cd };
    allyHpMax = tm.allyHp;
    allyDmgMul = tm.allyDmg;

    for (const e of enemies.list) scene.remove(e.group);
    enemies.list.length = 0;
    enemies.hitboxes.length = 0;
    enemies.noRevive = true;

    for (const [x, z] of ENEMY_SPAWNS) enemies.spawn(OX + x, OZ + z);

    if (!allies.length) {
      for (let i = 0; i < 3; i++) allies.push(makeAlly());
    }
    // Aliados voltam com vida cheia e entram na lista de alvos dos inimigos
    enemies.allies.length = 0;
    for (const a of allies) {
      a.x = OX;
      a.z = OZ - 4;
      a.hp = allyHpMax;
      a.dead = false;
      if (!a.group.parent) scene.add(a.group);
      enemies.allies.push(a);
    }

    camera.position.set(OX, 1.7, OZ - 42);
    player.feetY = 0;
    player.velocity.set(0, 0, 0);

    active = true;
    over = false;
    t = 0;
    phase = -1;
  };

  // Retorna 'playing', 'won', 'dead' ou 'idle'
  const update = (dt, pos, enemies, weapon) => {
    for (let i = shots.length - 1; i >= 0; i--) {
      shots[i].life -= dt;
      if (shots[i].life <= 0) {
        scene.remove(shots[i].mesh);
        shots[i].mesh.geometry.dispose();
        shots.splice(i, 1);
      }
    }

    if (!active || over) return 'idle';
    t += dt;

    // Fase da zona
    let p = 0;
    for (let i = 0; i < PHASES.length; i++) {
      if (t >= PHASES[i].at) p = i;
    }
    if (p !== phase) {
      phase = p;
      setZone(PHASES[p].radius);
    }

    // Fora da zona: perde vida
    const dist = Math.hypot(pos.x - OX, pos.z - OZ);
    if (dist > PHASES[phase].radius) state.hp -= 5 * dt;

    // Suprimentos
    for (const pk of pickups) {
      if (pk.taken) continue;
      pk.mesh.rotation.y += dt * 2;
      pk.mesh.position.y = pk.baseY + Math.sin(t * 3 + pk.baseY) * 0.15;
      if (Math.hypot(pos.x - pk.mesh.position.x, pos.z - pk.mesh.position.z) < 1.8) {
        pk.taken = true;
        scene.remove(pk.mesh);
        if (pk.type === 'heal') {
          state.hp = Math.min(100, state.hp + 40);
        } else {
          weapon.ammo = weapon.preset.mag;
        }
      }
    }

    updateAllies(dt, pos, enemies);

    if (!enemies.list.some(e => e.alive)) {
      over = true;
      return 'won';
    }
    if (state.hp <= 0) {
      over = true;
      return 'dead';
    }
    return 'playing';
  };

  return { enter, update, spawn: { x: OX, z: OZ - 42 } };
}
