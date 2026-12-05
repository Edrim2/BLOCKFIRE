import { AIPathing } from './ai.js';

// Aliados individuais do squad. Cada um tem um papel (ataque, cobertura ou flanco)
// e decide sozinho onde andar e em quem atirar. Quando um aliado cai, fica caído por
// 30 segundos: o aliado vivo mais perto corre até ele, cria uma cobertura de gelo e
// reanima. Quem não for resgatado a tempo morre de vez.

const ROLES = ['ataque', 'cobertura', 'flanco'];
const LEASH = 26;          // distância máxima do jogador antes de voltar a acompanhar
const SHOOT_RANGE = 30;
const SEPARATION = 2.2;    // distância mínima entre aliados
const FOE_RANGE = 40;      // alcance para perceber um inimigo
const DOWN_TIME = 30;      // segundos caído antes de morrer
const REVIVE_TIME = 3;     // segundos de reanimação
const REVIVE_HP = 0.4;     // vida ao levantar (fração da vida máxima)
const RESCUE_RANGE = 60;   // alcance para o aliado correr até um caído

// Gira de um ângulo a outro pelo caminho mais curto
function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
}

export class Allies {
  constructor(THREE, scene, colliders, faction = 'CT') {
    this.THREE = THREE;
    this.faction = faction;
    this.scene = scene;
    this.colliders = colliders;
    this.list = [];
    this.covers = [];
    this.hpMax = 100;
    this.dmgMul = 1;
    this.shots = [];
    this.objectiveFor = null; // modo CS: objetivo de cada aliado

    this.box = new THREE.BoxGeometry(1, 1, 1);
    // CS mode gets a sand/brown terrorist look; Squad keeps the CT police palette.
    const terrorist = faction === 'T';
    this.bodyMat = new THREE.MeshLambertMaterial({ color: terrorist ? 0x756044 : 0x263442 });
    this.vestMat = new THREE.MeshLambertMaterial({ color: terrorist ? 0x8b7650 : 0x68745b });
    this.skinMat = new THREE.MeshLambertMaterial({ color: 0xd4a27b });
    this.legsMat = new THREE.MeshLambertMaterial({ color: terrorist ? 0x514638 : 0x303943 });
    this.bootMat = new THREE.MeshLambertMaterial({ color: 0x171b20 });
    this.beltMat = new THREE.MeshLambertMaterial({ color: 0x292f2e });
    this.packMat = new THREE.MeshLambertMaterial({ color: terrorist ? 0x66553a : 0x4c5a48 });
    this.gunMat = new THREE.MeshLambertMaterial({ color: 0x20262d });
    this.accentMat = new THREE.MeshLambertMaterial({ color: terrorist ? 0xb29a68 : 0x9aa28a });
    this.tracerMat = new THREE.MeshBasicMaterial({ color: 0xd3e4ec, transparent: true, opacity: 1, depthTest: true, depthWrite: false });
    this.helmetMat = new THREE.MeshLambertMaterial({ color: terrorist ? 0x65533c : 0x485448 });
    this.gloveMat = new THREE.MeshLambertMaterial({ color: 0x272d2b });
  }

