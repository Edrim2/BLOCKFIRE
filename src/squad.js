// Modo Squad: mapa híbrido e pequeno (pátio com rampa em escada, deque elevado, prédio com
// escada até o telhado, blocos de cobertura e muros baixos). Fica longe da cidade, em (600, 600).
// Rodadas: quem elimina o time adversário vence a rodada e ganha 1 ponto. Vence a partida
// quem chegar a 7 pontos. Zona que encolhe, suprimentos, aliados e inimigos com papéis próprios.
//
// Caído e reviver: quando a vida do jogador ou de um aliado zera, ele fica caído por 30 s.
// Um companheiro de pé chega perto, levanta uma parede de gelo de cobertura e revive:
// ele levanta no mesmo lugar com 40% da vida. Se ninguém chegar a tempo, morre de vez.
// Se ninguém do time sobrar de pé, os caídos morrem juntos.

import { REVIVE, createTimerLabel, cancelRescue, chooseRescue, stepRescue, placeCoverWall } from './revive.js';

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
const ALLY_SPEED = 6;
const PLAYER_SPAWN = { x: OX, z: OZ - 30 };

// Fases da zona, contadas a partir do início de cada rodada.
// dps: dano por segundo de quem ficar fora (aumenta a cada fase)
const PHASES = [
  { at: 0, radius: 40, dps: 2 },
  { at: 30, radius: 28, dps: 5 },
  { at: 60, radius: 16, dps: 10 },
  { at: 90, radius: 8, dps: 15 },
  { at: 120, radius: 3, dps: 25 }
];

// Depois disso a rodada acaba: vence quem tiver mais gente de pé
export const ROUND_LIMIT_S = 150;

export function zonePhaseAt(t) {
  let ph = 0;
  for (let i = 0; i < PHASES.length; i++) {
    if (t >= PHASES[i].at) ph = i;
  }
  return ph;
}

export function zoneDpsAt(t) {
  return PHASES[zonePhaseAt(t)].dps;
}

