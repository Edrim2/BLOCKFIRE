// Modo GUERRA (extensão): batalha por equipes na cidade com veículos
// dirigíveis (metralhadora embarcada), caças soltando bombas e ataque aéreo
// chamado pelo jogador. Primeiro time a 30 abates (ou líder aos 8:00) vence.
import { Allies } from './allies.js';
import { boomSound } from './weapons.js';
import { teamWinner } from './teammodes.js';

export const GUERRA_TARGET = 30;
export const GUERRA_TIME_S = 480;
export const VEHICLE_HP = 300;

const ENEMY_SPAWNS = [
  [-60, -170], [60, -170], [-30, -150], [30, -150],
  [0, -170], [-120, -140], [120, -140], [0, -120]
];
const ALLY_SPAWN = { x: 0, z: 170 };
// Patrulhas independentes: cada soldado avança pra um ponto e troca ao chegar
const ALLY_PATROL = [
  { x: -60, z: 60 }, { x: 60, z: 60 }, { x: 0, z: 10 },
  { x: -90, z: -10 }, { x: 90, z: -10 }, { x: 0, z: -60 }
];
const ENEMY_PATROL = [
  { x: -60, z: -60 }, { x: 60, z: -60 }, { x: 0, z: -10 },
  { x: -90, z: 10 }, { x: 90, z: 10 }, { x: 0, z: 60 }
];
const VEHICLE_SPOTS = [
  { team: 'us', x: 10, z: 166, yaw: 0 },
  { team: 'us', x: -10, z: 166, yaw: 0 },
  { team: 'them', x: 10, z: -166, yaw: Math.PI },
  { team: 'them', x: -10, z: -166, yaw: Math.PI }
];

export function guerraTimeoutWinner(us, them) {
  return us > them ? 'won' : 'lost';
}

const clampMap = (v) => Math.max(-193, Math.min(193, v));