  makeGroup() {
    const T = this.THREE;
    const group = new T.Group();
    group.rotation.order = 'YXZ';

    const part = (parent, material, x, y, z, sx, sy, sz, rot = null) => {
      const mesh = new T.Mesh(this.box, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      if (rot) mesh.rotation.set(rot.x || 0, rot.y || 0, rot.z || 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const cylinder = (parent, material, x, y, z, rTop, rBottom, h, segments = 8, rotX = 0) => {
      const mesh = new T.Mesh(new T.CylinderGeometry(rTop, rBottom, h, segments), material);
      mesh.position.set(x, y, z);
      mesh.rotation.x = rotX;
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };

    const legL = new T.Group();
    legL.position.set(-0.2, 0.95, 0);
    const legR = new T.Group();
    legR.position.set(0.2, 0.95, 0);
    group.add(legL, legR);
    for (const leg of [legL, legR]) {
      part(leg, this.legsMat, 0, -0.35, 0, 0.3, 0.7, 0.3);
      part(leg, this.bootMat, 0, -0.83, -0.04, 0.32, 0.24, 0.36);
      part(leg, this.accentMat, 0, -0.12, -0.158, 0.19, 0.08, 0.018);
      part(leg, this.vestMat, 0, -0.58, -0.16, 0.32, 0.18, 0.035); // knee pad
    }

    // Torso, plate carrier, shoulder panels and chest webbing.
    part(group, this.bodyMat, 0, 1.2, 0, 0.7, 0.9, 0.4);
    part(group, this.vestMat, 0, 1.22, -0.03, 0.76, 0.62, 0.44);
    part(group, this.beltMat, 0, 0.84, 0, 0.72, 0.1, 0.42);
    part(group, this.packMat, 0, 1.25, 0.3, 0.6, 0.7, 0.3);
    part(group, this.accentMat, 0, 1.19, -0.258, 0.035, 0.42, 0.018);
    part(group, this.accentMat, -0.22, 1.18, -0.253, 0.14, 0.12, 0.025);
    part(group, this.accentMat, 0.22, 1.18, -0.253, 0.14, 0.12, 0.025);
    for (const x of [-0.25, 0.25]) {
      part(group, this.vestMat, x, 1.49, -0.01, 0.22, 0.23, 0.42); // shoulder pad
      part(group, this.beltMat, x, 0.98, -0.235, 0.16, 0.20, 0.10); // magazine pouch
    }
    part(group, this.beltMat, 0, 0.91, -0.245, 0.18, 0.16, 0.08);
    part(group, this.packMat, -0.25, 1.28, 0.13, 0.09, 0.50, 0.12);
    part(group, this.packMat, 0.25, 1.28, 0.13, 0.09, 0.50, 0.12);

    // CT: helmet/ear protection. T: cloth wrap, cap and face scarf.
    part(group, this.skinMat, 0, 1.85, 0, 0.42, 0.42, 0.42);
    part(group, this.gloveMat, 0, 1.70, -0.17, 0.36, 0.16, 0.22);
    if (this.faction === 'T') {
      part(group, this.helmetMat, 0, 2.035, 0.035, 0.46, 0.15, 0.48);
      part(group, this.accentMat, 0, 1.96, -0.235, 0.46, 0.06, 0.035);
      part(group, this.beltMat, 0, 1.78, -0.238, 0.38, 0.08, 0.025);
      part(group, this.helmetMat, 0.23, 1.88, 0.02, 0.07, 0.16, 0.15);
    } else {
      part(group, this.helmetMat, 0, 2.035, 0.005, 0.47, 0.21, 0.48);
      part(group, this.beltMat, 0, 1.94, -0.235, 0.44, 0.07, 0.035);
      part(group, this.accentMat, 0, 2.04, -0.254, 0.12, 0.035, 0.012);
      part(group, this.beltMat, 0.23, 1.88, 0, 0.08, 0.18, 0.16);
    }

    // Two arms; the right forearm carries the rifle, the left supports the handguard.
    const armR = new T.Group();
    armR.position.set(0.48, 1.52, -0.04);
    group.add(armR);
    part(armR, this.bodyMat, 0, -0.28, 0, 0.25, 0.72, 0.25);
    part(armR, this.vestMat, 0, -0.10, -0.015, 0.29, 0.28, 0.29);
    part(armR, this.gloveMat, -0.04, -0.48, -0.34, 0.17, 0.16, 0.18);

    const armL = new T.Group();
    armL.position.set(-0.48, 1.52, -0.04);
    group.add(armL);
    part(armL, this.bodyMat, 0, -0.28, 0, 0.25, 0.72, 0.25);
    part(armL, this.vestMat, 0, -0.10, -0.015, 0.29, 0.28, 0.29);
    part(armL, this.gloveMat, 0.04, -0.48, -0.34, 0.17, 0.16, 0.18);

    // Low-poly service rifle with stock, receiver, magwell, handguard and barrel.
    part(armR, this.gunMat, -0.04, -0.36, -0.68, 0.15, 0.15, 0.95);
    part(armR, this.packMat, -0.04, -0.36, -0.18, 0.15, 0.16, 0.34); // stock
    part(armR, this.gunMat, -0.04, -0.36, -1.05, 0.12, 0.12, 0.42); // handguard
    part(armR, this.gloveMat, -0.04, -0.52, -0.57, 0.13, 0.25, 0.16); // mag
    cylinder(armR, this.gunMat, -0.04, -0.36, -1.36, 0.025, 0.025, 0.32, 8, Math.PI / 2);
    part(armR, this.beltMat, -0.04, -0.245, -0.70, 0.09, 0.04, 0.38); // top rail
    part(armR, this.helmetMat, -0.04, -0.19, -0.75, 0.09, 0.08, 0.16); // compact optic
    part(armL, this.gunMat, 0.03, -0.43, -0.88, 0.15, 0.14, 0.42); // support-hand position

    const muzzle = new T.Object3D();
    muzzle.position.set(-0.04, -0.36, -1.53);
    armR.add(muzzle);

    group.userData.legs = [legL, legR];
    group.userData.arm = armR;
    group.userData.supportArm = armL;
    group.userData.muzzle = muzzle;
    return group;
  }

  // Balança as pernas de acordo com a velocidade: parado não mexe, andando dá passos
  animateWalk(a, dt, moved) {
    const legs = a.group?.userData?.legs;
    if (!legs) return;

    const spd = dt > 0 ? moved / dt : 0;
    const goal = a.down || a.dead ? 0 : Math.min(1, spd / 3);
    a.walk = (a.walk || 0) + (goal - (a.walk || 0)) * Math.min(1, dt * 8);
    a.phase = (a.phase || 0) + dt * 9 * a.walk;

    const swing = Math.sin(a.phase) * 0.58 * a.walk;
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    a.recoil = Math.max(0, (a.recoil || 0) - dt * 2.4);
    if (a.group?.userData?.arm) {
      a.group.userData.arm.rotation.x = -a.recoil + Math.sin(a.phase * 0.5) * 0.025 * a.walk;
      a.group.userData.supportArm.rotation.x = -0.10 + Math.sin(a.phase * 0.5 + 0.3) * 0.02 * a.walk;
    }
  }

  // Procura um lugar livre perto de (x, z), para não nascer dentro de uma parede
  freeSpot(x, z) {
    for (let r = 0; r < 6; r++) {
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const px = x + Math.cos(ang) * r * 1.5;
        const pz = z + Math.sin(ang) * r * 1.5;
        if (!this.blocked(px, pz)) return { x: px, z: pz };
      }
    }
    return { x, z };
  }

  // Objetos com topo acima de 0,6 bloqueiam o aliado
  blocked(x, z, r = 0.5) {
    return AIPathing.blocked(x, z, this.colliders, r, 0, 1.85);
  }

  // Movimento por eixo, para deslizar ao longo das paredes
  move(a, dx, dz) {
    const length = Math.hypot(dx, dz);
    if (length < 0.0001) return;
    const goal = { x: a.x + dx, z: a.z + dz };
    const direction = AIPathing.steer(a, goal, this.colliders, { radius: 0.5, height: 1.85, preference: a.role === 'flanco' ? -1 : 1 });
    AIPathing.move(a, direction.x * length, direction.z * length, this.colliders, { radius: 0.5, height: 1.85, maxStep: 0.28, side: a.role === 'flanco' ? -1 : 1 });
  }

  // Empurra o aliado para longe dos outros aliados vivos
  separation(a) {
    let sx = 0;
    let sz = 0;

    for (const o of this.list) {
      if (!o || o === a || o.down || o.dead || o.hp <= 0) continue;

      const dx = a.x - o.x;
      const dz = a.z - o.z;
      const d = Math.hypot(dx, dz);

      if (d > 0 && d < SEPARATION) {
        sx += (dx / d) * (SEPARATION - d);
        sz += (dz / d) * (SEPARATION - d);
      }
    }

    return { x: sx, z: sz };
  }

  // Inimigo vivo mais perto do aliado (ou do caído), dentro do alcance maxD
  nearestFoe(a, enemies, maxD) {
    let foe = null;
    let bestD = maxD;

    const list = Array.isArray(enemies) ? enemies : Array.isArray(enemies?.list) ? enemies.list : [];

    for (const e of list) {
      if (!e || !e.alive || e.dead || e.hp <= 0) continue;

      const d = Math.hypot(e.x - a.x, e.z - a.z);
      if (d < bestD) {
        bestD = d;
        foe = e;
      }
    }

    return { foe, dist: bestD };
  }

  // Ponto de acompanhar o jogador, com ângulo e distância próprios
  followGoal(a, player) {
    const ang = [2.6, -2.6, 0][a.index % 3];
    const dist = [5, 6, 8][a.index % 3];
    return {
      x: player.x - Math.sin(ang) * dist + Math.sin(a.t * 1.3 + a.index) * 0.8,
      z: player.z - Math.cos(ang) * dist + Math.cos(a.t * 1.1 + a.index) * 0.8,
      hold: false
    };
  }

  // Ponto que o aliado quer alcançar, de acordo com o papel e o inimigo mais perto
  goalFor(a, player, foe, foeDist) {
    if (foe) {
      const dx = a.x - foe.x;
      const dz = a.z - foe.z;
      const d = Math.hypot(dx, dz) || 1;

      if (a.role === 'ataque') {
        return { x: foe.x + (dx / d) * 10, z: foe.z + (dz / d) * 10, hold: false };
      }
      if (a.role === 'flanco') {
        const ex = foe.x - player.x;
        const ez = foe.z - player.z;
        const ed = Math.hypot(ex, ez) || 1;
        const side = a.index % 2 === 0 ? 1 : -1;
        return { x: foe.x + (-ez / ed) * 8 * side, z: foe.z + (ex / ed) * 8 * side, hold: false };
      }
      if (a.role === 'cobertura' && foeDist < 22) {
        return { x: a.x, z: a.z, hold: true };
      }
    }
    return this.followGoal(a, player);
  }

  // Alvo deste aliado: o inimigo vivo mais perto com linha de visão livre
  bestTarget(a, enemies) {
    let best = null;
    let bestScore = Infinity;
    const list = Array.isArray(enemies) ? enemies : Array.isArray(enemies?.list) ? enemies.list : [];
    for (const e of list) {
      if (!e || !e.alive || e.dead || e.hp <= 0) continue;
      const d = Math.hypot(e.x - a.x, e.z - a.z);
      if (d >= SHOOT_RANGE) continue;
      if (typeof enemies.lineOfSight === 'function' && !enemies.lineOfSight(a.x, a.z, e.x, e.z)) continue;
      const score = d - (a.target === e ? 2.2 : 0) - (e.state === 'combat' ? 0.35 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    a.target = best;
    return best;
  }

  shootAt(a, target, enemies, distance, movingSpeed) {
    const THREE = this.THREE;
    a.group.updateMatrixWorld(true);
    const muzzle = a.group.userData.muzzle;
    const from = muzzle
      ? muzzle.getWorldPosition(new THREE.Vector3())
      : new THREE.Vector3(a.x, 1.4, a.z);
    const aimPoint = new THREE.Vector3(target.x, 1.35, target.z);
    const movingPenalty = Math.min(0.2, movingSpeed * 0.035);
    const roleBonus = a.role === 'cobertura' ? 0.04 : a.role === 'flanco' ? 0.015 : 0;
    const accuracy = Math.max(0.25, Math.min(0.88, 0.84 - distance * 0.012 - movingPenalty + roleBonus));
    const spread = 0.12 + distance * 0.012 + movingPenalty;
    const end = aimPoint.clone().add(new THREE.Vector3(
      (Math.random() - 0.5) * spread,
      (Math.random() - 0.5) * spread * 0.65,
      (Math.random() - 0.5) * spread
    ));
    this.tracer(from.x, from.y, from.z, end.x, end.y, end.z);
    a.recoil = Math.min(0.42, (a.recoil || 0) + 0.16);

    if (Math.random() < accuracy) {
      const head = Math.random() < 0.1;
      enemies.applyHit({ userData: { enemy: target, head } }, (head ? 16 : 13) * this.dmgMul);
    }
  }

  // Cobertura de gelo: uma parede perpendicular à direção (dx, dz)
  placeCover(x, z, dx, dz) {
    const THREE = this.THREE;
    const d = Math.hypot(dx, dz) || 1;
    const alongX = Math.abs(dx) > Math.abs(dz);
    const cx = x + (dx / d) * 1.8;
    const cz = z + (dz / d) * 1.8;
    const W = 3.2;
    const H = 2.4;
    const T = 0.4;
    const sx = alongX ? T : W;
    const sz = alongX ? W : T;

    const material = new THREE.MeshLambertMaterial({
      color: 0xaee8ff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.box, material);
    mesh.position.set(cx, H / 2, cz);
    mesh.scale.set(sx, H, sz);
    this.scene.add(mesh);

    const collider = {
      minX: cx - sx / 2, maxX: cx + sx / 2,
      minY: 0, maxY: H, bottom: 0, top: H,
      minZ: cz - sz / 2, maxZ: cz + sz / 2
    };
    const cover = { mesh, material, collider, life: 8, hp: 140, maxHp: 140 };
    collider.iceWall = cover;
    this.colliders.push(collider);
    AIPathing.invalidate(this.colliders);
    this.covers.push(cover);
  }

  tracer(x1, y1, z1, x2, y2, z2) {
    const THREE = this.THREE;
    const a = new THREE.Vector3(x1, y1, z1);
    const b = new THREE.Vector3(x2, y2, z2);
    const fullLength = a.distanceTo(b);
    if (fullLength < 0.01) return;
    const dir = b.clone().sub(a).normalize();
    const len = fullLength;
    const start = a.clone();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 5), this.tracerMat);
    mesh.position.copy(start).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    this.scene.add(mesh);
    this.shots.push({ mesh, life: 0.075 });
  }

  // Prepara a rodada: cria os aliados (só na primeira vez) e os coloca com vida cheia
  reset(origin, hpMax, dmgMul, count = 3) {
    this.hpMax = hpMax;
    this.dmgMul = dmgMul;

    while (this.list.length < count) {
      const i = this.list.length;
      this.list.push({
        group: this.makeGroup(), x: 0, z: 0, hp: hpMax, dead: false, down: false, downT: 0,
        rescuer: null, rescue: null, reviveT: 0, coverDone: false, cd: 0, t: 0, yaw: 0,
        vx: 0, vz: 0, target: null, recoil: 0, walk: 0, phase: 0,
        index: i, role: ROLES[i % ROLES.length]
      });
    }

    this.list.forEach((a, i) => {
      const p = this.freeSpot(origin.x + (i - 1) * 3, origin.z - 3);
      a.x = p.x;
      a.z = p.z;
      a.renderX = p.x;
      a.renderZ = p.z;
      a.hp = hpMax;
      a.dead = false;
      a.down = false;
      a.downT = 0;
      a.rescuer = null;
      a.rescue = null;
      a.reviveT = 0;
      a.coverDone = false;
      a.vx = 0; a.vz = 0; a.target = null; a.targetScanT = Math.random() * 0.12; a.recoil = 0; a.walk = 0; a.phase = 0;
      a.cd = 0.5 + i * 0.2;
      a.index = i;
      a.role = ROLES[i % ROLES.length];
      a.group.rotation.set(0, a.yaw || 0, 0);
      a.group.position.set(a.x, 0, a.z);
      if (!a.group.parent) this.scene.add(a.group);
    });
  }

  // Há aliados que ainda contam para a equipe (vivos ou caídos esperando resgate)
  alive() {
    return this.list.some(a => !a.dead);
  }

  // Caídos: contagem de 30 segundos e designação dos socorristas
  updateDowned(dt) {
    for (const a of this.list) {
      if (a.dead) continue;
      if (!a.down && a.hp <= 0) {
        a.down = true;
        a.downT = DOWN_TIME;
        a.rescue = null;
        a.group.rotation.x = -Math.PI / 2;
      }
      if (a.down) {
        a.downT -= dt;
        if (a.downT <= 0) {
          a.down = false;
          a.dead = true;
          if (a.rescuer) a.rescuer.rescue = null;
          this.scene.remove(a.group);
        }
      }
    }

    for (const d of this.list) {
      if (!d.down || d.dead) continue;
      if (d.rescuer && !d.rescuer.down && !d.rescuer.dead && d.rescuer.rescue === d) continue;

      // Socorrista: o aliado vivo mais perto que ainda não esteja socorrendo outro
      let best = null;
      let bestD = RESCUE_RANGE;
      for (const r of this.list) {
        if (r === d || r.down || r.dead) continue;
        if (r.rescue && r.rescue !== d) continue;
        const dd = Math.hypot(r.x - d.x, r.z - d.z);
        if (dd < bestD) {
          bestD = dd;
          best = r;
        }
      }
      d.rescuer = best;
      if (best) best.rescue = d;
    }
  }

  // Recebe (dt, enemies, posiçãoDoJogador) — é assim que o modo CS chama
  update(dt, enemies, player) {
    this.updateDowned(dt);

    this.list.forEach((a) => {
      if (a.dead || a.down) {
        this.animateWalk(a, dt, 0);
        return;
      }

      const ox = a.x;
      const oz = a.z;

      a.t += dt;
      const { foe, dist: foeDist } = this.nearestFoe(a, enemies, FOE_RANGE);
      let goal = this.goalFor(a, player, foe, foeDist);

      // Longe demais do jogador: volta a acompanhar, sem ir atrás de inimigos
      if (Math.hypot(a.x - player.x, a.z - player.z) > LEASH) {
        goal = this.followGoal(a, player);
      }

      // Objetivo do modo (ex.: ir até o site), se não houver socorro a fazer
      if (this.objectiveFor && !foe) {
        const o = this.objectiveFor(a);
        if (o) goal = o;
      }

      // No modo CS, garantir que o objetivo tem animação de perna
      if (this.objectiveFor && a.role && a.group) {
        // Força animação mínima para roles CS
        if (!a.walk) a.walk = 0;
        if (!a.phase) a.phase = 0;
      }

      // Socorro: corre até o caído, cria a cobertura e reanima
      const downed = a.rescue && a.rescue.down && !a.rescue.dead ? a.rescue : null;
      if (downed) {
        const dd = Math.hypot(downed.x - a.x, downed.z - a.z);
        if (dd > 2.2) {
          goal = { x: downed.x, z: downed.z, hold: false };
          a.reviveT = 0;
        } else {
          goal = { x: a.x, z: a.z, hold: true };
          if (!downed.coverDone) {
            // Cobertura de gelo entre o caído e o inimigo mais perto (ou o jogador)
            const threat = this.nearestFoe(downed, enemies, 60).foe;
            const tx = threat ? threat.x : player.x;
            const tz = threat ? threat.z : player.z;
            this.placeCover(downed.x, downed.z, tx - downed.x, tz - downed.z);
            downed.coverDone = true;
          }
          a.reviveT += dt;
          if (a.reviveT >= REVIVE_TIME) {
            downed.down = false;
            downed.hp = this.hpMax * REVIVE_HP;
            downed.downT = 0;
            downed.rescuer = null;
            downed.coverDone = false;
            downed.group.rotation.x = 0;
            a.rescue = null;
            a.reviveT = 0;
          }
        }
      } else {
        a.reviveT = 0;
      }

      const sep = this.separation(a);
      const dx = goal.x - a.x;
      const dz = goal.z - a.z;
      const d = Math.hypot(dx, dz);
      const movingGoal = !goal.hold && d > 0.75;
      const roleSpeed = a.role === 'flanco' ? 5.9 : a.role === 'ataque' ? 5.5 : 4.7;
      const rescueSpeed = downed ? 6.2 : roleSpeed;
      const targetVX = movingGoal ? (dx / d) * rescueSpeed : 0;
      const targetVZ = movingGoal ? (dz / d) * rescueSpeed : 0;
      const velocityAlpha = 1 - Math.exp(-dt * (movingGoal ? 8.5 : 10));
      a.vx = (a.vx || 0) + (targetVX - (a.vx || 0)) * velocityAlpha;
      a.vz = (a.vz || 0) + (targetVZ - (a.vz || 0)) * velocityAlpha;
      this.move(a, a.vx * dt + sep.x * dt * 1.8, a.vz * dt + sep.z * dt * 1.8);

      const lookX = downed ? downed.x : foe ? foe.x : player.x;
      const lookZ = downed ? downed.z : foe ? foe.z : player.z;
      const targetYaw = Math.atan2(-(lookX - a.x), -(lookZ - a.z));
      a.yaw = lerpAngle(a.yaw, targetYaw, 1 - Math.exp(-dt * 9));
      a.group.position.set(a.x, 0, a.z);
      const renderAlpha = 1 - Math.exp(-dt * 16);
      a.group.position.x += (a.x - a.group.position.x) * renderAlpha;
      a.group.position.z += (a.z - a.group.position.z) * renderAlpha;
      a.group.rotation.y = a.yaw;
      this.animateWalk(a, dt, Math.hypot(a.x - ox, a.z - oz));

      if (downed) return;

      a.cd = Math.max(0, a.cd - dt);
      a.targetScanT = (a.targetScanT || 0) - dt;
      if (a.targetScanT <= 0 || !a.target || !a.target.alive || a.target.dead || a.target.hp <= 0) {
        this.bestTarget(a, enemies);
        a.targetScanT = 0.14 + Math.random() * 0.06;
      }
      const target = a.target;
      if (target && a.cd <= 0) {
        const distance = Math.hypot(target.x - a.x, target.z - a.z);
        const movingSpeed = Math.hypot(a.vx || 0, a.vz || 0);
        this.shootAt(a, target, enemies, distance, movingSpeed);
        a.cd = (a.role === 'flanco' ? 0.72 : a.role === 'ataque' ? 0.82 : 1.02) + Math.random() * 0.28;
      } else if (!target) {
        a.cd = Math.max(a.cd, 0.12);
      }
    });

    // Coberturas de gelo somem devagar
    for (let i = this.covers.length - 1; i >= 0; i--) {
      const c = this.covers[i];
      c.life -= dt;
      c.material.opacity = 0.72 * Math.min(1, Math.max(0, c.life));
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        c.material.dispose();
        const idx = this.colliders.indexOf(c.collider);
        if (idx >= 0) this.colliders.splice(idx, 1);
        AIPathing.invalidate(this.colliders);
        this.covers.splice(i, 1);
      }
    }

    // Traçantes somem sozinhos
    for (let i = this.shots.length - 1; i >= 0; i--) {
      this.shots[i].life -= dt;
      if (this.shots[i].life <= 0) {
        this.scene.remove(this.shots[i].mesh);
        this.shots[i].mesh.geometry.dispose();
        this.shots.splice(i, 1);
      }
    }
  }
}