export function timeoutWinner(ourStanding, enemyStanding) {
  return ourStanding > enemyStanding;
}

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

  // ---------- Jogador: estado de caído ----------
  // Tem o mesmo formato dos aliados caídos (x, z, downed, downT, reviver...), para que
  // os aliados possam socorrê-lo com a mesma lógica.
  const playerUnit = {
    x: PLAYER_SPAWN.x,
    z: PLAYER_SPAWN.z,
    downed: false,
    dead: false,
    downT: 0,
    downHp: REVIVE.downHp,
    reviver: null,
    reviveProgress: 0,
    reviving: null, // aliado caído que o jogador está socorrendo
    revT: 0,
    walled: false
  };
  let playerEvent = null;

  const playerStanding = () => state.hp > 0 && !playerUnit.downed && !playerUnit.dead;

  const resetPlayerUnit = () => {
    playerUnit.downed = false;
    playerUnit.dead = false;
    playerUnit.downT = 0;
    playerUnit.downHp = REVIVE.downHp;
    playerUnit.reviver = null;
    playerUnit.reviveProgress = 0;
    playerUnit.reviving = null;
    playerUnit.revT = 0;
    playerUnit.walled = false;
  };

  // ---------- Aliados ----------
  const allies = [];
  const allyBody = new THREE.MeshLambertMaterial({ color: 0x2f6fd0 });
  const allySkin = new THREE.MeshLambertMaterial({ color: 0xd9a77e });
  const allyLegs = new THREE.MeshLambertMaterial({ color: 0x2d3446 });

  const makeAlly = () => {
    const group = new THREE.Group();
    group.rotation.order = 'YXZ'; // a queda acontece no sentido em que ele olha

    // Pernas separadas em dois pivôs, para balançar ao andar
    const legL = new THREE.Group();
    legL.position.set(-0.17, 0.98, 0);
    const legR = new THREE.Group();
    legR.position.set(0.17, 0.98, 0);
    group.add(legL, legR);
    for (const leg of [legL, legR]) {
      const part = new THREE.Mesh(BOX, allyLegs);
      part.position.set(0, -0.49, 0);
      part.scale.set(0.28, 0.98, 0.3);
      leg.add(part);
    }
    group.userData.legs = [legL, legR];

    const parts = [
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
    return {
      group,
      x: OX,
      z: OZ,
      lx: OX,
      lz: OZ,
      walk: 0,
      phase: 0,
      cd: 0.5,
      hp: 100,
      dead: false,
      // Caído / reviver
      downed: false,
      downT: 0,
      fallT: 0,
      reviver: null, // quem está socorrendo este aliado
      reviveProgress: 0,
      rescue: null, // quem este aliado está socorrendo
      rescueCd: 0,
      timer: null
    };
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

  const allyStanding = (a) => !a.dead && !a.downed && a.hp > 0;

  // Morte de vez de um aliado
  const killAlly = (a) => {
    if (a.dead) return;
    a.dead = true;
    a.downed = false;

    cancelRescue(a); // se estava socorrendo alguém, desiste
    if (a.reviver) {
      cancelRescue(a.reviver); // solta quem o socorria (aliado ou jogador)
      a.reviver = null;
    }
    a.reviveProgress = 0;
    if (a.timer) a.timer.dispose();
    a.timer = null;
    scene.remove(a.group);
  };

  // Vida zerada: cai, se ainda houver companheiro de pé para socorrer; senão morre
  const downAlly = (a) => {
    const hasMate = playerStanding() || allies.some(o => o !== a && allyStanding(o));
    if (!hasMate) {
      killAlly(a);
      return;
    }
    a.downed = true;
    a.hp = REVIVE.downHp; // vida do caído: tiros nele podem finalizá-lo
    a.downT = REVIVE.downTime;
    a.reviveProgress = 0;
    a.fallT = 0;
    cancelRescue(a);
    if (!a.timer) a.timer = createTimerLabel(THREE, scene, '#7fd0ff');
  };

  // Levanta o aliado no mesmo lugar, com 40% da vida
  const reviveAlly = (a) => {
    if (a.dead || !a.downed) return;
    a.downed = false;
    a.hp = Math.round(allyHpMax * REVIVE.hpFraction);
    a.downT = 0;
    a.reviver = null;
    a.reviveProgress = 0;
    a.fallT = 0;
    a.cd = 0.8;
    a.group.rotation.x = 0;
    if (a.timer) a.timer.dispose();
    a.timer = null;
  };

  // Balança as pernas conforme a velocidade: parado não mexe, andando dá passos
  const animateAlly = (a, dt) => {
    const legs = a.group?.userData?.legs;
    if (!legs) return;

    const moved = Math.hypot(a.x - a.lx, a.z - a.lz);
    a.lx = a.x;
    a.lz = a.z;

    const spd = dt > 0 ? moved / dt : 0;
    const goal = a.downed || a.dead ? 0 : Math.min(1, spd / 3);
    a.walk = (a.walk || 0) + (goal - (a.walk || 0)) * Math.min(1, dt * 8);
    a.phase = (a.phase || 0) + dt * 9 * a.walk;

    const swing = Math.sin(a.phase) * 0.55 * a.walk;
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
  };

  const updateDownedAlly = (a, dt) => {
    a.downT -= dt;
    a.fallT = Math.min(1, a.fallT + dt * 3);
    a.group.position.set(a.x, 0, a.z);
    a.group.rotation.x = a.fallT * (Math.PI / 2);
    animateAlly(a, dt);

    if (a.timer) {
      a.timer.setPosition(a.x, 1.4, a.z);
      a.timer.draw(a.downT, a.reviveProgress);
    }

    // Morre se o tempo acabou ou se levou tiros demais caído
    if (a.downT <= 0 || a.hp <= 0) killAlly(a);
  };

  const updateAllies = (dt, pos, enemies) => {
    playerUnit.x = pos.x;
    playerUnit.z = pos.z;

    const ctx = { THREE, scene, colliders, walls: enemies.iceWalls, box: BOX };
    const standingFoes = enemies.list.filter(e => e.alive && !e.downed);
    const threats = standingFoes.map(e => ({ x: e.x, z: e.z }));
    const avoid = () => {
      const pts = [{ x: pos.x, z: pos.z }];
      for (const o of allies) if (!o.dead) pts.push({ x: o.x, z: o.z });
      for (const e of enemies.list) if (e.alive) pts.push({ x: e.x, z: e.z });
      return pts;
    };
    const candidates = [playerUnit, ...allies];

    allies.forEach((a, i) => {
      if (a.dead) return;

      // Vida zerada: cai (ou morre, se não sobrou ninguém para socorrer)
      if (!a.downed && a.hp <= 0) downAlly(a);
      if (a.dead) return;
      if (a.downed) {
        updateDownedAlly(a, dt);
        return;
      }

      const role = ROLES[i % ROLES.length];
      a.jT = (a.jT || 0) + dt;

      // Resgate: socorre o jogador ou um aliado caído
      a.rescueCd = Math.max(0, a.rescueCd - dt);
      if (!a.rescue && a.rescueCd <= 0) {
        const target = chooseRescue(a, candidates, ALLY_SPEED);
        if (target) {
          a.rescue = { target, phase: 'go', t: 0, goT: 0, walled: false, dirX: 0, dirZ: 0 };
          target.reviver = a;
        } else {
          a.rescueCd = 0.5;
        }
      }

      let rescuing = null;
      if (a.rescue) {
        rescuing = stepRescue(ctx, a, dt, {
          speed: ALLY_SPEED,
          move: (mx, mz) => moveAlly(a, mx, mz),
          threats,
          avoid
        });
        if (rescuing.state === 'done') {
          if (rescuing.target === playerUnit) revivePlayer();
          else reviveAlly(rescuing.target);
        }
      }
      const channeling = !!rescuing && rescuing.state === 'channel';
      const busy = channeling || (!!rescuing && rescuing.state === 'go');

      // Inimigo de pé mais perto deste aliado (decisão individual)
      let foe = null;
      let foeDist = 40;
      for (const e of standingFoes) {
        const d = Math.hypot(e.x - a.x, e.z - a.z);
        if (d < foeDist) {
          foeDist = d;
          foe = e;
        }
      }

      if (!busy) {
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
            const step = Math.min(d, ALLY_SPEED * dt);
            moveAlly(a, (dx / d) * step, (dz / d) * step);
          }
        }
      }

      a.group.position.set(a.x, 0, a.z);
      a.group.rotation.x = 0;
      animateAlly(a, dt);
      if (busy) {
        // Anda olhando para onde vai; revivendo, olha para a parede de gelo
        if (!channeling) {
          a.group.rotation.y = Math.atan2(rescuing.dx, rescuing.dz);
        } else if (Math.hypot(rescuing.dirX, rescuing.dirZ) > 0.001) {
          a.group.rotation.y = Math.atan2(rescuing.dirX, rescuing.dirZ);
        }
      } else {
        const lookX = foe ? foe.x : pos.x;
        const lookZ = foe ? foe.z : pos.z;
        a.group.rotation.y = Math.atan2(lookX - a.x, lookZ - a.z);
      }

      // Tiro individual: o inimigo de pé mais perto com linha de visão livre.
      // Só finaliza caídos se não houver ninguém de pé à vista. Revivendo, não atira.
      a.cd -= dt;
      if (a.cd > 0 || channeling) return;
      let best = null;
      let bestDist = 30;
      for (const e of enemies.list) {
        if (!e.alive || e.downed) continue;
        const ed = Math.hypot(e.x - a.x, e.z - a.z);
        if (ed < bestDist && enemies.lineOfSight(a.x, a.z, e.x, e.z)) {
          bestDist = ed;
          best = e;
        }
      }
      if (!best) {
        for (const e of enemies.list) {
          if (!e.alive || !e.downed) continue;
          const ed = Math.hypot(e.x - a.x, e.z - a.z);
          if (ed < bestDist && enemies.lineOfSight(a.x, a.z, e.x, e.z)) {
            bestDist = ed;
            best = e;
          }
        }
      }
      if (best) {
        tracer(a.x, 1.4, a.z, best.x, best.downed ? 0.4 : 1.3, best.z);
        enemies.applyHit({ userData: { enemy: best, head: false } }, 14 * allyDmgMul);
        a.cd = 0.9 + Math.random() * 0.4;
      } else {
        a.cd = 0.4;
      }
    });
  };

  // ---------- Jogador: cair, ser revivido e socorrer aliados ----------
  const downPlayer = () => {
    releasePlayerRescue();
    playerUnit.downed = true;
    playerUnit.downT = REVIVE.downTime;
    playerUnit.downHp = REVIVE.downHp;
    playerUnit.reviver = null;
    playerUnit.reviveProgress = 0;
    playerEvent = 'down';
  };

  // O jogador levanta no mesmo lugar, com 40% da vida
  const revivePlayer = () => {
    if (!playerUnit.downed) return;
    playerUnit.downed = false;
    playerUnit.downT = 0;
    playerUnit.downHp = REVIVE.downHp;
    playerUnit.reviver = null;
    playerUnit.reviveProgress = 0;
    state.hp = Math.round(100 * REVIVE.hpFraction);
    playerEvent = 'revived';
  };

  // Morte de vez do jogador (o respawn ou a derrota da rodada seguem a regra antiga)
  const killPlayer = () => {
    if (playerUnit.reviver) {
      cancelRescue(playerUnit.reviver);
      playerUnit.reviver = null;
    }
    releasePlayerRescue();
    playerUnit.downed = false;
    playerUnit.dead = true;
    playerUnit.reviveProgress = 0;
    state.hp = 0;
    respawnT = 0;
  };

  function releasePlayerRescue() {
    const t = playerUnit.reviving;
    if (t && t.reviver === playerUnit) {
      t.reviver = null;
      t.reviveProgress = 0;
    }
    playerUnit.reviving = null;
    playerUnit.revT = 0;
    playerUnit.walled = false;
  }

  // Chegar perto de um aliado caído já começa o reviver; sair de perto cancela
  const updatePlayerRescue = (dt, pos, enemies) => {
    if (!playerStanding()) {
      releasePlayerRescue();
      return;
    }

    let target = playerUnit.reviving;
    if (target && (target.dead || !target.downed || target.reviver !== playerUnit)) {
      releasePlayerRescue();
      target = null;
    }

    if (!target) {
      for (const a of allies) {
        if (a.dead || !a.downed) continue;
        if (a.reviver && a.reviver !== playerUnit) continue;
        if (Math.hypot(a.x - pos.x, a.z - pos.z) <= REVIVE.range) {
          target = a;
          break;
        }
      }
      if (!target) return;
      target.reviver = playerUnit;
      playerUnit.reviving = target;
      playerUnit.revT = 0;
      playerUnit.walled = false;
    }

    const dist = Math.hypot(target.x - pos.x, target.z - pos.z);
    if (dist > REVIVE.range * 1.8) {
      releasePlayerRescue();
      return;
    }

    // Parede de gelo de cobertura, do lado de onde vem a ameaça
    if (!playerUnit.walled) {
      playerUnit.walled = true;
      let near = null;
      let nearD = 70;
      for (const e of enemies.list) {
        if (!e.alive || e.downed) continue;
        const d = Math.hypot(e.x - target.x, e.z - target.z);
        if (d < nearD) {
          nearD = d;
          near = e;
        }
      }
      if (near) {
        const avoidPts = [{ x: pos.x, z: pos.z }];
        for (const o of allies) if (!o.dead) avoidPts.push({ x: o.x, z: o.z });
        for (const e of enemies.list) if (e.alive) avoidPts.push({ x: e.x, z: e.z });
        const ctx = { THREE, scene, colliders, walls: enemies.iceWalls, box: BOX };
        placeCoverWall(ctx, target, { x: pos.x, z: pos.z }, near.x - target.x, near.z - target.z, avoidPts);
      }
    }

    playerUnit.revT += dt;
    target.reviveProgress = Math.min(1, playerUnit.revT / REVIVE.channelTime);
    if (playerUnit.revT >= REVIVE.channelTime) {
      const done = target;
      releasePlayerRescue();
      reviveAlly(done);
    }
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
    enemies.reset();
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
      a.downed = false;
      a.downT = 0;
      a.fallT = 0;
      a.reviver = null;
      a.reviveProgress = 0;
      a.rescue = null;
      a.rescueCd = 0;
      if (a.timer) a.timer.dispose();
      a.timer = null;
      a.group.rotation.x = 0;
      if (!a.group.parent) scene.add(a.group);
      enemies.allies.push(a);
    }
    resetPlayerUnit();
    enemies.playerUnit = playerUnit;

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
    enemies.arena = { cx: OX, cz: OZ, half: 44 }; // inimigos não saem da arena
    allyHpMax = tm.allyHp;
    allyDmgMul = tm.allyDmg;

    ours = 0;
    theirs = 0;
    matchOver = false;
    active = true;
    if (!mesh.parent) {
  scene.add(mesh);
    }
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

  // Retorna 'idle', 'playing', 'won_round', 'lost_round', 'respawn', 'match_won', 'match_lost',
  // 'down' (o jogador acabou de cair) ou 'revived' (o jogador acabou de ser revivido)
  // Fecha a rodada (eliminação ou tempo) e devolve o evento dela
  const finishRound = (won) => {
    if (won) {
      ours += 1;
      roundPause = ROUND_PAUSE;
      if (ours >= WIN_POINTS) {
        matchOver = true;
        saveResult(true);
        return 'match_won';
      }
      return 'won_round';
    }
    theirs += 1;
    roundPause = ROUND_PAUSE;
    if (theirs >= WIN_POINTS) {
      matchOver = true;
      saveResult(false);
      return 'match_lost';
    }
    return 'lost_round';
  };

  const update = (dt, pos, enemies, weapon, player) => {
    playerEvent = null;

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
    const ph = zonePhaseAt(t);
    if (ph !== phase) {
      phase = ph;
      setZone(PHASES[ph].radius);
    }

    // Limite de tempo: decide por quem tem mais gente de pé
    if (t >= ROUND_LIMIT_S) {
      const oursStanding =
        (playerStanding() ? 1 : 0) + allies.filter(allyStanding).length;
      const enemyStanding = enemies.list.filter((e) => e.alive).length;
      return finishRound(timeoutWinner(oursStanding, enemyStanding));
    }

    // Fora da zona: perde vida (mais forte a cada fase)
    const dist = Math.hypot(pos.x - OX, pos.z - OZ);
    if (state.hp > 0 && dist > PHASES[phase].radius) state.hp = Math.max(0, state.hp - PHASES[phase].dps * dt);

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
    updatePlayerRescue(dt, pos, enemies);

    // Vitória na rodada: todos os inimigos caíram de vez
    if (!enemies.list.some(e => e.alive)) {
      return finishRound(true);
    }

    // Jogador: vida zerada vira caído (se houver aliado de pé para socorrer)
    if (state.hp <= 0 && !playerUnit.downed && !playerUnit.dead) {
      if (allies.some(allyStanding)) downPlayer();
      else killPlayer();
    }
    if (playerUnit.downed) {
      playerUnit.downT -= dt;
      if (playerUnit.downT <= 0 || playerUnit.downHp <= 0) killPlayer();
    }

    // Ninguém do time de pé: os caídos não têm quem os socorra e morrem juntos
    if (!playerStanding() && !allies.some(allyStanding)) {
      for (const a of allies) if (a.downed) killAlly(a);
      if (playerUnit.downed) killPlayer();
    }

    // Morte do jogador
    if (playerUnit.dead) {
      const alliesAlive = allies.some(a => !a.dead);
      if (alliesAlive) {
        respawnT += dt;
        if (respawnT >= RESPAWN_TIME) {
          respawnT = 0;
          camera.position.set(PLAYER_SPAWN.x, 1.7, PLAYER_SPAWN.z);
          player.feetY = 0;
          player.velocity.set(0, 0, 0);
          state.hp = 100;
          resetPlayerUnit();
          return 'respawn';
        }
        return 'playing';
      }

      // Sem jogador e sem aliados: o time adversário vence a rodada
      return finishRound(false);
    }

    const ev = playerEvent;
    playerEvent = null;
    return ev || 'playing';
  };

  const getScore = () => ({ ours, theirs });

  // Para HUD/minimapa: fase atual da zona e tempo até a próxima
  const getZone = () => ({
    phase,
    radius: PHASES[phase].radius,
    dps: PHASES[phase].dps,
    cx: OX,
    cz: OZ,
    nextIn: phase < PHASES.length - 1 ? Math.max(0, PHASES[phase + 1].at - t) : 0,
    limitIn: Math.max(0, ROUND_LIMIT_S - t)
  });

  // Para o HUD: contagem de caído e progresso do reviver
  const getPlayerDown = () => ({
    downed: playerUnit.downed,
    dead: playerUnit.dead,
    downT: playerUnit.downT,
    progress: playerUnit.reviveProgress,
    rescuer: !!playerUnit.reviver // já tem alguém indo te socorrer
  });

  // Caído ou esperando renascer: o jogo bloqueia movimento, tiro e pulo
  const isPlayerIncapacitated = () => active && (playerUnit.downed || playerUnit.dead);

    // Encerra o modo Squad e limpa os objetos temporários.
  const exit = () => {
    active = false;
    matchOver = true;
    roundPause = 0;
    respawnT = 0;
    playerEvent = null;

    // Remove aliados da cena e encerra seus temporizadores.
    for (const a of allies) {
      if (a.timer) {
        a.timer.dispose();
        a.timer = null;
      }

      a.dead = true;
      a.downed = false;
      a.rescue = null;
      a.reviver = null;

      if (a.group.parent) {
        scene.remove(a.group);
      }
    }

    // Remove os suprimentos.
    for (const pk of pickups) {
      if (pk.mesh.parent) {
        scene.remove(pk.mesh);
      }
      pk.taken = true;
    }

    // Remove os disparos visuais dos aliados.
    for (const shot of shots) {
      if (shot.mesh.parent) {
        scene.remove(shot.mesh);
      }

      shot.mesh.geometry.dispose();
      shot.mesh.material.dispose();
    }

    shots.length = 0;

    // Remove a zona.
    if (zoneMesh) {
      scene.remove(zoneMesh);
      zoneMesh.geometry.dispose();
      zoneMesh = null;
    }

    // Remove os objetos do mapa Squad.
    if (mesh.parent) {
      scene.remove(mesh);
    }

    // Limpa referências de resgate.
    resetPlayerUnit();
  };

  return {
    enter,
    exit,
    update,
    getScore,
    getZone,
    getPlayerDown,
    isPlayerIncapacitated,
    spawn: PLAYER_SPAWN
  };
}
