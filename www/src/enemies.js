// Inimigos que atiram: ficam parados até ver o jogador, avançam ou recuam,
// atiram e caem ao morrer. Depois de alguns segundos voltam ao ponto onde
// nasceram. Têm hitboxes invisíveis de corpo e cabeça (cabeça dá dano dobrado).

import { loadSettings } from './settings.js';

const MAX_HP = 100;
const SHOOT_RANGE = 35;
const REVIVE_DELAY = 8;
const DOWN_TIME = 30;      // segundos caído no squad antes de morrer de vez
const RESCUE_RANGE = 60;
const SPAWNS = [
  [-12, -34], [12, -34], [-10, 32], [14, 34], [-40, 0],
  [40, 0], [0, -50], [0, 50], [-46, 20], [46, -20]
];

export class Enemies {
  constructor(THREE, scene, state, colliders) {
    this.THREE = THREE;
    this.scene = scene;
    this.state = state; // { hp, kills }
    this.colliders = colliders;

    this.list = [];
    this.hitboxes = [];
    this.tracers = [];
    this.playerPos = { x: 0, y: 1.7, z: 8 };
    this.onPlayerDeath = null;
    this.onDamagePlayer = null; // modo CS: aplica colete/capacete
    this.iceWalls = [];
    this.allowIce = true; // o modo CS desliga as paredes de gelo
    this.allies = []; // aliados do squad: { x, z, hp }
    this.tuning = { hp: 1, aim: 1, cd: 1 }; // dificuldade dos inimigos
    this.downMode = false; // squad: caem em vez de morrer e esperam socorro
    this.objectiveFor = null; // modo CS: objetivo quando não estão em combate
    this.arena = null; // { cx, cz, half } quando o modo tem mapa próprio (squad/CS)

    this.box = new THREE.BoxGeometry(1, 1, 1);
    this.mats = new Map();
    this.hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.tracerMat = new THREE.MeshBasicMaterial({
      color: 0xff5544,
      transparent: true
    });

    // Tela vermelha quando o jogador leva dano
    this.flashEl = document.createElement('div');
    this.flashEl.style.cssText =
      'position:fixed;left:0;top:0;width:100%;height:100%;' +
      'background:rgba(200,0,0,.35);opacity:0;pointer-events:none;' +
      'transition:opacity .25s;z-index:4;';
    document.body.appendChild(this.flashEl);
  }

  mat(color) {
    if (!this.mats.has(color)) {
      this.mats.set(color, new this.THREE.MeshLambertMaterial({ color }));
    }
    return this.mats.get(color);
  }

  part(parent, color, x, y, z, sx, sy, sz) {
    const m = new this.THREE.Mesh(this.box, this.mat(color));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  }

