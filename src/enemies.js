import { AIPathing } from './ai.js';

// Inimigos que atiram: ficam parados até ver o jogador, avançam ou recuam,
// atiram e caem ao morrer. Depois de alguns segundos voltam ao ponto onde
// nasceram. Têm hitboxes invisíveis de corpo e cabeça (cabeça dá dano dobrado).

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
    this.groupAlerts = new Map();
    this.alertSequence = 0;

    this.box = new THREE.BoxGeometry(1, 1, 1);
    this.mats = new Map();
    this.hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.tracerMat = new THREE.MeshBasicMaterial({
      color: 0xffb83d,
      transparent: true,
      opacity: 0.92,
      depthTest: true,
      depthWrite: false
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
  spawn(x, z, team = 'BANDIT') {
    const THREE = this.THREE;
    const isCT = team === 'CT';
    const isT = team === 'T';
    const group = new THREE.Group();
    group.rotation.order = 'YXZ'; // a queda acontece no sentido em que ele olha
    group.position.set(x, 0, z);
    this.scene.add(group);

    // Cores do uniforme
    const shirt = isCT ? 0x26394a : isT ? 0x756044 : 0x8c2f2f;
    const pants = isCT ? 0x303a43 : isT ? 0x514538 : 0x2d3446;
    const boots = 0x1b1b1b;
    const vest = isCT ? 0x59634c : isT ? 0x8a7650 : 0x3d3f45;
    const belt = isCT ? 0x242c30 : 0x2a2a2a;
    const pack = isCT ? 0x4b5949 : 0x62533b;
    const skin = 0xd9a77e;
    const hair = isCT ? 0x24292d : 0x2b1d14;
    const armorAccent = isCT ? 0x77836a : 0x9a8459;
    const headGear = isCT ? 0x303c42 : 0x5e4e3b;
    const gunDark = 0x222222;
    const stock = 0x5a4632;

    const e = {
      group,
      team,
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
      weaponType: ['rifle', 'smg', 'shotgun', 'sniper'][Math.floor(Math.random() * 4)],
      slideT: 0,
      slideCooldown: 2 + Math.random() * 3,
      slideVX: 0,
      slideVZ: 0,
      groupId: `${Math.round(x / 40)}:${Math.round(z / 40)}`, 
      flankDir: Math.random() < 0.5 ? -1 : 1,
      alertStamp: -1,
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
    if (isCT) {
      // Counter-terrorist / police silhouette: combat helmet, dark visor and radio gear.
      this.part(group, headGear, 0, 2.12, 0, 0.48, 0.20, 0.48);
      this.part(group, 0x171f25, 0, 1.90, -0.218, 0.34, 0.14, 0.035);
      this.part(group, 0x242d32, -0.26, 1.86, 0, 0.08, 0.22, 0.16);
      this.part(group, 0x242d32, 0.26, 1.86, 0, 0.08, 0.22, 0.16);
      this.part(group, armorAccent, 0, 1.28, -0.245, 0.48, 0.28, 0.045);
      this.part(group, 0x2b3435, -0.22, 1.10, -0.25, 0.14, 0.16, 0.06);
      this.part(group, 0x2b3435, 0.22, 1.10, -0.25, 0.14, 0.16, 0.06);
    } else if (isT) {
      // Terrorist silhouette: cloth head wrap, face covering and chest webbing.
      this.part(group, headGear, 0, 2.10, 0.02, 0.46, 0.17, 0.46);
      this.part(group, 0x302a23, 0, 1.81, -0.22, 0.34, 0.20, 0.035);
      this.part(group, 0x9b8459, 0, 1.34, -0.25, 0.10, 0.68, 0.05);
      this.part(group, 0x9b8459, 0, 1.34, -0.25, 0.58, 0.10, 0.05);
      this.part(group, 0x51412e, -0.25, 1.13, -0.22, 0.13, 0.18, 0.08);
      this.part(group, 0x51412e, 0.25, 1.13, -0.22, 0.13, 0.18, 0.08);
    }

    // Ombro direito: braço, mão e arma giram juntos ao atirar
    const arm = new THREE.Group();
    arm.position.set(0.5, 1.5, -0.05);
    group.add(arm);
    this.part(arm, shirt, 0, -0.3, 0, 0.25, 0.8, 0.25);
    this.part(arm, skin, -0.05, -0.48, -0.35, 0.14, 0.14, 0.14);
    const gunScale = e.weaponType === 'sniper' ? 1.45 : e.weaponType === 'smg' ? 0.72 : e.weaponType === 'shotgun' ? 1.12 : 1;
    this.part(arm, gunDark, -0.05, -0.25, -0.7, 0.14, 0.16, 0.9 * gunScale);
    this.part(arm, stock, -0.05, -0.3, 0.07, 0.12, 0.2, e.weaponType === 'smg' ? 0.28 : 0.4);
    this.part(arm, gunDark, -0.05, -0.42, -0.65, 0.08, 0.2, e.weaponType === 'shotgun' ? 0.16 : 0.1);
    if (e.weaponType === 'sniper') {
      this.part(arm, 0x171c20, -0.05, -0.115, -0.55, 0.09, 0.085, 0.34); // scope
      this.part(arm, 0x303a32, -0.05, -0.25, -1.12, 0.075, 0.075, 0.48); // long barrel
    } else if (e.weaponType === 'shotgun') {
      this.part(arm, 0x30363b, -0.12, -0.23, -0.97, 0.065, 0.065, 0.48);
      this.part(arm, 0x20262b, -0.05, -0.43, -0.72, 0.12, 0.20, 0.18);
    } else if (e.weaponType === 'smg') {
      this.part(arm, 0x171c20, -0.05, -0.25, -1.02, 0.09, 0.09, 0.16);
      this.part(arm, 0x20262b, -0.05, -0.42, -0.54, 0.09, 0.24, 0.13);
    } else {
      this.part(arm, 0x252b30, -0.05, -0.12, -0.62, 0.06, 0.05, 0.25);
    }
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
    AIPathing.invalidate(this.colliders);

    this.iceWalls.length = 0;

    for (const t of this.tracers) {
      this.scene.remove(t.group);
    }

    this.tracers.length = 0;
    this.allies.length = 0;
    this.groupAlerts.clear();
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

  ignite(enemy, damagePerSecond = 9) {
    if (!enemy || !enemy.alive) return;
    enemy.burnT = Math.max(enemy.burnT || 0, 3.0);
    enemy.burnTick = Math.min(enemy.burnTick || 0, 0.08);
    enemy.burnDamage = Math.max(enemy.burnDamage || 0, damagePerSecond);
    if (!enemy.fireVisual) {
      const flameGroup = new this.THREE.Group();
      const material = new this.THREE.MeshBasicMaterial({ color: 0xff7628, transparent: true, opacity: 0.82 });
      for (let i = 0; i < 3; i++) {
        const flame = new this.THREE.Mesh(new this.THREE.ConeGeometry(0.13, 0.52, 5), material);
        flame.position.set((i - 1) * 0.2, 1.55 + (i % 2) * 0.1, 0.05);
        flame.rotation.z = (i - 1) * 0.2;
        flameGroup.add(flame);
      }
      enemy.group.add(flameGroup);
      enemy.fireVisual = flameGroup;
    }
  }

  igniteArea(x, z, radius, damagePerSecond = 9) {
    for (const enemy of this.list) {
      if (!enemy.alive) continue;
      if (Math.hypot(enemy.x - x, enemy.z - z) <= radius) this.ignite(enemy, damagePerSecond);
    }
  }

  // Chamado pela arma quando o tiro acerta uma hitbox
  applyHit(obj, damage) {
    const e = obj.userData.enemy;
    if (!e || e.dead) return false;
    if (e.down) {
      this.finishDowned(e);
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
    if (e.hp <= 0) this.kill(e);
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
    e.targetVisible = !!best;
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

    const W = 4.6;
    const H = 2.6;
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
    const wall = { mesh, material, collider, life: 6, hp: 220, maxHp: 220 };
    collider.iceWall = wall;
    this.colliders.push(collider);
    AIPathing.invalidate(this.colliders);
    this.iceWalls.push(wall);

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
        AIPathing.invalidate(this.colliders);
        this.iceWalls.splice(i, 1);
      }
    }
  }

  kill(e) {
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
    this.state.kills++;
  }

  // Caído que leva outro tiro morre de vez
  finishDowned(e) {
    e.down = false;
    e.dead = true;
    e.alive = false;
    if (e.rescuer) e.rescuer.rescueTarget = null;
    this.hitboxes = this.hitboxes.filter(h => h.userData.enemy !== e);
    this.state.kills++;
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
      e.navGoal = { x: d.x, z: d.z };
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

    e.group.position.set(e.x, e.slideT > 0 ? -0.14 : 0, e.z);
    e.group.rotation.y = e.yaw;
    e.group.rotation.z += ((e.slideT > 0 ? e.strafe * 0.16 : 0) - e.group.rotation.z) * (1 - Math.exp(-dt * 12));
    e.group.updateMatrixWorld(true);
    return true;
  }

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
    const candidates = AIPathing.candidatesInBounds(
      this.colliders, Math.min(x0, x1) - 0.5, Math.min(z0, z1) - 0.5,
      Math.max(x0, x1) + 0.5, Math.max(z0, z1) + 0.5
    );
    for (const collider of candidates) {
      if (this.segmentHitsBox(x0, z0, x1, z1, collider)) return false;
    }
    return true;
  }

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

    const distance = Math.hypot(dx, dz);
    if (distance < 0.0001) return;
    const goal = e.navGoal || { x: e.x + dx, z: e.z + dz };
    const bounds = this.arena
      ? { minX: this.arena.cx - this.arena.half, maxX: this.arena.cx + this.arena.half,
          minZ: this.arena.cz - this.arena.half, maxZ: this.arena.cz + this.arena.half }
      : { minX: -195, maxX: 195, minZ: -195, maxZ: 195 };
    e.navTimer = Math.max(0, (e.navTimer || 0) - Math.max(0, dt));
    const goalShift = e.navGoalCached ? Math.hypot(goal.x - e.navGoalCached.x, goal.z - e.navGoalCached.z) : Infinity;
    if (!e.navRoute || e.navTimer <= 0 || goalShift > 3.0) {
      e.navRoute = AIPathing.findPath(e, goal, this.colliders, { radius: 0.4, height: 1.9, bounds, cellSize: 1.5 });
      e.navIndex = e.navRoute && e.navRoute.length > 1 ? 1 : 0;
      e.navGoalCached = { x: goal.x, z: goal.z };
      e.navTimer = 0.72;
    }
    let waypoint = goal;
    if (e.navRoute && e.navRoute.length > 1) {
      while (e.navIndex < e.navRoute.length - 1 && Math.hypot(e.navRoute[e.navIndex].x - e.x, e.navRoute[e.navIndex].z - e.z) < 0.9) e.navIndex++;
      waypoint = e.navRoute[Math.min(e.navIndex, e.navRoute.length - 1)] || goal;
    }
    const direction = AIPathing.steer(e, waypoint, this.colliders, {
      radius: 0.4, height: 1.9, preference: e.role === 'flanqueador' ? -1 : 1
    });
    AIPathing.move(e, direction.x * distance, direction.z * distance, this.colliders, {
      radius: 0.4, height: 1.9, maxStep: 0.16, side: e.strafe || 1, bounds
    });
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

  tracer(from, to) {
    const THREE = this.THREE;
    const fullLength = from.distanceTo(to);
    if (fullLength < 0.01) return;
    const dir = to.clone().sub(from).normalize();
    const len = fullLength;
    const start = from.clone();
    const group = new THREE.Group();
    group.position.copy(start).add(to).multiplyScalar(0.5);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, len, 5),
      new THREE.MeshBasicMaterial({ color: 0xfff0d5, transparent: true, opacity: 0.98, depthTest: true, depthWrite: false })
    );
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, len, 6),
      new THREE.MeshBasicMaterial({ color: 0xffb83d, transparent: true, opacity: 0.72, depthTest: true, depthWrite: false })
    );

    group.add(glow, core);
    this.scene.add(group);
    this.tracers.push({ group, core, glow, life: 0.11, max: 0.11 });
  }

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

    const profile = {
      rifle: { damage: 9, range: 1, accuracy: 1, movingPenalty: 0.17 },
      smg: { damage: 6, range: 0.88, accuracy: 0.88, movingPenalty: 0.12 },
      shotgun: { damage: dist < 8 ? 18 : dist < 16 ? 11 : 5, range: 0.78, accuracy: 0.78, movingPenalty: 0.22 },
      sniper: { damage: 18, range: 1.25, accuracy: 1.18, movingPenalty: 0.20 }
    }[e.weaponType] || { damage: 8, range: 1, accuracy: 1, movingPenalty: 0.17 };
    const chance = Math.max(0.06, Math.min(0.92,
      (0.82 - dist * 0.011 * profile.range - (moving ? profile.movingPenalty : 0.04)) * aimScale * profile.accuracy
    ));
    if (Math.random() < chance) {
      if (tgt && tgt.ally) {
        tgt.ally.hp = Math.max(0, tgt.ally.hp - profile.damage);
      } else {
        this.damagePlayer(profile.damage);
      }
    }
  }

  updateEnemy(e, dt, playerPos) {
    if (e.rescueTarget && this.handleRescue(e, dt)) return;

    e.blindT = Math.max(0, (e.blindT || 0) - dt);
    e.sensorT = (e.sensorT || 0) - dt;
    if (e.sensorT <= 0 || !e.cachedTarget || (e.cachedTarget.ally && (e.cachedTarget.ally.hp <= 0 || e.cachedTarget.ally.dead || e.cachedTarget.ally.down))) {
      e.cachedTarget = this.pickTarget(e, playerPos);
      e.sensorT = 0.12 + Math.random() * 0.035;
    }
    const target = e.cachedTarget;
    if (target.player) { target.x = playerPos.x; target.y = playerPos.y; target.z = playerPos.z; }
    else if (target.ally) { target.x = target.ally.x; target.y = 1.3; target.z = target.ally.z; }
    const targetDist = Math.hypot(target.x - e.x, target.z - e.z);
    const sees = e.blindT <= 0 && e.targetVisible && targetDist < SHOOT_RANGE;

    if (sees) {
      e.state = 'combat';
      e.lastSeen = { x: target.x, y: target.y, z: target.z, ally: target.ally || null };
      e.lostT = 0;
      if (e.groupId != null) {
        this.groupAlerts.set(e.groupId, {
          x: target.x, y: target.y, z: target.z, ally: target.ally || null,
          ttl: 3.8, stamp: ++this.alertSequence
        });
      }
    } else {
      const alert = this.groupAlerts.get(e.groupId);
      if (alert && alert.ttl > 0 && e.alertStamp !== alert.stamp) {
        e.state = 'combat';
        e.lastSeen = { x: alert.x, y: alert.y, z: alert.z, ally: alert.ally || null };
        e.lostT = 0;
        e.alertStamp = alert.stamp;
      }
      if (e.state === 'combat') {
      e.lostT += dt;
      if (e.lostT > 3.2) {
        e.state = 'idle';
        e.lastSeen = null;
        e.burstLeft = 0;
      }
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
    const retreatAt = e.role === 'cauteloso' ? 0.38 :
      e.role === 'flanqueador' ? 0.20 : 0.12;
    const fleeing = hpFrac < retreatAt && e.state === 'combat';
    let desiredX = 0;
    let desiredZ = 0;
    let desiredSpeed = 0;
    let faceX = target.x;
    let faceZ = target.z;

    if (e.state === 'combat' && e.lastSeen) {
      const tx = e.lastSeen.x - e.x;
      const tz = e.lastSeen.z - e.z;
      const d = Math.hypot(tx, tz) || 1;
      const pref = e.role === 'cauteloso' ? 17 : e.role === 'flanqueador' ? 11 : 7.5;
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
        if (Math.random() < dt * (e.role === 'flanqueador' ? 0.28 : 0.7)) e.strafe *= -1;
        const flank = e.role === 'flanqueador' ? 1.7 : e.role === 'cauteloso' ? 0.72 : 1;
        const strafeDir = e.role === 'flanqueador' ? e.flankDir : e.strafe;
        desiredX = (-tz / d) * strafeDir * flank;
        desiredZ = (tx / d) * strafeDir * flank;
        desiredSpeed = e.role === 'flanqueador' ? 2.9 : e.role === 'cauteloso' ? 1.35 : 2.05;
      }
      if (e.role === 'flanqueador') {
        // Gradually orbit instead of repeatedly walking straight into cover.
        desiredX += (tx / d) * 0.10;
        desiredZ += (tz / d) * 0.10;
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

    e.navGoal = { x: faceX, z: faceZ };
    desiredX += sepX * 0.58;
    desiredZ += sepZ * 0.58;
    const desiredLength = Math.hypot(desiredX, desiredZ);
    if (desiredLength > 1) {
      desiredX /= desiredLength;
      desiredZ /= desiredLength;
    }
    e.slideCooldown = Math.max(0, (e.slideCooldown || 0) - dt);
    if (e.slideT <= 0 && e.slideCooldown <= 0 && e.state === 'combat' && !fleeing && desiredSpeed > 2.5 && Math.random() < dt * 0.32) {
      const length = Math.hypot(desiredX, desiredZ) || 1;
      e.slideVX = (desiredX / length) * 5.2;
      e.slideVZ = (desiredZ / length) * 5.2;
      e.slideT = 0.48;
      e.slideCooldown = 4 + Math.random() * 3;
    }
    if (e.slideT > 0) {
      e.slideT = Math.max(0, e.slideT - dt);
      this.moveEnemy(e, e.slideVX * dt, e.slideVZ * dt, 0);
    } else {
      this.moveEnemy(e, desiredX * desiredSpeed * dt, desiredZ * desiredSpeed * dt, dt);
    }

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
    e.group.position.set(e.x, e.slideT > 0 ? -0.14 : 0, e.z);
    e.group.rotation.y = e.yaw;
    e.group.rotation.z += ((e.slideT > 0 ? e.strafe * 0.16 : 0) - e.group.rotation.z) * (1 - Math.exp(-dt * 12));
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
      if (!e.burstLeft) {
        e.burstLeft = e.role === 'agressivo'
          ? 3 + Math.floor(Math.random() * 3)
          : e.role === 'cauteloso' ? 2 : 3 + Math.floor(Math.random() * 2);
      }
      this.shoot(e, target, targetDist, target);
      e.burstLeft--;
      if (e.burstLeft > 0) {
        const gunInterval = e.weaponType === 'smg' ? 0.12 : e.weaponType === 'sniper' ? 0.48 : e.weaponType === 'shotgun' ? 0.62 : 0.20;
        const interval = e.weaponType === 'rifle' ? (e.role === 'agressivo' ? 0.16 : e.role === 'cauteloso' ? 0.32 : 0.22) : gunInterval;
        e.cooldown = (interval + Math.random() * 0.08) * this.tuning.cd;
      } else {
        const pause = e.role === 'agressivo' ? 0.48 :
          e.role === 'cauteloso' ? 1.05 : 0.72;
        e.burstPause = (pause + Math.random() * 0.45) * this.tuning.cd;
        e.cooldown = e.burstPause;
      }
    }
  }

  update(dt, pos) {
    this.playerPos = { x: pos.x, y: pos.y, z: pos.z };
    for (const [groupId, alert] of this.groupAlerts) {
      alert.ttl -= dt;
      if (alert.ttl <= 0) this.groupAlerts.delete(groupId);
    }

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
            this.state.kills++;
          }
        } else if (e.deathT >= REVIVE_DELAY && !this.noRevive) {
          this.revive(e);
        }
        continue;
      }
      if (e.burnT > 0 && e.alive) {
        e.burnT = Math.max(0, e.burnT - dt);
        if (e.burnT <= 0 && e.fireVisual) { e.group.remove(e.fireVisual); e.fireVisual.traverse(o => { o.geometry?.dispose?.(); }); e.fireVisual.children.forEach(o => o.material?.dispose?.()); e.fireVisual = null; }
        e.burnTick = (e.burnTick || 0) - dt;
        if (e.fireVisual) { e.fireVisual.rotation.y += dt * 3; e.fireVisual.scale.y = 0.9 + Math.sin(performance.now() * 0.02) * 0.12; }
        if (e.burnTick <= 0) {
          e.burnTick = 0.35;
          e.hp -= (e.burnDamage || 8) * 0.35;
          if (e.hp <= 0) { this.kill(e); continue; }
        }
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
      t.core.material.opacity = 0.98 * k;
      t.glow.material.opacity = 0.72 * k;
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
