
// ============================================================
// BLOCKFIRE - SISTEMA DE ALIADOS INTELIGENTES
// Papéis: ataque, cobertura e flanco
// Resgate, reanimação, movimentação e combate
// ============================================================

const ROLES = ['ataque', 'cobertura', 'flanco'];

const LEASH = 26;
const SHOOT_RANGE = 30;
const SEPARATION = 2.2;
const FOE_RANGE = 40;
const DOWN_TIME = 30;
const REVIVE_TIME = 3;
const REVIVE_HP = 0.4;
const RESCUE_RANGE = 60;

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
    this.colliders = colliders || [];

    this.list = [];
    this.covers = [];
    this.shots = [];

    this.hpMax = 100;
    this.dmgMul = 1;
    this.objectiveFor = null;

    this.box = new THREE.BoxGeometry(1, 1, 1);

    this.bodyMat = new THREE.MeshLambertMaterial({
      color: 0x2f6fd0
    });

    this.skinMat = new THREE.MeshLambertMaterial({
      color: 0xd9a77e
    });

    this.legsMat = new THREE.MeshLambertMaterial({
      color: 0x2d3446
    });

    this.tracerMat = new THREE.MeshBasicMaterial({
      color: 0x6cc4ff
    });
  }

  // ==========================================================
  // NORMALIZAÇÃO DA LISTA DE INIMIGOS
  // ==========================================================

  getEnemyList(enemies) {
    if (Array.isArray(enemies)) {
      return enemies;
    }

    if (Array.isArray(enemies?.list)) {
      return enemies.list;
    }

    return [];
  }

  // ==========================================================
  // MODELO DOS ALIADOS
  // ==========================================================

  makeGroup() {
    const group = new this.THREE.Group();

    const parts = [
      [this.legsMat, 0, 0.5, 0, 0.6, 1, 0.3],
      [this.bodyMat, 0, 1.2, 0, 0.7, 0.9, 0.4],
      [this.skinMat, 0, 1.85, 0, 0.42, 0.42, 0.42]
    ];

    for (const [material, x, y, z, sx, sy, sz] of parts) {
      const part = new this.THREE.Mesh(this.box, material);

      part.position.set(x, y, z);
      part.scale.set(sx, sy, sz);

      group.add(part);
    }

    return group;
  }

  // ==========================================================
  // COLISÕES E MOVIMENTAÇÃO
  // ==========================================================

  blocked(x, z, r = 0.5) {
    return this.colliders.some(c =>
      x + r > c.minX &&
      x - r < c.maxX &&
      z + r > c.minZ &&
      z - r < c.maxZ &&
      (c.top ?? 99) > 0.6
    );
  }

  freeSpot(x, z) {
    for (let r = 0; r < 6; r++) {
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;

        const px = x + Math.cos(ang) * r * 1.5;
        const pz = z + Math.sin(ang) * r * 1.5;

        if (!this.blocked(px, pz)) {
          return { x: px, z: pz };
        }
      }
    }

    return { x, z };
  }

  move(a, dx, dz) {
    if (!this.blocked(a.x + dx, a.z)) {
      a.x += dx;
    }

    if (!this.blocked(a.x, a.z + dz)) {
      a.z += dz;
    }
  }

  // ==========================================================
  // DISTANCIAMENTO ENTRE ALIADOS
  // ==========================================================

  separation(a) {
    let sx = 0;
    let sz = 0;

    for (const o of this.list) {
      if (!o || o === a || o.hp <= 0 || o.dead || o.down) {
        continue;
      }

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

  // ==========================================================
  // LOCALIZAÇÃO DE INIMIGOS
  // ==========================================================

  nearestFoe(a, enemies, maxD) {
    let best = null;
    let bestD = maxD;

    const enemyList = this.getEnemyList(enemies);

    for (const e of enemyList) {
      if (!e || !e.alive || e.hp <= 0) {
        continue;
      }

      const d = Math.hypot(
        e.x - a.x,
        e.z - a.z
      );

      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }

    return {
      foe: best,
      dist: bestD
    };
  }

  bestTarget(a, enemies) {
    let best = null;
    let bestD = SHOOT_RANGE;

    const enemyList = this.getEnemyList(enemies);

    for (const e of enemyList) {
      if (!e || !e.alive || e.hp <= 0) {
        continue;
      }

      const d = Math.hypot(
        e.x - a.x,
        e.z - a.z
      );

      if (d >= bestD) {
        continue;
      }

      const visible =
        typeof enemies?.lineOfSight !== 'function' ||
        enemies.lineOfSight(a.x, a.z, e.x, e.z);

      if (visible) {
        bestD = d;
        best = e;
      }
    }

    return best;
  }

  // ==========================================================
  // FORMAÇÃO E COMPORTAMENTO
  // ==========================================================

  followGoal(a, player) {
    const ang = [2.6, -2.6, 0][a.index % 3];
    const dist = [5, 6, 8][a.index % 3];

    return {
      x: player.x -
        Math.sin(ang) * dist +
        Math.sin(a.t * 1.3 + a.index) * 0.8,

      z: player.z -
        Math.cos(ang) * dist +
        Math.cos(a.t * 1.1 + a.index) * 0.8,

      hold: false
    };
  }

  goalFor(a, player, foe, foeDist) {
    if (foe) {
      const dx = a.x - foe.x;
      const dz = a.z - foe.z;

      const d = Math.hypot(dx, dz) || 1;

      if (a.role === 'ataque') {
        return {
          x: foe.x + (dx / d) * 10,
          z: foe.z + (dz / d) * 10,
          hold: false
        };
      }

      if (a.role === 'flanco') {
        const ex = foe.x - player.x;
        const ez = foe.z - player.z;

        const ed = Math.hypot(ex, ez) || 1;

        const side = a.index % 2 === 0 ? 1 : -1;

        return {
          x: foe.x + (-ez / ed) * 8 * side,
          z: foe.z + (ex / ed) * 8 * side,
          hold: false
        };
      }

      if (a.role === 'cobertura' && foeDist < 22) {
        return {
          x: a.x,
          z: a.z,
          hold: true
        };
      }
    }

    return this.followGoal(a, player);
  }

  // ==========================================================
  // COBERTURA VISUAL
  // ==========================================================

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
      minX: cx - sx / 2,
      maxX: cx + sx / 2,
      minZ: cz - sz / 2,
      maxZ: cz + sz / 2
    };

    this.colliders.push(collider);

    this.covers.push({
      mesh,
      material,
      collider,
      life: 8
    });
  }

  // ==========================================================
  // EFEITOS VISUAIS
  // ==========================================================

  tracer(x1, y1, z1, x2, y2, z2) {
    const THREE = this.THREE;

    const a = new THREE.Vector3(x1, y1, z1);
    const b = new THREE.Vector3(x2, y2, z2);

    const len = a.distanceTo(b);

    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, len, 4),
      this.tracerMat
    );

    mesh.position.copy(a).add(b).multiplyScalar(0.5);

    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      b.clone().sub(a).normalize()
    );

    this.scene.add(mesh);

    this.shots.push({
      mesh,
      life: 0.1
    });
  }

  // ==========================================================
  // INICIALIZAÇÃO E RESET
  // ==========================================================

  reset(origin, hpMax, dmgMul, count = 3) {
    this.hpMax = hpMax;
    this.dmgMul = dmgMul;

    while (this.list.length < count) {
      const i = this.list.length;

      this.list.push({
        group: this.makeGroup(),

        x: 0,
        z: 0,

        hp: hpMax,

        dead: false,
        down: false,
        downT: 0,

        rescuer: null,
        rescue: null,

        reviveT: 0,
        coverDone: false,

        cd: 0,
        t: 0,
        yaw: 0,

        index: i,
        role: ROLES[i % ROLES.length]
      });
    }

    this.list.forEach((a, i) => {
      const p = this.freeSpot(
        origin.x + (i - 1) * 3,
        origin.z - 3
      );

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
      a.t = 0;
      a.yaw = 0;

      a.index = i;
      a.role = ROLES[i % ROLES.length];

      a.group.rotation.x = 0;

      if (!a.group.parent) {
        this.scene.add(a.group);
      }
    });
  }

  // ==========================================================
  // ESTADO DA EQUIPE
  // ==========================================================

  alive() {
    return this.list.some(a => !a.dead);
  }

  // ==========================================================
  // ALIADOS CAÍDOS E RESGATE
  // ==========================================================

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

          if (a.rescuer) {
            a.rescuer.rescue = null;
          }

          a.rescuer = null;

          this.scene.remove(a.group);
        }
      }
    }

    for (const d of this.list) {
      if (!d.down || d.dead) continue;

      if (
        d.rescuer &&
        !d.rescuer.down &&
        !d.rescuer.dead &&
        d.rescuer.rescue === d
      ) {
        continue;
      }

      let best = null;
      let bestD = RESCUE_RANGE;

      for (const r of this.list) {
        if (r === d || r.down || r.dead) continue;

        if (r.rescue && r.rescue !== d) continue;

        const dd = Math.hypot(
          r.x - d.x,
          r.z - d.z
        );

        if (dd < bestD) {
          bestD = dd;
          best = r;
        }
      }

      d.rescuer = best;

      if (best) {
        best.rescue = d;
      }
    }
  }

  // ==========================================================
  // ATUALIZAÇÃO PRINCIPAL
  // ==========================================================

  update(dt, player, enemies) {
    this.updateDowned(dt);

    this.list.forEach(a => {
      if (a.dead || a.down) return;

      a.t += dt;

      const {
        foe,
        dist: foeDist
      } = this.nearestFoe(a, enemies, FOE_RANGE);

      let goal = this.goalFor(
        a,
        player,
        foe,
        foeDist
      );

      // Retorna para perto do jogador
      if (
        Math.hypot(
          a.x - player.x,
          a.z - player.z
        ) > LEASH
      ) {
        goal = this.followGoal(a, player);
      }

      // Objetivos do modo de jogo
      if (this.objectiveFor && !foe) {
        const o = this.objectiveFor(a);

        if (o) {
          goal = o;
        }
      }

      // Sistema de resgate
      const downed =
        a.rescue && a.rescue.down && !a.rescue.dead
          ? a.rescue
          : null;

      if (downed) {
        const dd = Math.hypot(
          downed.x - a.x,
          downed.z - a.z
        );

        if (dd > 2.2) {
          goal = {
            x: downed.x,
            z: downed.z,
            hold: false
          };

          a.reviveT = 0;
        } else {
          goal = {
            x: a.x,
            z: a.z,
            hold: true
          };

          if (!downed.coverDone) {
            const threat = this.nearestFoe(
              downed,
              enemies,
              60
            ).foe;

            const tx = threat ? threat.x : player.x;
            const tz = threat ? threat.z : player.z;

            this.placeCover(
              downed.x,
              downed.z,
              tx - downed.x,
              tz - downed.z
            );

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

      // Movimento e separação
      if (!goal.hold) {
        const dx = goal.x - a.x;
        const dz = goal.z - a.z;

        const d = Math.hypot(dx, dz);

        const sep = this.separation(a);

        if (d > 0.8) {
          const step = Math.min(d, 6 * dt);

          this.move(
            a,
            (dx / d) * step + sep.x * dt * 2,
            (dz / d) * step + sep.z * dt * 2
          );
        } else {
          this.move(
            a,
            sep.x * dt * 2,
            sep.z * dt * 2
          );
        }
      }

      // Orientação do aliado
      const lookX = downed
        ? downed.x
        : foe
          ? foe.x
          : player.x;

      const lookZ = downed
        ? downed.z
        : foe
          ? foe.z
          : player.z;

      const targetYaw = Math.atan2(
        lookX - a.x,
        lookZ - a.z
      );

      a.yaw = lerpAngle(
        a.yaw,
        targetYaw,
        Math.min(1, dt * 8)
      );

      a.group.position.set(a.x, 0, a.z);
      a.group.rotation.y = a.yaw;

      // Não dispara enquanto está reanimando
      if (downed) return;

      // Intervalo entre ações
      a.cd -= dt;

      if (a.cd > 0) return;

      // Seleção de alvo
      const target = this.bestTarget(a, enemies);

      if (target && typeof enemies?.applyHit === 'function') {
        this.tracer(
          a.x, 1.4, a.z,
          target.x, 1.3, target.z
        );

        enemies.applyHit(
          {
            userData: {
              enemy: target,
              head: false
            }
          },
          14 * this.dmgMul
        );

        a.cd = 0.9 + Math.random() * 0.4;
      } else {
        a.cd = 0.4;
      }
    });

    // ========================================================
    // REMOÇÃO DAS COBERTURAS
    // ========================================================

    for (let i = this.covers.length - 1; i >= 0; i--) {
      const c = this.covers[i];

      c.life -= dt;

      c.material.opacity =
        0.72 * Math.min(1, Math.max(0, c.life));

      if (c.life <= 0) {
        this.scene.remove(c.mesh);

        c.material.dispose();

        const idx = this.colliders.indexOf(c.collider);

        if (idx >= 0) {
          this.colliders.splice(idx, 1);
        }

        this.covers.splice(i, 1);
      }
    }

    // ========================================================
    // REMOÇÃO DOS EFEITOS VISUAIS
    // ========================================================

    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i];

      shot.life -= dt;

      if (shot.life <= 0) {
        this.scene.remove(shot.mesh);

        shot.mesh.geometry.dispose();

        this.shots.splice(i, 1);
      }
    }
  }
}
