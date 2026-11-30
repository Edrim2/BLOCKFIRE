// Modo Squad: mapa híbrido e pequeno (pátio com rampa em escada, deque elevado, prédio com
// escada até o telhado, blocos de cobertura e muros baixos). Fica longe da cidade, em (600, 600).
// Rodadas: quem elimina o time adversário vence a rodada e ganha 1 ponto. Vence a partida
// quem chegar a 7 pontos. Zona que encolhe, suprimentos, aliados e inimigos com papéis próprios.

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
const WIN_POINTS = 7;
const ROUND_PAUSE = 3;
const RESPAWN_TIME = 3;
const PLAYER_SPAWN = { x: OX, z: OZ - 30 };

// Fases da zona, contadas a partir do início de cada rodada
const PHASES = [
  { at: 0, radius: 40 },
  { at: 30, radius: 28 },
  { at: 60, radius: 16 },
  { at: 90, radius: 8 },
  { at: 120, radius: 3 }
];

const ENEMY_SPAWNS = [
  [-36, -36], [36, -36], [-36, 36], [36, 36], [0, -38], [0, 38],
  [-38, 0], [38, 0], [-22, 22], [22, -22], [30, 30], [-30, -30]
];

const SAVE_KEY = 'blockfire-squad';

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
  deco(0, -0.1, 0, 90, 0.2, 90, 0x7a7a74);     // chão
  deco(-8, 0.02, 0, 26, 0.04, 18, 0x4f4a44);   // faixa escura do pátio

  // Rampa em escada, de x -20 a -8, que sobe até o deque
  for (let i = 0; i < 6; i++) {
    solid(-20 + i * 2 + 1, 0, 2, (i + 1) * 0.5, 12, 0x9a9488);
  }
  // Deque elevado, ligado ao topo da rampa
  solid(-4, 0, 8, 3, 12, 0xb9b3a7);

  // Prédio central e escada até o telhado
  solid(16, 0, 12, 6, 12, 0xb9b3a7);
  for (let i = 0; i < 12; i++) {
    solid(3 + i * 0.583 + 0.29, 0, 0.6, (i + 1) * 0.5, 10, 0x8f8a80);
  }

  // Blocos de cobertura espalhados, fora do pátio e do prédio
  const coverColors = [0x5d5a54, 0x6b6660, 0x7b7468];
  for (let i = 0; i < 10; i++) {
    let x = 0;
    let z = 0;
    for (let tries = 0; tries < 20; tries++) {
      x = (rnd() * 2 - 1) * 34;
      z = (rnd() * 2 - 1) * 34;
      const nearCenter = Math.abs(x) < 7 && Math.abs(z) < 7;
      const nearDeque = x > -12 && x < 2 && z > -8 && z < 8;
      const nearBuilding = Math.abs(x - 16) < 8 && Math.abs(z) < 8;
      if (!nearCenter && !nearDeque && !nearBuilding) break;
    }
    const h = [1.2, 1.2, 2.4][i % 3];
    solid(x, z, 3, h, 3, coverColors[i % 3]);
  }

  // Muros baixos (dá para escalar pulando)
  solid(-24, 16, 10, 1.1, 0.6, 0x6b6660);
  solid(24, -20, 0.6, 1.1, 10, 0x6b6660);
  solid(-16, -28, 8, 1.1, 0.6, 0x6b6660);
  solid(26, 24, 9, 1.1, 0.6, 0x6b6660);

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
  for (let i = 0; i < 12; i++) {
    const x = OX + (rnd() * 2 - 1) * 30;
    const z = OZ + (rnd() * 2 - 1) * 30;
    const type = i % 2 ? 'ammo' : 'heal';
    const pm = new THREE.Mesh(
      BOX,
      new THREE.MeshLambertMaterial({ color: type === 'heal' ? 0x3fd06b : 0xffd34d })
    );
    pm.scale.set(0.7, 0.7, 0.7);
    pm.position.set(x, 0.7, z);
    scene.add(pm);
    pickups.push({ mesh: pm, type, taken: false, baseY: 0.7 });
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
    const blockedAt = (x, z) => colliders.some(co =>
      x + r > co.minX && x - r < co.maxX && z + r > co.minZ && z - r < co.maxZ && (co.top ?? 99) > 0.6
    );
    if (!blockedAt(a.x + dx, a.z)) a.x += dx;
    if (!blockedAt(a.x, a.z + dz)) a.z += dz;
  };

  let allyDmgMul = 1;
  let allyHpMax = 100;

  const updateAllies = (dt, pos, enemies) => {
    allies.forEach((a, i) => {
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
      let foeDist = 40;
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
        // Avança e fica a uns 10 metros do inimigo
        const dx = a.x - foe.x;
        const dz = a.z - foe.z;
        const d = Math.hypot(dx, dz) || 1;
        tx = foe.x + (dx / d) * 10;
        tz = foe.z + (dz / d) * 10;
      } else if (role === 'flanco' && foe) {
        // Contorna o inimigo pelo lado, a uns 8 metros de distância
        const dx = foe.x - pos.x;
        const dz = foe.z - pos.z;
        const d = Math.hypot(dx, dz) || 1;
        const side = i === 2 ? 1 : -1;
        tx = foe.x + (-dz / d) * 8 * side;
        tz = foe.z + (dx / d) * 8 * side;
      } else if (role === 'cobertura' && foe && foeDist < 22) {
        // Segura a posição perto do jogador e atira
        hold = true;
      } else {
        // Acompanha o jogador, cada um do seu jeito
        const angles = [2.6, -2.6, 0];
        const dist = [5, 6, 8];
        const ang = angles[i % 3];
        tx = pos.x + Math.sin(ang) * dist[i % 3] * -1;
        tz = pos.z + Math.cos(ang) * dist[i % 3] * -1;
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

  // ---------- Partida ----------
  let active = false;
  let t = 0;
  let ours = 0;
  let theirs = 0;
  let roundPause = 0;
  let respawnT = 0;
  let matchOver = false;

  const placeEnemies = (enemies) => {
    for (const e of enemies.list) scene.remove(e.group);
    enemies.list.length = 0;
    enemies.hitboxes.length = 0;
    enemies.noRevive = true;
    for (const [x, z] of ENEMY_SPAWNS) enemies.spawn(OX + x, OZ + z);
  };

  // Começa uma rodada: reseta inimigos, aliados, suprimentos, zona e o jogador
  const startRound = (enemies, player) => {
    placeEnemies(enemies);

    if (!allies.length) {
      for (let i = 0; i < 3; i++) allies.push(makeAlly());
    }
    enemies.allies.length = 0;
    for (const a of allies) {
      a.x = PLAYER_SPAWN.x;
      a.z = PLAYER_SPAWN.z - 4;
      a.hp = allyHpMax;
      a.dead = false;
      a.cd = 0.5;
      if (!a.group.parent) scene.add(a.group);
      enemies.allies.push(a);
    }

    for (const pk of pickups) {
      if (pk.taken) {
        pk.taken = false;
        scene.add(pk.mesh);
      }
    }

    camera.position.set(PLAYER_SPAWN.x, 1.7, PLAYER_SPAWN.z);
    player.feetY = 0;
    player.velocity.set(0, 0, 0);
    state.hp = 100;

    t = 0;
    phase = -1;
    respawnT = 0;
    roundPause = 0;
  };

  // Entra no modo: zera o placar e começa a primeira rodada
  const enter = (enemies, player, diff = {}) => {
    const en = DIFFICULTY.enemy[diff.enemy] || DIFFICULTY.enemy.normal;
    const tm = DIFFICULTY.team[diff.team] || DIFFICULTY.team.normal;
    enemies.tuning = { hp: en.hp, aim: en.aim, cd: en.cd };
    allyHpMax = tm.allyHp;
    allyDmgMul = tm.allyDmg;

    ours = 0;
    theirs = 0;
    matchOver = false;
    active = true;
    startRound(enemies, player);
  };

  // Salva as rodadas vencidas, para virar moedas depois
  const saveResult = (won) => {
    let data = { rodadas: 0, partidas: 0, vitorias: 0 };
    try {
      data = { ...data, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') };
    } catch (err) {
      // Sem dados salvos, começa do zero
    }
    data.rodadas += ours;
    data.partidas += 1;
    if (won) data.vitorias += 1;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (err) {
      // Sem armazenamento, o resultado vale só nesta sessão
    }
  };

  // Retorna 'idle', 'playing', 'won_round', 'lost_round', 'respawn', 'match_won' ou 'match_lost'
  const update = (dt, pos, enemies, weapon, player) => {
    for (let i = shots.length - 1; i >= 0; i--) {
      shots[i].life -= dt;
      if (shots[i].life <= 0) {
        scene.remove(shots[i].mesh);
        shots[i].mesh.geometry.dispose();
        shots.splice(i, 1);
      }
    }

    if (!active || matchOver) return 'idle';

    // Pausa entre rodadas: o próximo começa sozinho
    if (roundPause > 0) {
      roundPause -= dt;
      if (roundPause <= 0) startRound(enemies, player);
      return 'idle';
    }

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
    if (state.hp > 0 && dist > PHASES[phase].radius) state.hp = Math.max(0, state.hp - 5 * dt);

    // Suprimentos
    for (const pk of pickups) {
      if (pk.taken) continue;
      pk.mesh.rotation.y += dt * 2;
      pk.mesh.position.y = pk.baseY + Math.sin(t * 3 + pk.baseY) * 0.15;
      if (state.hp > 0 && Math.hypot(pos.x - pk.mesh.position.x, pos.z - pk.mesh.position.z) < 1.8) {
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

    // Vitória na rodada: todos os inimigos caíram
    if (!enemies.list.some(e => e.alive)) {
      ours += 1;
      roundPause = ROUND_PAUSE;
      if (ours >= WIN_POINTS) {
        matchOver = true;
        saveResult(true);
        return 'match_won';
      }
      return 'won_round';
    }

    // Morte do jogador
    if (state.hp <= 0) {
      const alliesAlive = allies.some(a => a.hp > 0);
      if (alliesAlive) {
        respawnT += dt;
        if (respawnT >= RESPAWN_TIME) {
          respawnT = 0;
          camera.position.set(PLAYER_SPAWN.x, 1.7, PLAYER_SPAWN.z);
          player.feetY = 0;
          player.velocity.set(0, 0, 0);
          state.hp = 100;
          return 'respawn';
        }
        return 'playing';
      }

      // Sem jogador e sem aliados: o time adversário vence a rodada
      theirs += 1;
      roundPause = ROUND_PAUSE;
      if (theirs >= WIN_POINTS) {
        matchOver = true;
        saveResult(false);
        return 'match_lost';
      }
      return 'lost_round';
    }

    return 'playing';
  };

  const getScore = () => ({ ours, theirs });

  return { enter, update, getScore, spawn: PLAYER_SPAWN };
}