  hitbox(parent, enemy, head, x, y, z, sx, sy, sz) {
    const m = new this.THREE.Mesh(this.box, this.hitMat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.userData = { enemy, head };
    parent.add(m);
    this.hitboxes.push(m);
    enemy.hitboxes.push(m);
    return m;
  }

  // Cria um inimigo no ponto (x, z), que também é o ponto de volta
  spawn(x, z) {
    const THREE = this.THREE;
    const group = new THREE.Group();
    group.rotation.order = 'YXZ'; // a queda acontece no sentido em que ele olha
    group.position.set(x, 0, z);
    this.scene.add(group);

    // Cores do uniforme
    const shirt = 0x8c2f2f;
    const pants = 0x2d3446;
    const boots = 0x1b1b1b;
    const vest = 0x3d3f45;
    const belt = 0x2a2a2a;
    const pack = 0x4d5b3a;
    const skin = 0xd9a77e;
    const hair = 0x2b1d14;
    const gunDark = 0x222222;
    const stock = 0x5a4632;

    const e = {
      group,
      homeX: x,
      homeZ: z,
      x,
      z,
      yaw: 0,
      hp: MAX_HP * this.tuning.hp,
      alive: true,
      state: 'idle',
      cooldown: 1 + Math.random(),
      lastSeen: null,
      lostT: 0,
      deathT: 0,
      moveVX: 0,
      moveVZ: 0,
      burstLeft: 0,
      burstPause: 0,
      patrolT: 0,
      strafe: Math.random() < 0.5 ? 1 : -1,
      role: ['agressivo', 'cauteloso', 'flanqueador'][Math.floor(Math.random() * 3)],
      muzzle: null,
      hitboxes: []
    };

    // Quadris: as pernas giram nos quadris ao andar
    const legL = new THREE.Group();
    legL.position.set(-0.2, 0.95, 0);
    group.add(legL);
    const legR = new THREE.Group();
    legR.position.set(0.2, 0.95, 0);
    group.add(legR);
    this.part(legL, pants, 0, -0.35, 0, 0.3, 0.7, 0.3);
    this.part(legR, pants, 0, -0.35, 0, 0.3, 0.7, 0.3);
    this.part(legL, boots, 0, -0.83, -0.04, 0.32, 0.24, 0.36);
    this.part(legR, boots, 0, -0.83, -0.04, 0.32, 0.24, 0.36);
    e.legL = legL;
    e.legR = legR;

    // Tronco, mochila, cabeça e cabelo (parados no corpo)
    this.part(group, shirt, 0, 1.2, 0, 0.7, 0.9, 0.4);
    this.part(group, vest, 0, 1.22, -0.03, 0.76, 0.62, 0.44);
    this.part(group, belt, 0, 0.84, 0, 0.72, 0.1, 0.42);
    this.part(group, pack, 0, 1.25, 0.3, 0.6, 0.7, 0.3);
    this.part(group, skin, 0, 1.85, 0, 0.42, 0.42, 0.42);
    this.part(group, hair, 0, 2.06, 0.02, 0.44, 0.12, 0.44);
    // Gorro e barba de Papai Noel (edição de Natal; some com o tema desligado)
    if (loadSettings().natal !== 'nao') {
      this.part(group, 0xf5f5f5, 0, 1.68, -0.19, 0.36, 0.34, 0.1);
      this.part(group, 0xc1272d, 0, 2.12, 0, 0.48, 0.15, 0.48);
      this.part(group, 0xc1272d, 0.03, 2.33, 0.02, 0.4, 0.32, 0.4);
      this.part(group, 0xffffff, 0.2, 2.52, 0.05, 0.16, 0.16, 0.16);
    }

    // Ombro direito: braço, mão e arma giram juntos ao atirar
    const arm = new THREE.Group();
    arm.position.set(0.5, 1.5, -0.05);
    group.add(arm);
    this.part(arm, shirt, 0, -0.3, 0, 0.25, 0.8, 0.25);
    this.part(arm, skin, -0.05, -0.48, -0.35, 0.14, 0.14, 0.14);
    this.part(arm, gunDark, -0.05, -0.25, -0.7, 0.14, 0.16, 0.9);
    this.part(arm, stock, -0.05, -0.3, 0.07, 0.12, 0.2, 0.4);
    this.part(arm, gunDark, -0.05, -0.42, -0.65, 0.08, 0.2, 0.1);
    e.arm = arm;

    const muzzle = new THREE.Object3D();
    muzzle.position.set(-0.05, -0.25, -1.15);
    arm.add(muzzle);
    e.muzzle = muzzle;

    // Hitboxes invisíveis para o tiro
    this.hitbox(group, e, false, 0, 1.2, 0, 0.8, 1.0, 0.5);
    this.hitbox(group, e, true, 0, 1.85, 0, 0.5, 0.5, 0.5);

    this.list.push(e);
  }

  // Limpa tudo (inimigos, gelo e rastros) para (re)começar uma partida.
  // Usado pelo modo Squad antes de reposicionar os inimigos.
  reset() {
    for (const e of this.list) {
      this.scene.remove(e.group);
    }

    this.list.length = 0;
    this.hitboxes.length = 0;

    for (const w of this.iceWalls) {
      this.scene.remove(w.mesh);
      w.material.dispose();

      const idx = this.colliders.indexOf(w.collider);
      if (idx >= 0) this.colliders.splice(idx, 1);
    }

    this.iceWalls.length = 0;

    for (const t of this.tracers) {
      this.scene.remove(t.group);
    }

    this.tracers.length = 0;
    this.allies.length = 0;
  }

  // Recebe a lista de pontos de nascimento vinda do mapa
  spawnAll(points = SPAWNS) {
    for (const [x, z] of points) {
      this.spawn(x, z);
    }
  }

  // Volta o inimigo ao ponto de origem com a vida cheia
  revive(e) {
    e.alive = true;
    e.dead = false;
    e.hp = MAX_HP * this.tuning.hp;
    e.x = e.homeX;
    e.z = e.homeZ;
    e.state = 'idle';
    e.lastSeen = null;
    e.lostT = 0;
    e.deathT = 0;
    e.cooldown = 1;
    e.moveVX = 0;
    e.moveVZ = 0;
    e.burstLeft = 0;
    e.burstPause = 0;
    e.group.rotation.x = 0;

    for (const h of e.hitboxes) {
      if (!this.hitboxes.includes(h)) this.hitboxes.push(h);
    }
  }

  // Chamado pela arma quando o tiro acerta uma hitbox.
  // byPlayer=false para tiros de aliados/bots: o abate não é do jogador
  // (não infla placar nem XP).
  applyHit(obj, damage, byPlayer = true) {
    const e = obj.userData.enemy;
    if (!e || e.dead) return false;
    if (e.down) {
      this.finishDowned(e, byPlayer);
      return true;
    }
    if (!e.alive) return false;

    const dmg = obj.userData.head ? damage * 2.5 : damage;
    e.hp -= dmg;

    // Quem foi atingido passa a reagir e olha para o jogador
    e.state = 'combat';
    e.lostT = 0;
    e.lastSeen = { x: this.playerPos.x, z: this.playerPos.z };

    // Levou tiro: fica em alerta para criar uma parede de gelo
    e.underFire = 2;
    if (e.hp <= 0) this.kill(e, byPlayer);
    return e.hp <= 0;
  }

  // Dano em área (granada): quem está mais perto do centro leva mais dano
  damageArea(x, z, radius, damage) {
    for (const e of this.list) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d > radius) continue;
      e.hp -= damage * (1 - (d / radius) * 0.5);
      e.state = 'combat';
      e.lostT = 0;
      e.lastSeen = { x: this.playerPos.x, z: this.playerPos.z };
      if (e.hp <= 0) this.kill(e);
    }
  }

  // Alvo do inimigo: o mais perto entre o jogador e os aliados vivos, com linha de visão
  pickTarget(e, playerPos) {
    const candidates = [{
      x: playerPos.x, y: playerPos.y, z: playerPos.z,
      ally: null, player: true
    }];
    for (const a of this.allies) {
      if (!a || a.hp <= 0 || a.dead || a.down) continue;
      candidates.push({ x: a.x, y: 1.3, z: a.z, ally: a, player: false });
    }

    let best = null;
    let bestScore = Infinity;
    for (const candidate of candidates) {
      const d = Math.hypot(candidate.x - e.x, candidate.z - e.z);
      if (d > SHOOT_RANGE + 3) continue;
      if (!this.lineOfSight(e.x, e.z, candidate.x, candidate.z)) continue;
      // Prefer the nearest visible opponent, with a short focus bonus for the last target.
      const sameTarget = e.targetRef && (
        (candidate.player && e.targetRef.player) ||
        (candidate.ally && candidate.ally === e.targetRef.ally)
      );
      const score = d - (sameTarget ? 2.5 : 0) - (candidate.player ? 0 : 0.25);
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    }

    // Preserve the player as a fallback so an occluded enemy can investigate the last known area.
    if (!best) best = candidates[0];
    e.targetRef = best;
    return best;
  }

  // Parede de gelo do inimigo, entre ele e o jogador. Bloqueia tiros e passagem.
  placeEnemyIce(e, px, pz) {
    const THREE = this.THREE;
    const dx = px - e.x;
    const dz = pz - e.z;
    const d = Math.hypot(dx, dz) || 1;

    const alongX = Math.abs(dx) > Math.abs(dz);
    const cx = e.x + (dx / d) * 2.2;
    const cz = e.z + (dz / d) * 2.2;

    // Não cria gelo em cima do jogador
    if (Math.hypot(px - cx, pz - cz) < 2.5) return false;

    const W = 3.4;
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

    const collider = { minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2 };
    this.colliders.push(collider);
    this.iceWalls.push({ mesh, material, collider, life: 6 });

    e.iceCd = 10;
    return true;
  }

  updateEnemyIce(dt) {
    for (let i = this.iceWalls.length - 1; i >= 0; i--) {
      const w = this.iceWalls[i];
      w.life -= dt;
      w.material.opacity = 0.72 * Math.min(1, Math.max(0, w.life));
      if (w.life <= 0) {
        this.scene.remove(w.mesh);
        w.material.dispose();
        const idx = this.colliders.indexOf(w.collider);
        if (idx >= 0) this.colliders.splice(idx, 1);
        this.iceWalls.splice(i, 1);
      }
    }
  }

  kill(e, byPlayer = true) {
    if (this.downMode) {
      // Squad: cai e espera socorro por 30 segundos
      e.alive = false;
      e.down = true;
      e.downT = DOWN_TIME;
      e.deathT = 0;
      e.rescueTarget = null;
      e.coverDone = false;
      return;
    }
    e.alive = false;
    e.deathT = 0;
    this.hitboxes = this.hitboxes.filter(h => h.userData.enemy !== e);
    if (byPlayer) this.state.kills++;
  }

  // Caído que leva outro tiro morre de vez
  finishDowned(e, byPlayer = true) {
    e.down = false;
    e.dead = true;
    e.alive = false;
    if (e.rescuer) e.rescuer.rescueTarget = null;
    this.hitboxes = this.hitboxes.filter(h => h.userData.enemy !== e);
    if (byPlayer) this.state.kills++;
  }

  // Socorrista: o inimigo vivo mais perto de cada caído (sem repetir socorristas)
  updateRescue() {
    for (const d of this.list) {
      if (!d.down || d.dead) continue;
      if (d.rescuer && d.rescuer.alive && !d.rescuer.dead && d.rescuer.rescueTarget === d) continue;
      let best = null;
      let bestD = RESCUE_RANGE;
      for (const r of this.list) {
        if (r === d || !r.alive || r.dead) continue;
        if (r.rescueTarget && r.rescueTarget !== d) continue;
        const dd = Math.hypot(r.x - d.x, r.z - d.z);
        if (dd < bestD) {
          bestD = dd;
          best = r;
        }
      }
      d.rescuer = best;
      if (best) best.rescueTarget = d;
    }
  }

  // Socorrista correndo até o caído, criando cobertura e reanimando. Retorna true se está socorrendo.
  handleRescue(e, dt) {
    const d = e.rescueTarget;
    if (!d || !d.down || d.dead) {
      e.rescueTarget = null;
      e.reviveT = 0;
      return false;
    }
    const dx = d.x - e.x;
    const dz = d.z - e.z;
    const dd = Math.hypot(dx, dz);
    e.yaw = Math.atan2(-dx, -dz);

    if (dd > 2.2) {
      this.moveEnemy(e, (dx / dd) * 2.6 * dt, (dz / dd) * 2.6 * dt, dt);
    } else {
      e.reviveT = (e.reviveT || 0) + dt;
      if (!d.coverDone) {
        d.coverDone = true;
        this.placeEnemyIce(e, this.playerPos.x, this.playerPos.z);
      }
      if (e.reviveT >= 3) {
        this.reviveFromDown(d);
        e.rescueTarget = null;
        e.reviveT = 0;
      }
    }

    e.group.position.set(e.x, 0, e.z);
    e.group.rotation.y = e.yaw;
    e.group.updateMatrixWorld(true);
    return true;
  }

  // Levanta um caído com 40% da vida
  reviveFromDown(d) {
    d.down = false;
    d.alive = true;
    d.hp = MAX_HP * this.tuning.hp * 0.4;
    d.downT = 0;
    d.rescuer = null;
    d.coverDone = false;
    d.deathT = 0;
    d.group.rotation.x = 0;
  }


  // Teste exato: o segmento cruza a caixa de colisão?
  segmentHitsBox(x0, z0, x1, z1, c) {
    const m = 0.02;
    const minX = c.minX - m, maxX = c.maxX + m;
    const minZ = c.minZ - m, maxZ = c.maxZ + m;
    let tmin = 0;
    let tmax = 1;
    const dx = x1 - x0;
    const dz = z1 - z0;

    if (Math.abs(dx) < 1e-9) {
      if (x0 < minX || x0 > maxX) return false;
    } else {
      let t1 = (minX - x0) / dx;
      let t2 = (maxX - x0) / dx;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }

    if (Math.abs(dz) < 1e-9) {
      if (z0 < minZ || z0 > maxZ) return false;
    } else {
      let t1 = (minZ - z0) / dz;
      let t2 = (maxZ - z0) / dz;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }

    return true;
  }

  lineOfSight(x0, z0, x1, z1) {
    if (this.smokeBlocks && this.smokeBlocks(x0, z0, x1, z1)) return false;
    return !this.colliders.some(c => this.segmentHitsBox(x0, z0, x1, z1, c));
  }

  // Movimento com aceleração e passos pequenos para não atravessar paredes.
  moveEnemy(e, dx, dz, dt = 0) {
    if (dt > 0) {
      const alpha = 1 - Math.exp(-dt * 10);
      const targetVX = dx / dt;
      const targetVZ = dz / dt;
      e.moveVX = (e.moveVX || 0) + (targetVX - (e.moveVX || 0)) * alpha;
      e.moveVZ = (e.moveVZ || 0) + (targetVZ - (e.moveVZ || 0)) * alpha;
      dx = e.moveVX * dt;
      dz = e.moveVZ * dt;
    }

    const r = 0.4;
    const blocked = (x, z) => this.colliders.some(c =>
      x + r > c.minX && x - r < c.maxX &&
      z + r > c.minZ && z - r < c.maxZ && (c.top ?? 99) > 0.6
    );
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.22));
    const sx = dx / steps;
    const sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      const nextX = e.x + sx;
      const nextZ = e.z + sz;
      if (!blocked(nextX, e.z)) e.x = nextX;
      if (!blocked(e.x, nextZ)) e.z = nextZ;
      // If both axes are blocked, small lateral probes let the bot slide around a corner.
      if (blocked(e.x + sx, e.z) && blocked(e.x, e.z + sz)) {
        const side = e.strafe || 1;
        if (!blocked(e.x + (-sz * side), e.z + (sx * side))) {
          e.x += -sz * side;
          e.z += sx * side;
        }
      }
    }

    const a = this.arena;
    const minX = a ? a.cx - a.half : -95;
    const maxX = a ? a.cx + a.half : 95;
    const minZ = a ? a.cz - a.half : -95;
    const maxZ = a ? a.cz + a.half : 95;
    e.x = Math.max(minX, Math.min(maxX, e.x));
    e.z = Math.max(minZ, Math.min(maxZ, e.z));
  }

