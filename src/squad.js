import { AIPathing } from './ai.js';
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
import { Allies } from './allies.js';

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
  const squadMapColliders = [];
  const forestMeshes = [];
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
    const collider = {
      minX: OX + x - sx / 2,
      maxX: OX + x + sx / 2,
      minY: 0,
      maxY: h,
      bottom: 0,
      top: h,
      minZ: OZ + z - sz / 2,
      maxZ: OZ + z + sz / 2
    };
    colliders.push(collider);
    squadMapColliders.push(collider);
  };

  // Só visual, sem colisão
  const deco = (x, y, z, sx, sy, sz, color) => {
    items.push({ x: OX + x, y, z: OZ + z, sx, sy, sz, color });
  };

  // ---------- Mapa: Floresta ----------
  // Dense woodland arena with uneven rocky elevation, tree trunks and low bushes.
  deco(0, -0.12, 0, 100, 0.24, 100, 0x344333); // forest floor
  deco(0, -0.015, 0, 58, 0.035, 58, 0x46513a); // central clearing

  // Low rock shelves create readable elevation changes without trapping movement.
  for (let i = 0; i < 6; i++) {
    const x = -27 + i * 2.15;
    solid(x, -12, 2.2, 0.35 + i * 0.18, 8.5, i % 2 ? 0x62675a : 0x737363);
  }
  for (let i = 0; i < 5; i++) {
    const z = 15 + i * 1.9;
    solid(24, z, 8.0, 0.45 + i * 0.22, 2.0, i % 2 ? 0x62675a : 0x777766);
  }
  // Natural boulder cover, with gaps between clusters for alternate routes.
  const rockSpots = [
    [-30,-25,5,1.8,4],[-22,22,4,1.2,3],[-12,-31,5,2.1,4],[13,-27,6,1.5,4],
    [31,-17,4,1.3,5],[30,25,6,2.0,4],[4,31,5,1.4,4],[-34,5,4,1.1,5],
    [-8,13,3.5,0.85,3],[17,7,4,1.25,3]
  ];
  for (const [x,z,w,h,d] of rockSpots) solid(x,z,w,h,d,0x686d60);

  // Randomized tree placements use a fixed seed for consistent multiplayer layouts.
  const treeSpots = [];
  for (let i = 0; i < 62; i++) {
    let x = (rnd() * 2 - 1) * 43;
    let z = (rnd() * 2 - 1) * 43;
    if (Math.hypot(x, z + 30) < 10 || (Math.abs(x) < 7 && Math.abs(z) < 7)) {
      x += x < 0 ? -12 : 12;
      z += z < 0 ? -10 : 10;
    }
    treeSpots.push({ x, z, h: 7 + rnd() * 6, r: 0.28 + rnd() * 0.18, crown: 2.0 + rnd() * 1.4 });
  }

  // Bushes form concealment pockets near the rocks and around the clearing edge.
  const bushSpots = [];
  for (let i = 0; i < 36; i++) {
    let x = (rnd() * 2 - 1) * 38;
    let z = (rnd() * 2 - 1) * 38;
    if (Math.hypot(x, z + 30) < 7) x += x < 0 ? -9 : 9;
    bushSpots.push({ x, z, r: 0.9 + rnd() * 0.8 });
  }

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
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  // Tree trunks have compact collision footprints; crowns and bushes visually conceal players.
  for (const tree of treeSpots) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(tree.r * 0.82, tree.r, tree.h, 7),
      new THREE.MeshLambertMaterial({ color: 0x51402d }));
    trunk.position.set(OX + tree.x, tree.h / 2, OZ + tree.z);
    trunk.castShadow = true; trunk.receiveShadow = true; scene.add(trunk); forestMeshes.push(trunk);
    const crownMat = new THREE.MeshLambertMaterial({ color: [0x263d2a,0x304a2e,0x3c5130][Math.floor(rnd()*3)] });
    for (let c = 0; c < 3; c++) {
      const crown = new THREE.Mesh(new THREE.ConeGeometry(tree.crown * (1 - c * 0.12), tree.h * 0.38, 7), crownMat);
      crown.position.set(OX + tree.x + (rnd()-0.5)*0.65, tree.h * 0.63 + c * tree.h * 0.12, OZ + tree.z + (rnd()-0.5)*0.65);
      crown.castShadow = true; crown.receiveShadow = true; scene.add(crown); forestMeshes.push(crown);
    }
    const collider = { minX: OX + tree.x - tree.r, maxX: OX + tree.x + tree.r, minY: 0, maxY: tree.h, bottom: 0, top: tree.h, minZ: OZ + tree.z - tree.r, maxZ: OZ + tree.z + tree.r };
    colliders.push(collider); squadMapColliders.push(collider);
  }
  for (const bush of bushSpots) {
    const bushMat = new THREE.MeshLambertMaterial({ color: 0x3e5b35, transparent: true, opacity: 0.92 });
    const group = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(bush.r * (0.48 + rnd()*0.18), 7, 6), bushMat);
      leaf.position.set((rnd()-0.5)*bush.r*1.4, 0.45 + rnd()*0.65, (rnd()-0.5)*bush.r*1.4);
      leaf.castShadow = true; group.add(leaf);
    }
    group.position.set(OX + bush.x, 0, OZ + bush.z); scene.add(group); forestMeshes.push(group);
    const collider = { minX: OX + bush.x - bush.r*0.8, maxX: OX + bush.x + bush.r*0.8, minY: 0, maxY: 1.15, bottom: 0, top: 1.15, minZ: OZ + bush.z - bush.r*0.8, maxZ: OZ + bush.z + bush.r*0.8 };
    colliders.push(collider); squadMapColliders.push(collider);
  }

  // ---------- Suprimentos ----------
  const pickups = [];
  for (let i = 0; i < 12; i++) {
    const x = OX + (rnd() * 2 - 1) * 30;
    const z = OZ + (rnd() * 2 - 1) * 30;
    const type = i % 2 ? 'ammo' : 'heal';
    const pm = new THREE.Group();
    const color = type === 'heal' ? 0x36c96a : 0xe8b92e;
    const body = new THREE.Mesh(BOX, new THREE.MeshLambertMaterial({ color, roughness: 0.78 }));
    body.scale.set(0.72, 0.58, 0.72); pm.add(body);
    const markMat = new THREE.MeshBasicMaterial({ color: type === 'heal' ? 0xffffff : 0x34302a });
    if (type === 'heal') {
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.13,0.42,0.09), markMat);
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.42,0.13,0.09), markMat);
      v.position.z = -0.38; h.position.z = -0.38; pm.add(v,h);
    } else {
      for (let b=0;b<3;b++) { const bullet = new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.055,0.32,8), markMat); bullet.rotation.z = Math.PI/2; bullet.position.set((b-1)*0.18,0.02,-0.38); pm.add(bullet); }
    }
    pm.position.set(x, 0.7, z); scene.add(pm);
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
  // Reutiliza o mesmo modelo CT tático que aparece no modo CS.
  const allyModelFactory = new Allies(THREE, scene, colliders);

  const makeAlly = () => {
    const group = allyModelFactory.makeGroup();
    scene.add(group);
    return {
      group,
      x: OX,
      z: OZ,
      renderX: OX,
      renderZ: OZ,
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
      reviver: null,
      reviveProgress: 0,
      rescue: null,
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

  // Shared steering + collision handling keeps Squad allies consistent with CS and horde bots.
  const moveAlly = (a, dx, dz) => {
    const distance = Math.hypot(dx, dz);
    if (distance < 0.001) return false;
    const options = { radius: 0.5, height: 1.85, maxStep: 0.18, side: a.role === 'flanco' ? -1 : 1, preference: a.role === 'flanco' ? -1 : 1 };
    const direct = { x: a.x + dx, z: a.z + dz };
    if (!AIPathing.blocked(direct.x, direct.z, colliders, options.radius, 0, options.height)) {
      a.navStuck = 0;
      return AIPathing.moveTowards(a, direct, distance, colliders, options);
    }
    // If an ice wall or obstacle blocks the direct step, find a short alternate route around it.
    a.navStuck = (a.navStuck || 0) + 1;
    a.navTimer = Math.max(0, (a.navTimer || 0) - 0.016);
    if (!a.navRoute || a.navTimer <= 0) {
      const target = { x: a.x + dx / distance * 9, z: a.z + dz / distance * 9 };
      a.navRoute = AIPathing.findPath(a, target, colliders, { ...options, cellSize: 1.2, bounds: { minX: OX - 48, maxX: OX + 48, minZ: OZ - 48, maxZ: OZ + 48 } });
      a.navIndex = a.navRoute && a.navRoute.length > 1 ? 1 : 0;
      a.navTimer = 0.42;
    }
    if (a.navRoute && a.navRoute.length > 1) {
      while (a.navIndex < a.navRoute.length - 1 && Math.hypot(a.navRoute[a.navIndex].x - a.x, a.navRoute[a.navIndex].z - a.z) < 0.85) a.navIndex++;
    }
    const waypoint = a.navRoute?.[Math.min(a.navIndex || 0, a.navRoute.length - 1)] || direct;
    return AIPathing.moveTowards(a, waypoint, distance, colliders, options);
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
    const arm = a.group?.userData?.arm;
    const supportArm = a.group?.userData?.supportArm;
    if (arm) arm.rotation.x += (Math.sin(a.phase * 0.5) * 0.025 * a.walk - arm.rotation.x) * Math.min(1, dt * 6);
    if (supportArm) supportArm.rotation.x += (-0.10 + Math.sin(a.phase * 0.5 + 0.3) * 0.02 * a.walk - supportArm.rotation.x) * Math.min(1, dt * 6);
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

      // Squad allies can deploy the same 4.6 m ice cover as player/NPC walls when pressured.
      a.iceCd = Math.max(0, (a.iceCd || 0) - dt);
      if (foe && foeDist < 13 && a.iceCd <= 0 && !busy) {
        const avoidPts = [{ x: pos.x, z: pos.z }];
        for (const mate of allies) if (!mate.dead) avoidPts.push({ x: mate.x, z: mate.z });
        for (const enemy of enemies.list) if (enemy.alive) avoidPts.push({ x: enemy.x, z: enemy.z });
        const wallCtx = { THREE, scene, colliders, walls: enemies.iceWalls, box: BOX };
        const wall = placeCoverWall(wallCtx, { x: a.x, z: a.z }, { x: a.x, z: a.z }, foe.x - a.x, foe.z - a.z, avoidPts);
        if (wall) a.iceCd = 12;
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

      const renderAlpha = 1 - Math.exp(-dt * 18);
      a.renderX = (a.renderX ?? a.x) + (a.x - (a.renderX ?? a.x)) * renderAlpha;
      a.renderZ = (a.renderZ ?? a.z) + (a.z - (a.renderZ ?? a.z)) * renderAlpha;
      a.group.position.set(a.renderX, 0, a.renderZ);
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
    enemies.noRevive = false;
    enemies.downMode = true;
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
      a.renderX = a.x;
      a.renderZ = a.z;
      a.group.position.set(a.x, 0, a.z);
      a.lx = a.x;
      a.lz = a.z;
      a.vx = 0;
      a.vz = 0;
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
    let ph = 0;
    for (let i = 0; i < PHASES.length; i++) {
      if (t >= PHASES[i].at) ph = i;
    }
    if (ph !== phase) {
      phase = ph;
      setZone(PHASES[ph].radius);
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
    updatePlayerRescue(dt, pos, enemies);

    // Enemies understand the shrinking safe zone and reposition instead of camping outside it.
    const safeRadius = Math.max(2, PHASES[phase].radius - 2.5);
    for (const foe of enemies.list) {
      if (!foe.alive || foe.down) continue;
      const dx = foe.x - OX, dz = foe.z - OZ;
      const d = Math.hypot(dx, dz);
      if (d > safeRadius) {
        const target = { x: OX + dx / (d || 1) * safeRadius, z: OZ + dz / (d || 1) * safeRadius };
        AIPathing.moveTowards(foe, target, Math.min(d - safeRadius, dt * 3.2), colliders, { radius: 0.48, height: 1.85, maxStep: 0.2 });
        foe.group.position.set(foe.x, foe.slideT > 0 ? -0.14 : 0, foe.z);
      }
    }

    // Vitória na rodada: todos os inimigos caíram de vez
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
      theirs += 1;
      roundPause = ROUND_PAUSE;
      if (theirs >= WIN_POINTS) {
        matchOver = true;
        saveResult(false);
        return 'match_lost';
      }
      return 'lost_round';
    }

    const ev = playerEvent;
    playerEvent = null;
    return ev || 'playing';
  };

  const getScore = () => ({ ours, theirs });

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
    if (mesh.parent) scene.remove(mesh);
    for (const object of forestMeshes) {
      if (object.parent) object.parent.remove(object);
      object.traverse?.(child => {
        child.geometry?.dispose?.();
        if (Array.isArray(child.material)) child.material.forEach(m => m.dispose?.());
        else child.material?.dispose?.();
      });
    }
    forestMeshes.length = 0;
    for (const collider of squadMapColliders) {
      const idx = colliders.indexOf(collider);
      if (idx >= 0) colliders.splice(idx, 1);
    }
    squadMapColliders.length = 0;

    // Limpa referências de resgate.
    resetPlayerUnit();
  };

  const createWorkshopPreviewGroup = () => {
    const preview = new THREE.Group();
    preview.name = 'WorkshopForestPreview';
    const addClone = object => {
      const clone = object.clone(true);
      clone.traverse(child => { if (child.isMesh) {
        child.geometry = child.geometry?.clone?.() || child.geometry;
        if (Array.isArray(child.material)) child.material = child.material.map(m => m?.clone?.() || m);
        else child.material = child.material?.clone?.() || child.material;
        child.castShadow = false; child.receiveShadow = false;
      } });
      preview.add(clone);
    };
    addClone(mesh);
    for (const object of forestMeshes) addClone(object);
    preview.position.set(-OX, 0, -OZ);
    return preview;
  };

  return {
    enter,
    exit,
    update,
    createWorkshopPreviewGroup,
    getScore,
    getPlayerDown,
    isPlayerIncapacitated,
    spawn: PLAYER_SPAWN
  };
}