export function createGuerra(THREE, scene, world, state, camera) {
  const colliders = world.colliders;
  const allies = new Allies(THREE, scene, colliders);
  let active = false;
  let over = false;
  let enemiesRef = null;
  let weaponRef = null;
  let t = 0;
  const score = { us: 0, them: 0 };
  let prevEnemyAlive = 0;
  let prevAllyStanding = 0;
  let playerWasAlive = true;
  let respawnT = 0;
  let airCd = 0;
  let strike = null;
  const vehicles = [];
  const jets = [];
  const bombs = [];
  const effects = [];
  let driving = null;
  let nearVehicle = null;

  // --- Botões na tela (entrar no veículo / apoio aéreo) ---
  const mkBtn = (id, posCss) => {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('button');
      el.id = id;
      // Padrão no canto direito dos controles (editável no Editor de HUD);
      // nada de botão no meio da tela.
      el.style.cssText =
        'position:fixed;z-index:16;display:none;' + posCss +
        'border:2px solid #ffc94d;border-radius:10px;padding:10px 18px;' +
        'background:rgba(11,18,24,.88);color:#fff;font:900 13px system-ui,Arial,sans-serif;cursor:pointer;';
      document.body.appendChild(el);
    }
    return el;
  };
  const vehicleBtn = () => mkBtn('guerra-vehicle-btn', 'right:14px;bottom:352px;');
  const airBtn = () => mkBtn('guerra-air-btn', 'right:14px;bottom:296px;');
  vehicleBtn().addEventListener('click', () => toggleVehicle());
  airBtn().addEventListener('click', () => triggerStrike());
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && active) toggleVehicle();
  });

  function makeVehicle(def) {
    const group = new THREE.Group();
    const color = def.team === 'us' ? 0x2f6fd0 : 0xc1272d;
    const mat = new THREE.MeshLambertMaterial({ color });
    const dark = new THREE.MeshLambertMaterial({ color: 0x232830 });
    const add = (geo, material, x, y, z) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      group.add(m);
      return m;
    };
    const body = add(new THREE.BoxGeometry(2, 0.8, 4.4), mat, 0, 0.75, 0);
    const cabin = add(new THREE.BoxGeometry(1.7, 0.7, 1.8), dark, 0, 1.45, 0.35);
    add(new THREE.BoxGeometry(1.9, 0.5, 1), mat, 0, 0.95, -1.9);
    const wheels = [];
    for (const [wx, wz] of [[-0.95, -1.45], [0.95, -1.45], [-0.95, 1.45], [0.95, 1.45]]) {
      const wheel = add(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), dark, wx, 0.42, wz);
      wheel.rotation.z = Math.PI / 2;
      wheels.push(wheel);
    }
    const gunGroup = new THREE.Group();
    gunGroup.position.set(0, 1.95, 0.2);
    const gunBase = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.3), dark);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), dark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -0.55;
    gunGroup.add(gunBase, barrel);
    group.add(gunGroup);

    group.position.set(def.x, 0, def.z);
    group.rotation.y = def.yaw;
    scene.add(group);

    const veh = {
      group, team: def.team, x: def.x, z: def.z, yaw: def.yaw,
      spawnX: def.x, spawnZ: def.z, spawnYaw: def.yaw,
      speed: 0, hp: VEHICLE_HP, alive: true, respawnT: 0,
      turretYaw: 0, gunCooldown: 0, runCooldown: 0,
      wheels, gunGroup, hitMeshes: [body, cabin]
    };
    for (const m of veh.hitMeshes) m.userData.vehicle = veh;
    vehicles.push(veh);
    return veh;
  }

  function removeVehicleTargets(veh) {
    if (!weaponRef) return;
    for (const m of veh.hitMeshes) {
      const i = weaponRef.targets?.indexOf(m);
      if (i >= 0) weaponRef.targets.splice(i, 1);
    }
  }

  function explosionFx(x, z, radius = 6) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: 0.85, depthWrite: false })
    );
    mesh.position.set(x, 1.5, z);
    scene.add(mesh);
    effects.push({ mesh, life: 0.45, max: 0.45, radius });
    boomSound();
  }

  function damageVehicle(veh, amount) {
    if (!veh.alive) return;
    veh.hp -= amount;
    if (veh.hp > 0) return;
    veh.alive = false;
    veh.respawnT = 20;
    veh.speed = 0;
    explosionFx(veh.x, veh.z, 9);
    if (enemiesRef) enemiesRef.damageArea(veh.x, veh.z, 10, 120);
    if (driving === veh) {
      driving = null;
      if (state.hp > 0) state.hp = Math.max(1, state.hp - 30);
    }
    veh.group.visible = false;
  }

  function toggleVehicle() {
    if (!active) return;
    if (driving) {
      driving = null;
      return;
    }
    if (nearVehicle?.alive) driving = nearVehicle;
  }

  function triggerStrike() {
    if (!active || over || airCd > 0 || strike) return;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const tx = clampMap(camera.position.x + dir.x * 45);
    const tz = clampMap(camera.position.z + dir.z * 45);
    strike = { x: tx, z: tz, t: 0, left: 3, timer: 0 };
    airCd = 30;
  }

  function dropBomb(x, z, team) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.9, 0.5),
      new THREE.MeshBasicMaterial({ color: 0x232830 })
    );
    mesh.position.set(x, 55, z);
    scene.add(mesh);
    bombs.push({ mesh, x, z, y: 55, vy: -4, team });
  }

  function explodeBomb(bomb) {
    explosionFx(bomb.x, bomb.z, 8);
    if (bomb.team === 'us') {
      enemiesRef?.damageArea(bomb.x, bomb.z, 13, 150);
      for (const v of vehicles) {
        if (v.alive && v.team === 'them' && Math.hypot(v.x - bomb.x, v.z - bomb.z) < 14) {
          damageVehicle(v, 200);
        }
      }
    } else {
      if (camera && Math.hypot(camera.position.x - bomb.x, camera.position.z - bomb.z) < 12) {
        state.hp = Math.max(0, state.hp - 30);
      }
      for (const v of vehicles) {
        if (v.alive && v.team === 'us' && Math.hypot(v.x - bomb.x, v.z - bomb.z) < 14) {
          damageVehicle(v, 200);
        }
      }
    }
  }

  // Caça autônomo: nasce num ponto qualquer da borda, voa para um rumo
  // próprio com curvas, mergulha para bombardear um alvo e vai embora —
  // nada de ir-e-vir fixo na mesma linha.
  function makeJet(team) {
    const group = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: team === 'us' ? 0x9fb4c8 : 0xb09a8a });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 7, 8), mat);
    body.rotation.x = Math.PI / 2;
    group.add(body);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7, 0.12, 1.6), mat);
    wing.position.z = 0.8;
    group.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.8), mat);
    tail.position.set(0, 0.5, 3.2);
    group.add(tail);
    const ang = Math.random() * Math.PI * 2;
    const x = Math.cos(ang) * 230;
    const z = Math.sin(ang) * 230;
    const baseY = 48 + Math.random() * 22;
    group.position.set(x, baseY, z);
    const yaw = Math.atan2(x, z);
    group.rotation.y = yaw;
    scene.add(group);
    return {
      group, team, x, z, yaw,
      speed: 48 + Math.random() * 16,
      baseY,
      seed: Math.random() * 10,
      bombTimer: 5 + Math.random() * 8,
      phase: 'cruise',
      tx: (Math.random() - 0.5) * 260,
      tz: (Math.random() - 0.5) * 260,
      atk: null
    };
  }

  const enter = (enemies, weapon, teamCfg = null) => {
    enemiesRef = enemies;
    weaponRef = weapon;
    for (const e of enemies.list) {
      if (e.group?.parent) scene.remove(e.group);
    }
    enemies.list.length = 0;
    enemies.hitboxes.length = 0;
    enemies.noRevive = true;
    enemies.downMode = false;
    for (const [x, z] of ENEMY_SPAWNS) enemies.spawn(x, z);

    allies.reset(ALLY_SPAWN, teamCfg?.allyHp || 100, teamCfg?.allyDmg || 1, 4);
    enemies.allies.length = 0;
    enemies.allies.push(...allies.list);
    // Independentes: aliados patrulham o campo (não só seguem o jogador) e
    // inimigos avançam por conta própria, caçando quem aparecer na frente.
    const patrolGoal = (unit, pts) => {
      if (!unit._wp || Math.hypot(unit._wp.x - unit.x, unit._wp.z - unit.z) < 5) {
        unit._wp = pts[Math.floor(Math.random() * pts.length)];
      }
      return { x: unit._wp.x, z: unit._wp.z };
    };
    allies.objectiveFor = (a) => patrolGoal(a, ALLY_PATROL);
    enemies.objectiveFor = (e) => patrolGoal(e, ENEMY_PATROL);
    enemies.arena = { cx: 0, cz: 0, half: 195 };

    for (const v of vehicles) {
      removeVehicleTargets(v);
      if (v.group.parent) scene.remove(v.group);
    }
    vehicles.length = 0;
    for (const def of VEHICLE_SPOTS) {
      const veh = makeVehicle(def);
      for (const m of veh.hitMeshes) weapon.targets.push(m);
    }
    for (const j of jets) if (j.group.parent) scene.remove(j.group);
    jets.length = 0;
    jets.push(makeJet('us'), makeJet('them'));
    for (const b of bombs) if (b.mesh.parent) scene.remove(b.mesh);
    bombs.length = 0;
    for (const fx of effects) if (fx.mesh.parent) scene.remove(fx.mesh);
    effects.length = 0;
    strike = null;
    driving = null;
    nearVehicle = null;

    score.us = 0;
    score.them = 0;
    t = 0;
    over = false;
    airCd = 10;
    active = true;
    prevEnemyAlive = enemies.list.filter((e) => e.alive).length;
    prevAllyStanding = allies.list.filter((a) => !a.dead && !a.down && a.hp > 0).length;
    playerWasAlive = state.hp > 0;
  };

  const exit = () => {
    active = false;
    for (const v of vehicles) {
      removeVehicleTargets(v);
      if (v.group.parent) scene.remove(v.group);
    }
    vehicles.length = 0;
    for (const j of jets) if (j.group.parent) scene.remove(j.group);
    jets.length = 0;
    for (const b of bombs) if (b.mesh.parent) scene.remove(b.mesh);
    bombs.length = 0;
    for (const fx of effects) if (fx.mesh.parent) scene.remove(fx.mesh);
    effects.length = 0;
    for (const a of allies.list) {
      if (a.group?.parent) scene.remove(a.group);
    }
    allies.list.length = 0;
    allies.objectiveFor = null;
    if (enemiesRef) {
      enemiesRef.allies.length = 0;
      enemiesRef.objectiveFor = null;
      enemiesRef.arena = null;
    }
    driving = null;
    strike = null;
    vehicleBtn().style.display = 'none';
    airBtn().style.display = 'none';
  };

  const allyStanding = (a) => !a.dead && !a.down && a.hp > 0;

  // Devolve 'won' | 'lost' | 'respawn' | null
  const update = (dt, player, cam, controls) => {
    if (!active || over) return null;
    t += dt;
    airCd = Math.max(0, airCd - dt);
    const pos = cam.position;

    allies.update(dt, enemiesRef, pos);

    // --- Veículo do jogador (dirigir) ou alertar proximidade ---
    nearVehicle = null;
    let bestDist = 3.4;
    for (const v of vehicles) {
      if (!v.alive) continue;
      const d = Math.hypot(v.x - pos.x, v.z - pos.z);
      if (d < bestDist) { bestDist = d; nearVehicle = v; }
    }

    if (driving) {
      const veh = driving;
      if (!veh.alive) {
        driving = null;
      } else {
        const fwdIn = -player.inputZ;
        const steer = player.inputX;
        veh.speed += fwdIn * 22 * dt;
        veh.speed *= Math.exp(-dt * 1.1);
        veh.speed = Math.max(-12, Math.min(26, veh.speed));
        if (Math.abs(veh.speed) > 0.2) {
          const turn = steer * dt * 1.5 * Math.min(1, Math.abs(veh.speed) / 8);
          veh.yaw -= veh.speed >= 0 ? turn : -turn;
        }
        const fx = -Math.sin(veh.yaw);
        const fz = -Math.cos(veh.yaw);
        veh.x = clampMap(veh.x + fx * veh.speed * dt);
        veh.z = clampMap(veh.z + fz * veh.speed * dt);
        // Colisão com prédios/muros: empurra para fora do AABB
        for (const c of colliders) {
          if ((c.top ?? 99) < 0.6) continue;
          const dx = veh.x - Math.max(c.minX, Math.min(veh.x, c.maxX));
          const dz = veh.z - Math.max(c.minZ, Math.min(veh.z, c.maxZ));
          const d2 = dx * dx + dz * dz;
          if (d2 < 1.7) {
            const d = Math.sqrt(d2) || 0.01;
            veh.x += (dx / d) * (1.3 - d);
            veh.z += (dz / d) * (1.3 - d);
            veh.speed *= 0.35;
          }
        }
        veh.group.position.set(veh.x, 0, veh.z);
        veh.group.rotation.y = veh.yaw;
        for (const w of veh.wheels) w.rotation.x += veh.speed * dt * 2;
        veh.runCooldown -= dt;
        if (Math.abs(veh.speed) > 4 && veh.runCooldown <= 0 && enemiesRef) {
          for (const e of enemiesRef.list) {
            if (e.alive && Math.hypot(e.x - veh.x, e.z - veh.z) < 2.3) {
              e.hp -= 60;
              if (e.hp <= 0) enemiesRef.kill(e);
              veh.runCooldown = 0.5;
              break;
            }
          }
        }
        // Câmera em terceira pessoa atrás do veículo, mirando para frente dele
        player.velocity.set(0, 0, 0);
        player.feetY = 0;
        controls.yaw = veh.yaw;
        const bx = veh.x - fx * 7.5;
        const bz = veh.z - fz * 7.5;
        pos.set(bx, 3.4, bz);
      }
    }

    // --- Metralhadoras dos veículos parados (times) ---
    for (const veh of vehicles) {
      if (!veh.alive || veh === driving) continue;
      veh.gunCooldown -= dt;
      let target = null;
      let tx = 0;
      let tz = 0;
      let best = 42;
      const consider = (obj, x, z) => {
        const d = Math.hypot(x - veh.x, z - veh.z);
        if (d < best) { best = d; target = obj; tx = x; tz = z; }
      };
      if (veh.team === 'them') {
        consider('player', pos.x, pos.z);
        for (const a of allies.list) if (allyStanding(a)) consider(a, a.x, a.z);
      } else {
        for (const e of enemiesRef.list) if (e.alive) consider(e, e.x, e.z);
      }
      if (!target) continue;
      const worldYaw = Math.atan2(-(tx - veh.x), -(tz - veh.z));
      let rel = worldYaw - veh.yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      veh.turretYaw += rel * Math.min(1, dt * 6);
      veh.gunGroup.rotation.y = veh.turretYaw;
      if (Math.abs(rel) < 0.25 && veh.gunCooldown <= 0 && enemiesRef.lineOfSight(veh.x, veh.z, tx, tz)) {
        veh.gunCooldown = 0.85;
        const hitChance = best < 18 ? 0.55 : 0.35;
        if (Math.random() < hitChance) {
          if (target === 'player') {
            state.hp = Math.max(0, state.hp - 5);
          } else if (target && typeof target === 'object' && target.hp !== undefined && target.group) {
            // aliado do jogador (tem group) ou inimigo (idem): decide pelo time do veículo
            if (veh.team === 'us') {
              target.hp -= 7;
              if (target.hp <= 0) enemiesRef.kill(target, false);
            } else {
              target.hp -= 7;
            }
          }
        }
      }
    }

    // --- Caças autônomos: cruzeiro com curvas + mergulho de ataque ---
    for (const jet of jets) {
      jet.bombTimer -= dt;
      if (jet.phase === 'cruise' && jet.bombTimer <= 0) {
        let targetPos = null;
        if (jet.team === 'us') {
          const foes = enemiesRef.list.filter((e) => e.alive);
          if (foes.length) targetPos = foes[Math.floor(Math.random() * foes.length)];
        } else {
          const targets = allies.list.filter(allyStanding).map((a) => ({ x: a.x, z: a.z }));
          if (state.hp > 0) targets.push({ x: pos.x, z: pos.z });
          if (targets.length) targetPos = targets[Math.floor(Math.random() * targets.length)];
        }
        if (targetPos) {
          jet.phase = 'attack';
          jet.atk = { x: targetPos.x, z: targetPos.z };
        } else {
          jet.bombTimer = 5;
        }
      }

      const goal = jet.phase === 'attack' && jet.atk ? jet.atk : { x: jet.tx, z: jet.tz };
      const dx = goal.x - jet.x;
      const dz = goal.z - jet.z;
      const dist = Math.hypot(dx, dz);
      const desiredYaw = Math.atan2(-dx, -dz);
      let dyaw = desiredYaw - jet.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      jet.yaw += Math.max(-0.9 * dt, Math.min(0.9 * dt, dyaw));

      const fx = -Math.sin(jet.yaw);
      const fz = -Math.cos(jet.yaw);
      jet.x = clampMap(jet.x + fx * jet.speed * dt);
      jet.z = clampMap(jet.z + fz * jet.speed * dt);
      jet.group.position.set(jet.x, jet.baseY + Math.sin(t * 1.3 + jet.seed) * 1.5, jet.z);
      jet.group.rotation.y = jet.yaw;
      jet.group.rotation.z = Math.max(-0.5, Math.min(0.5, -dyaw * 0.7));

      if (jet.phase === 'attack') {
        if (dist < 18) {
          dropBomb(jet.atk.x, jet.atk.z, jet.team);
          jet.phase = 'cruise';
          jet.atk = null;
          jet.tx = clampMap(jet.x + fx * 180);
          jet.tz = clampMap(jet.z + fz * 180);
          jet.baseY = 48 + Math.random() * 22;
          jet.bombTimer = 13 + Math.random() * 9;
        }
      } else if (dist < 16) {
        jet.tx = (Math.random() - 0.5) * 300;
        jet.tz = (Math.random() - 0.5) * 300;
        jet.baseY = 45 + Math.random() * 25;
      }
    }
    for (let i = bombs.length - 1; i >= 0; i--) {
      const b = bombs[i];
      b.vy -= 30 * dt;
      b.y += b.vy * dt;
      b.mesh.position.y = Math.max(b.y, 0.4);
      b.mesh.rotation.x += dt * 3;
      if (b.y <= 0.5) {
        explodeBomb(b);
        scene.remove(b.mesh);
        bombs.splice(i, 1);
      }
    }

    // --- Ataque aéreo chamado (marcador -> 3 bombas) ---
    if (strike) {
      strike.t += dt;
      strike.timer -= dt;
      if (strike.t > 1.5 && strike.left > 0 && strike.timer <= 0) {
        dropBomb(strike.x + (Math.random() - 0.5) * 8, strike.z + (Math.random() - 0.5) * 8, 'us');
        strike.left -= 1;
        strike.timer = 0.45;
      }
      if (strike.left <= 0 && strike.t > 1.5) strike = null;
    }

    // --- Efeitos de explosão ---
    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i];
      fx.life -= dt;
      const k = 1 - Math.max(fx.life, 0) / fx.max;
      fx.mesh.scale.setScalar(1 + k * fx.radius);
      fx.mesh.material.opacity = 0.85 * (1 - k);
      if (fx.life <= 0) {
        scene.remove(fx.mesh);
        fx.mesh.geometry.dispose();
        fx.mesh.material.dispose();
        effects.splice(i, 1);
      }
    }

    // --- Respawn de veículos destruídos ---
    for (const veh of vehicles) {
      if (veh.alive) continue;
      veh.respawnT -= dt;
      if (veh.respawnT <= 0) {
        veh.alive = true;
        veh.hp = VEHICLE_HP;
        veh.x = veh.spawnX;
        veh.z = veh.spawnZ;
        veh.yaw = veh.spawnYaw;
        veh.speed = 0;
        veh.group.visible = true;
        veh.group.position.set(veh.x, 0, veh.z);
        veh.group.rotation.y = veh.yaw;
      }
    }

    // --- Respawn de soldados mortos (6s no ponto do time) ---
    if (enemiesRef) {
      for (const e of enemiesRef.list) {
        if (e.alive) continue;
        e._respawnT = (e._respawnT || 0) + dt;
        if (e._respawnT >= 6) {
          e._respawnT = 0;
          enemiesRef.revive(e);
        }
      }
    }
    for (const a of allies.list) {
      if (!a.dead) continue;
      a._respawnT = (a._respawnT || 0) + dt;
      if (a._respawnT >= 6) {
        a._respawnT = 0;
        a.dead = false;
        a.down = false;
        a.hp = allies.hpMax;
        a.x = ALLY_SPAWN.x;
        a.z = ALLY_SPAWN.z;
        a.group.position.set(a.x, 0, a.z);
        a.group.rotation.set(0, 0, 0);
      }
    }

    // --- Jogador mortos: renasce no sul após 3s ---
    if (state.hp <= 0) {
      if (driving) driving = null;
      respawnT += dt;
      if (respawnT >= 3) {
        respawnT = 0;
        state.hp = 100;
        player.feetY = 0;
        player.velocity.set(0, 0, 0);
        cam.position.set(ALLY_SPAWN.x, player.height, ALLY_SPAWN.z);
        controls.yaw = 0;
        controls.pitch = 0;
        return 'respawn';
      }
    } else {
      respawnT = 0;
    }

    // --- Placar por quedas ---
    const enemyAlive = enemiesRef ? enemiesRef.list.filter((e) => e.alive).length : 0;
    if (enemyAlive < prevEnemyAlive) score.us += prevEnemyAlive - enemyAlive;
    prevEnemyAlive = enemyAlive;
    const standing = allies.list.filter(allyStanding).length;
    if (standing < prevAllyStanding) score.them += prevAllyStanding - standing;
    prevAllyStanding = standing;
    if (!playerWasAlive && state.hp > 0) playerWasAlive = true;
    if (playerWasAlive && state.hp <= 0) {
      playerWasAlive = false;
      score.them += 1;
    }

    // --- Botões na tela ---
    const vBtn = vehicleBtn();
    if (driving) {
      vBtn.style.display = 'block';
      vBtn.textContent = '🚪 SAIR DO VEÍCULO (E)';
    } else if (nearVehicle) {
      vBtn.style.display = 'block';
      vBtn.textContent = '🚗 ENTRAR NO VEÍCULO (E)';
    } else {
      vBtn.style.display = 'none';
    }
    const aBtn = airBtn();
    if (airCd <= 0 && !strike) {
      aBtn.style.display = 'block';
      aBtn.textContent = '✈ APOIO AÉREO';
    } else if (airCd > 0) {
      aBtn.style.display = 'block';
      aBtn.textContent = `✈ ${Math.ceil(airCd)}s`;
    } else {
      aBtn.style.display = 'none';
    }

    const won = teamWinner(score.us, score.them, GUERRA_TARGET);
    if (won) { over = true; return won === 'won' ? 'won' : 'lost'; }
    if (t >= GUERRA_TIME_S) {
      over = true;
      return guerraTimeoutWinner(score.us, score.them);
    }
    return null;
  };

  const getScore = () => ({ us: score.us, them: score.them, mode: 'guerra' });
  const getVehicles = () => vehicles.filter((v) => v.alive).map((v) => ({ x: v.x, z: v.z, team: v.team }));

  return { enter, exit, update, getScore, getVehicles, damageVehicle, toggleVehicle };
}
