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
    e.group.rotation.x = 0;

    for (const h of e.hitboxes) {
      if (!this.hitboxes.includes(h)) this.hitboxes.push(h);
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
    let best = { x: playerPos.x, y: playerPos.y, z: playerPos.z, ally: null };
    let bestD = Math.hypot(playerPos.x - e.x, playerPos.z - e.z);
    for (const a of this.allies) {
      if (a.hp <= 0) continue;
      const d = Math.hypot(a.x - e.x, a.z - e.z);
      if (d < SHOOT_RANGE && d < bestD && this.lineOfSight(e.x, e.z, a.x, a.z)) {
        best = { x: a.x, y: 1.3, z: a.z, ally: a };
        bestD = d;
      }
    }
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
      this.moveEnemy(e, (dx / dd) * 2.6 * dt, (dz / dd) * 2.6 * dt);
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

  // Movimento com colisão, separando X e Z como o jogador
  moveEnemy(e, dx, dz) {
    const r = 0.4;
    const blocked = (x, z) => this.colliders.some(c =>
      x + r > c.minX && x - r < c.maxX &&
      z + r > c.minZ && z - r < c.maxZ
    );
    if (!blocked(e.x + dx, e.z)) e.x += dx;
    if (!blocked(e.x, e.z + dz)) e.z += dz;

    // Cada modo tem seu próprio mapa: sem arena, vale o limite da cidade.
    const a = this.arena;
    const minX = a ? a.cx - a.half : -95;
    const maxX = a ? a.cx + a.half : 95;
    const minZ = a ? a.cz - a.half : -95;
    const maxZ = a ? a.cz + a.half : 95;

    e.x = Math.max(minX, Math.min(maxX, e.x));
    e.z = Math.max(minZ, Math.min(maxZ, e.z));
  }

  damagePlayer(amount) {
    if (this.state.hp <= 0) return;

    // O modo CS calcula colete/capacete e devolve true quando já aplicou o dano
    const handled = this.onDamagePlayer ? this.onDamagePlayer(amount) : false;
    if (!handled) this.state.hp = Math.max(0, this.state.hp - amount);

    // Cobertura de gelo: inimigo deixou um bloco de gelo onde levou dano
    if (this.iceWalls && Math.random() < 0.3) {
      this.placeIceBlock(this.x, this.z);
    }

    this.flashEl.style.opacity = '1';
    setTimeout(() => { this.flashEl.style.opacity = '0'; }, 120);

    if (this.state.hp <= 0 && this.onPlayerDeath) this.onPlayerDeath();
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

  // Tiro do inimigo: só acontece com linha de visão livre
  shoot(e, pos, dist, tgt) {
    e.recoil = 0.3;
    e.group.updateMatrixWorld(true);
    const from = e.muzzle.getWorldPosition(new this.THREE.Vector3());

    const jitter = 0.8;
    const to = new this.THREE.Vector3(
      pos.x + (Math.random() - 0.5) * jitter,
      1.3 + (Math.random() - 0.5) * jitter,
      pos.z + (Math.random() - 0.5) * jitter
    );
    this.tracer(from, to);

    const chance = Math.min(0.95, Math.max(0.2, Math.min(0.7, 0.75 - dist / 80)) * this.tuning.aim);
    if (tgt && tgt.ally) {
      if (Math.random() < 0.6) tgt.ally.hp -= 8;
    } else if (Math.random() < chance) {
      this.damagePlayer(8);
    }
  }

  updateEnemy(e, dt, playerPos) {
    if (e.rescueTarget && this.handleRescue(e, dt)) return;

    if (this.objectiveFor && e.state !== 'combat') {
      const o = this.objectiveFor(e);

      // Indo para o objetivo, olha em volta: quem aparece na frente entra em
      // combate em vez de continuar andando de costas para o inimigo.
      e.blindT = Math.max(0, (e.blindT || 0) - dt);
      const spotted = this.pickTarget(e, playerPos);
      if (spotted && e.blindT <= 0) {
        const sd = Math.hypot(spotted.x - e.x, spotted.z - e.z);
        if (sd < SHOOT_RANGE && this.lineOfSight(e.x, e.z, spotted.x, spotted.z)) {
          e.state = 'combat';
          e.lastSeen = { x: spotted.x, z: spotted.z };
          e.lostT = 0;
        }
      }

      if (e.state !== 'combat' && o) {
        const dx = o.x - e.x;
        const dz = o.z - e.z;
        const dd = Math.hypot(dx, dz);
        if (dd > 1.5) this.moveEnemy(e, (dx / dd) * 2.2 * dt, (dz / dd) * 2.2 * dt);
        e.yaw = Math.atan2(-dx, -dz);
        e.group.position.set(e.x, 0, e.z);
        e.group.rotation.y = e.yaw;
        e.group.updateMatrixWorld(true);
        return;
      }
    }
    const tgt = this.pickTarget(e, playerPos);
    const pos = tgt;
    const dx = pos.x - e.x;
    const dz = pos.z - e.z;
    const dist = Math.hypot(dx, dz);

    // Flashbang: cego, não enxerga nem atira
    e.blindT = Math.max(0, (e.blindT || 0) - dt);
    const sees = e.blindT <= 0 && dist < SHOOT_RANGE && this.lineOfSight(e.x, e.z, pos.x, pos.z);

    if (sees) {
      e.state = 'combat';
      e.lastSeen = { x: pos.x, z: pos.z };
      e.lostT = 0;
    } else if (e.state === 'combat') {
      e.lostT += dt;
      if (e.lostT > 3) e.state = 'idle';
    }

    let moving = 0;

    // Separação: não fica empilhado com outros inimigos
    let sepX = 0;
    let sepZ = 0;
    for (const o of this.list) {
      if (o === e || !o.alive) continue;
      const ox = e.x - o.x;
      const oz = e.z - o.z;
      const od = Math.hypot(ox, oz);
      if (od > 0 && od < 2.5) {
        sepX += (ox / od) * (2.5 - od);
        sepZ += (oz / od) * (2.5 - od);
      }
    }

    // Fuga: perto de morrer, o cauteloso e o agressivo se afastam
    const hpFrac = e.hp / (MAX_HP * this.tuning.hp);
    const fleeing = hpFrac < 0.3 && e.state === 'combat' && e.role !== 'flanqueador';

    if (e.state === 'combat' && e.lastSeen) {
      const tx = e.lastSeen.x - e.x;
      const tz = e.lastSeen.z - e.z;
      const td = Math.hypot(tx, tz) || 1;

      // Olha para o alvo: a frente do modelo é -Z
      e.yaw = Math.atan2(-tx, -tz);

      if (Math.random() < 0.01) e.strafe *= -1;

      // Cada papel prefere uma distância diferente do alvo
      const pref = e.role === 'cauteloso' ? 16 : e.role === 'flanqueador' ? 11 : 8;

      let mx = 0;
      let mz = 0;
      let speed = 2.2;
      if (fleeing) {
        mx = -tx / td;
        mz = -tz / td;
        speed = 3;
      } else if (td > pref + 2) {
        mx = tx / td;
        mz = tz / td;
        speed = 2.5;
      } else if (td < pref - 2) {
        mx = -tx / td;
        mz = -tz / td;
        speed = 2;
      } else {
        // Flanqueador lateraliza com mais força
        const k = e.role === 'flanqueador' ? 1.4 : 1.0;
        mx = (-tz / td) * e.strafe * k;
        mz = (tx / td) * e.strafe * k;
        speed = 1.8;
      }

      mx += sepX * 0.4;
      mz += sepZ * 0.4;
      const ml = Math.hypot(mx, mz) || 1;
      this.moveEnemy(e, (mx / ml) * speed * dt, (mz / ml) * speed * dt);
      moving = 1;
    } else {
      // Patrulha: anda devagar pela área onde nasceu, escolhendo um ponto novo de tempos em tempos
      e.patrolT = (e.patrolT || 0) - dt;
      if (e.patrolT <= 0) {
        const ang = Math.random() * Math.PI * 2;
        const r = 2 + Math.random() * 5;
        e.patrolX = e.homeX + Math.cos(ang) * r;
        e.patrolZ = e.homeZ + Math.sin(ang) * r;
        e.patrolT = 3 + Math.random() * 4;
      }
      const px = (e.patrolX ?? e.homeX) - e.x;
      const pz = (e.patrolZ ?? e.homeZ) - e.z;
      const pd = Math.hypot(px, pz);
      if (pd > 0.6) {
        const mx = px / pd + sepX * 0.4;
        const mz = pz / pd + sepZ * 0.4;
        const ml = Math.hypot(mx, mz) || 1;
        this.moveEnemy(e, (mx / ml) * 1.2 * dt, (mz / ml) * 1.2 * dt);
        e.yaw = Math.atan2(-px, -pz);
        moving = 1;
      }
    }

    // Animação: pernas balançam ao andar, braço sobe com o recuo do tiro
    e.walkAmt = (e.walkAmt || 0) + (moving - (e.walkAmt || 0)) * Math.min(1, dt * 8);
    e.walkT = (e.walkT || 0) + dt * (4 + 3 * e.walkAmt);
    const swing = Math.sin(e.walkT) * 0.7 * e.walkAmt;
    if (e.legL) {
      e.legL.rotation.x = swing;
      e.legR.rotation.x = -swing;
    }
    e.recoil = Math.max(0, (e.recoil || 0) - dt * 1.5);
    if (e.arm) e.arm.rotation.x = -e.recoil;

    e.group.position.set(e.x, 0, e.z);
    e.group.rotation.y = e.yaw;
    e.group.updateMatrixWorld(true);

    // Gelo: cria cobertura quando levou tiro, ou de longe às vezes
    e.iceCd = Math.max(0, (e.iceCd || 0) - dt);
    e.underFire = Math.max(0, (e.underFire || 0) - dt);
    if (e.alive && this.allowIce && e.iceCd <= 0 && dist > 4) {
      if (e.underFire > 0) {
        this.placeEnemyIce(e, pos.x, pos.z);
      } else if (sees && dist > 9 && Math.random() < dt * 0.4) {
        this.placeEnemyIce(e, pos.x, pos.z);
      }
    }

    e.cooldown -= dt;
    if (sees && e.cooldown <= 0) {
      this.shoot(e, pos, dist, tgt);
      e.cooldown = (1.1 + Math.random() * 0.7) * this.tuning.cd;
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
            this.state.kills++;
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
