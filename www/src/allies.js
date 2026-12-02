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
  constructor(THREE, scene, colliders) {
    this.THREE = THREE;
    this.scene = scene;
    this.colliders = colliders;
    this.list = [];
    this.covers = [];
    this.hpMax = 100;
    this.dmgMul = 1;
    this.shots = [];
    this.objectiveFor = null; // modo CS: objetivo de cada aliado

    this.box = new THREE.BoxGeometry(1, 1, 1);
    this.bodyMat = new THREE.MeshLambertMaterial({ color: 0x2f6fd0 });
    this.skinMat = new THREE.MeshLambertMaterial({ color: 0xd9a77e });
    this.legsMat = new THREE.MeshLambertMaterial({ color: 0x2d3446 });
    this.tracerMat = new THREE.MeshBasicMaterial({ color: 0x6cc4ff });
  }

  makeGroup() {
    const group = new this.THREE.Group();

    // Pernas em dois pivôs separados: giram em volta do quadril ao andar
    const legL = new this.THREE.Group();
    legL.position.set(-0.17, 0.98, 0);
    const legR = new this.THREE.Group();
    legR.position.set(0.17, 0.98, 0);
    group.add(legL, legR);

    for (const leg of [legL, legR]) {
      const part = new this.THREE.Mesh(this.box, this.legsMat);
      part.position.set(0, -0.49, 0);
      part.scale.set(0.28, 0.98, 0.3);
      leg.add(part);
    }

    const parts = [
      [this.bodyMat, 0, 1.2, 0, 0.7, 0.9, 0.4],
      [this.skinMat, 0, 1.85, 0, 0.42, 0.42, 0.42]
    ];
    for (const [material, x, y, z, sx, sy, sz] of parts) {
      const part = new this.THREE.Mesh(this.box, material);
      part.position.set(x, y, z);
      part.scale.set(sx, sy, sz);
      group.add(part);
    }

    group.userData.legs = [legL, legR];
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

    const swing = Math.sin(a.phase) * 0.55 * a.walk;
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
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
    return this.colliders.some(c =>
      x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ && (c.top ?? 99) > 0.6
    );
  }

  // Movimento por eixo, para deslizar ao longo das paredes
  move(a, dx, dz) {
    if (!this.blocked(a.x + dx, a.z)) a.x += dx;
    if (!this.blocked(a.x, a.z + dz)) a.z += dz;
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
    let bestD = SHOOT_RANGE;
    const list = Array.isArray(enemies) ? enemies : Array.isArray(enemies?.list) ? enemies.list : [];
    for (const e of list) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - a.x, e.z - a.z);
      if (d < bestD && enemies.lineOfSight(a.x, a.z, e.x, e.z)) {
        bestD = d;
        best = e;
      }
    }
    return best;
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

    const collider = { minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2 };
    this.colliders.push(collider);
    this.covers.push({ mesh, material, collider, life: 8 });
  }

  tracer(x1, y1, z1, x2, y2, z2) {
    const THREE = this.THREE;
    const a = new THREE.Vector3(x1, y1, z1);
    const b = new THREE.Vector3(x2, y2, z2);
    const len = a.distanceTo(b);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 4), this.tracerMat);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    this.scene.add(mesh);
    this.shots.push({ mesh, life: 0.1 });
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
        index: i, role: ROLES[i % ROLES.length]
      });
    }

    this.list.forEach((a, i) => {
      const p = this.freeSpot(origin.x + (i - 1) * 3, origin.z - 3);
      a.x = p.x;
      a.z = p.z;
      a.hp = hpMax;
      a.dead = false;
      a.down = false;
      a.downT = 0;
      a.rescuer = null;
      a.rescue = null;
      a.reviveT = 0;
      a.coverDone = false;
      a.cd = 0.5 + i * 0.2;
      a.index = i;
      a.role = ROLES[i % ROLES.length];
      a.group.rotation.x = 0;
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

      if (!goal.hold) {
        const dx = goal.x - a.x;
        const dz = goal.z - a.z;
        const d = Math.hypot(dx, dz);
        const sep = this.separation(a);
        if (d > 0.8) {
          const step = Math.min(d, 6 * dt);
          this.move(a, (dx / d) * step + sep.x * dt * 2, (dz / d) * step + sep.z * dt * 2);
        } else {
          this.move(a, sep.x * dt * 2, sep.z * dt * 2);
        }
      }

      // Gira suavemente para o inimigo, ou para o jogador
      const lookX = downed ? downed.x : foe ? foe.x : player.x;
      const lookZ = downed ? downed.z : foe ? foe.z : player.z;
      const targetYaw = Math.atan2(lookX - a.x, lookZ - a.z);
      a.yaw = lerpAngle(a.yaw, targetYaw, Math.min(1, dt * 8));
      a.group.position.set(a.x, 0, a.z);
      a.group.rotation.y = a.yaw;
      this.animateWalk(a, dt, Math.hypot(a.x - ox, a.z - oz));

      // Quem está reanimando não atira
      if (downed) return;

      a.cd -= dt;
      if (a.cd > 0) return;
      const target = this.bestTarget(a, enemies);
      if (target) {
        this.tracer(a.x, 1.4, a.z, target.x, 1.3, target.z);
        enemies.applyHit({ userData: { enemy: target, head: false } }, 14 * this.dmgMul);
        a.cd = 0.9 + Math.random() * 0.4;
      } else {
        a.cd = 0.4;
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