damagePlayer(amount) {
  if (this.state.hp <= 0 || !Number.isFinite(amount) || amount <= 0) return;

  const handled = this.onDamagePlayer
    ? this.onDamagePlayer(amount)
    : false;

  if (!handled) {
    this.state.hp = Math.max(0, this.state.hp - amount);
  }

  this.flashEl.style.opacity = '1';

  setTimeout(() => {
    this.flashEl.style.opacity = '0';
  }, 120);

  if (this.state.hp <= 0) {
    this.state.hp = 0;
    this.onPlayerDeath?.();
  }
}

  // Rastro com núcleo e halo, que some aos poucos
  tracer(from, to) {
    const THREE = this.THREE;
    const len = from.distanceTo(to);
    const dir = to.clone().sub(from).normalize();
    const group = new THREE.Group();
    group.position.copy(from).add(to).multiplyScalar(0.5);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, len, 4),
      new THREE.MeshBasicMaterial({ color: 0xffd2c8, transparent: true, opacity: 1, depthTest: false })
    );
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, len, 6),
      new THREE.MeshBasicMaterial({ color: 0xff5544, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false })
    );

    group.add(glow, core);
    group.renderOrder = 997;
    this.scene.add(group);
    this.tracers.push({ group, core, glow, life: 0.16, max: 0.16 });
  }

  // Enemy fire uses a controlled burst, with aim error affected by distance and movement.
  shoot(e, pos, dist, tgt) {
    e.recoil = Math.min(0.55, (e.recoil || 0) + 0.32);
    e.group.updateMatrixWorld(true);
    const from = e.muzzle.getWorldPosition(new this.THREE.Vector3());
    const moving = (e.walkAmt || 0) > 0.35;
    const aimScale = Math.max(0.45, this.tuning.aim || 1);
    const error = (0.12 + dist * 0.012 + (moving ? 0.2 : 0.04)) / aimScale;
    const to = new this.THREE.Vector3(
      pos.x + (Math.random() - 0.5) * error * 2,
      (pos.y ?? 1.3) + (Math.random() - 0.5) * error,
      pos.z + (Math.random() - 0.5) * error * 2
    );
    this.tracer(from, to);

    const chance = Math.max(0.08, Math.min(0.9,
      (0.82 - dist * 0.011 - (moving ? 0.17 : 0)) * aimScale
    ));
    if (Math.random() < chance) {
      if (tgt && tgt.ally) {
        tgt.ally.hp = Math.max(0, tgt.ally.hp - 8);
      } else {
        this.damagePlayer(8);
      }
    }
  }

  updateEnemy(e, dt, playerPos) {
    if (e.rescueTarget && this.handleRescue(e, dt)) return;

    e.blindT = Math.max(0, (e.blindT || 0) - dt);
    const target = this.pickTarget(e, playerPos);
    const targetDist = Math.hypot(target.x - e.x, target.z - e.z);
    const sees = e.blindT <= 0 && targetDist < SHOOT_RANGE &&
      this.lineOfSight(e.x, e.z, target.x, target.z);

    if (sees) {
      e.state = 'combat';
      e.lastSeen = { x: target.x, y: target.y, z: target.z, ally: target.ally || null };
      e.lostT = 0;
    } else if (e.state === 'combat') {
      e.lostT += dt;
      if (e.lostT > 3.2) {
        e.state = 'idle';
        e.lastSeen = null;
        e.burstLeft = 0;
      }
    }

    // Separation prevents CTs from stacking in one doorway.
    let sepX = 0;
    let sepZ = 0;
    for (const other of this.list) {
      if (other === e || !other.alive || other.dead) continue;
      const ox = e.x - other.x;
      const oz = e.z - other.z;
      const d = Math.hypot(ox, oz);
      if (d > 0 && d < 2.7) {
        const force = (2.7 - d) / 2.7;
        sepX += (ox / d) * force;
        sepZ += (oz / d) * force;
      }
    }

    const hpFrac = e.hp / Math.max(1, MAX_HP * this.tuning.hp);
    const fleeing = hpFrac < 0.26 && e.state === 'combat' && e.role !== 'flanqueador';
    let desiredX = 0;
    let desiredZ = 0;
    let desiredSpeed = 0;
    let faceX = target.x;
    let faceZ = target.z;

    if (e.state === 'combat' && e.lastSeen) {
      const tx = e.lastSeen.x - e.x;
      const tz = e.lastSeen.z - e.z;
      const d = Math.hypot(tx, tz) || 1;
      const pref = e.role === 'cauteloso' ? 16 : e.role === 'flanqueador' ? 10 : 8;
      if (fleeing) {
        desiredX = -tx / d;
        desiredZ = -tz / d;
        desiredSpeed = 3.1;
      } else if (d > pref + 2.2) {
        desiredX = tx / d;
        desiredZ = tz / d;
        desiredSpeed = e.role === 'agressivo' ? 3.0 : 2.5;
      } else if (d < pref - 2.2) {
        desiredX = -tx / d;
        desiredZ = -tz / d;
        desiredSpeed = 2.1;
      } else {
        if (Math.random() < dt * 0.7) e.strafe *= -1;
        const flank = e.role === 'flanqueador' ? 1.45 : 1;
        desiredX = (-tz / d) * e.strafe * flank;
        desiredZ = (tx / d) * e.strafe * flank;
        desiredSpeed = e.role === 'flanqueador' ? 2.6 : 1.85;
      }
      if (e.role === 'flanqueador') {
        // Gradually orbit instead of repeatedly walking straight into cover.
        desiredX += (tx / d) * 0.18;
        desiredZ += (tz / d) * 0.18;
      }
    } else {
      let goal = null;
      if (this.objectiveFor) goal = this.objectiveFor(e);
      if (!goal) {
        e.patrolT = (e.patrolT || 0) - dt;
        if (e.patrolT <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const r = 2 + Math.random() * 5.5;
          e.patrolX = e.homeX + Math.cos(ang) * r;
          e.patrolZ = e.homeZ + Math.sin(ang) * r;
          e.patrolT = 2.5 + Math.random() * 3.5;
        }
        goal = { x: e.patrolX ?? e.homeX, z: e.patrolZ ?? e.homeZ };
      }
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.hypot(gx, gz);
      faceX = goal.x;
      faceZ = goal.z;
      if (gd > 1.0) {
        desiredX = gx / gd;
        desiredZ = gz / gd;
        desiredSpeed = this.objectiveFor ? 2.6 : 1.25;
      }
    }

    desiredX += sepX * 0.58;
    desiredZ += sepZ * 0.58;
    const desiredLength = Math.hypot(desiredX, desiredZ);
    if (desiredLength > 1) {
      desiredX /= desiredLength;
      desiredZ /= desiredLength;
    }
    this.moveEnemy(e, desiredX * desiredSpeed * dt, desiredZ * desiredSpeed * dt, dt);

    // Smooth world-space facing; this is independent of the player's camera.
    if (e.state === 'combat' && e.lastSeen) {
      faceX = e.lastSeen.x;
      faceZ = e.lastSeen.z;
    }
    const facingYaw = Math.atan2(-(faceX - e.x), -(faceZ - e.z));
    let yawDelta = facingYaw - e.yaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    e.yaw += yawDelta * (1 - Math.exp(-dt * 10));

    const movingSpeed = Math.hypot(e.moveVX || 0, e.moveVZ || 0);
    const moving = movingSpeed > 0.45 ? 1 : 0;
    e.walkAmt = (e.walkAmt || 0) + (moving - (e.walkAmt || 0)) * (1 - Math.exp(-dt * 8));
    e.walkT = (e.walkT || 0) + dt * (4 + 3.5 * e.walkAmt);
    const swing = Math.sin(e.walkT) * 0.62 * e.walkAmt;
    if (e.legL) {
      e.legL.rotation.x = swing;
      e.legR.rotation.x = -swing;
    }
    e.recoil = Math.max(0, (e.recoil || 0) - dt * 1.8);
    if (e.arm) e.arm.rotation.x = -e.recoil;
    e.group.position.set(e.x, 0, e.z);
    e.group.rotation.y = e.yaw;
    e.group.updateMatrixWorld(true);

    // Cover actions have a cooldown and are suppressed while blind or retreating.
    e.iceCd = Math.max(0, (e.iceCd || 0) - dt);
    e.underFire = Math.max(0, (e.underFire || 0) - dt);
    if (e.alive && this.allowIce && e.iceCd <= 0 && sees && targetDist > 6 && !fleeing) {
      if (e.underFire > 0 || (targetDist > 12 && Math.random() < dt * 0.22)) {
        this.placeEnemyIce(e, target.x, target.z);
      }
    }

    e.cooldown = Math.max(0, (e.cooldown || 0) - dt);
    e.burstPause = Math.max(0, (e.burstPause || 0) - dt);
    if (sees && e.cooldown <= 0 && e.burstPause <= 0) {
      if (!e.burstLeft) e.burstLeft = 2 + Math.floor(Math.random() * 3);
      this.shoot(e, target, targetDist, target);
      e.burstLeft--;
      if (e.burstLeft > 0) {
        e.cooldown = (0.22 + Math.random() * 0.12) * this.tuning.cd;
      } else {
        e.burstPause = (0.72 + Math.random() * 0.75) * this.tuning.cd;
        e.cooldown = e.burstPause;
      }
    }
  }

  update(dt, pos) {
    this.playerPos = { x: pos.x, y: pos.y, z: pos.z };

    for (const e of this.list) {
      if (e.dead) continue;
      if (!e.alive) {
        e.deathT = (e.deathT || 0) + dt;
        e.group.rotation.x = -Math.min(1, e.deathT * 3) * (Math.PI / 2);
        if (e.down) {
          e.downT -= dt;
          if (e.downT <= 0) {
            e.down = false;
            e.dead = true;
            if (e.rescuer) e.rescuer.rescueTarget = null;
            this.hitboxes = this.hitboxes.filter(h => h.userData.enemy !== e);
            // Morreu porque o socorro não chegou: não conta como abate do jogador
          }
        } else if (e.deathT >= REVIVE_DELAY && !this.noRevive) {
          this.revive(e);
        }
        continue;
      }
      this.updateEnemy(e, dt, pos);
    }
    if (this.downMode) this.updateRescue();

    this.updateEnemyIce(dt);

    // Rastros somem aos poucos
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      const k = Math.max(0, t.life / t.max);
      t.core.material.opacity = k;
      t.glow.material.opacity = 0.45 * k;
      if (t.life <= 0) {
        this.scene.remove(t.group);
        t.group.children.forEach(m => {
          m.geometry.dispose();
          m.material.dispose();
        });
        this.tracers.splice(i, 1);
      }
    }
  }
}
