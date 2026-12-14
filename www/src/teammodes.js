// Modos por equipes contra bots (extensão v2.0):
// - DOMINAÇÃO: segure mais pontos (A/B/C) do que o time rival para pontuar;
//   primeiro a 100 pontos (ou líder aos 5:00) vence.
// - MATA-MATA POR EQUIPES: você + 3 aliados contra 5 inimigos; primeiro
//   time a 20 abates vence. Você renasce em 3s após morrer.
//
// A lógica pura (dono do ponto, vencedor) fica exportada para teste; os
// aliados usam a mesma IA do CS/Squad (Allies), com objetivo nos pontos
// quando não há inimigo por perto.
import { Allies } from './allies.js';

export const DOMINATION_TARGET = 100;
export const DOMINATION_TIME_S = 300;
export const TEAMDM_TARGET = 20;
export const CAPTURE_RADIUS = 7;

export const DEFAULT_POINTS = [
  { id: 'A', x: -60, z: -60 },
  { id: 'B', x: 0, z: 0 },
  { id: 'C', x: 60, z: 60 }
];

const ENEMY_SPAWNS = [
  [-60, -120], [60, -120], [-120, -60], [120, -60], [0, -150]
];

export function pointOwner(usCount, themCount) {
  if (usCount > themCount) return 'us';
  if (themCount > usCount) return 'them';
  return null;
}

export function teamWinner(us, them, target) {
  if (us >= target) return 'won';
  if (them >= target) return 'lost';
  return null;
}

export function timeoutWinner(us, them) {
  return us > them ? 'won' : 'lost';
}

const OWNER_COLORS = { us: 0x37b6ff, them: 0xff5252, none: 0x9fb0c0 };

export function createTeamModes(THREE, scene, world, state, camera) {
  const allies = new Allies(THREE, scene, world.colliders);
  let active = false;
  let mode = null;
  let over = false;
  let t = 0;
  let tickAcc = 0;
  let respawnT = 0;
  let enemiesRef = null;
  let points = [];
  let visualGroup = null;
  const score = { us: 0, them: 0 };
  let prevEnemyAlive = 0;
  let prevAllyStanding = 0;

  const allyStanding = (a) => !a.dead && !a.down && a.hp > 0;

  function letterSprite(letter, color) {
    const cnv = document.createElement('canvas');
    cnv.width = cnv.height = 128;
    const g = cnv.getContext('2d');
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = '#ffffff';
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = '900 72px system-ui,Arial,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(letter, 64, 68);
    const tex = new THREE.CanvasTexture(cnv);
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  }

  function buildVisuals() {
    visualGroup = new THREE.Group();
    scene.add(visualGroup);
    for (const p of points) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: OWNER_COLORS.none, transparent: true, opacity: 0.3, depthWrite: false
      });
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(CAPTURE_RADIUS, CAPTURE_RADIUS, 0.15, 28),
        ringMat
      );
      ring.position.set(p.x, 0.08, p.z);
      const beaconMat = new THREE.MeshBasicMaterial({
        color: OWNER_COLORS.none, transparent: true, opacity: 0.35, depthWrite: false
      });
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, 9, 10, 1, true),
        beaconMat
      );
      beacon.position.set(p.x, 4.5, p.z);
      const spr = letterSprite(p.id, '#39424d');
      spr.scale.set(4, 4, 1);
      spr.position.set(p.x, 9.5, p.z);
      visualGroup.add(ring, beacon, spr);
      p.ringMat = ringMat;
      p.beaconMat = beaconMat;
      p.owner = null;
    }
  }

  function nearestPointGoal(a) {
    let best = null;
    let bestD = Infinity;
    for (const p of points) {
      const d = Math.hypot(p.x - a.x, p.z - a.z);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (!best) return null;
    return { x: best.x, z: best.z, hold: true };
  }

  const enter = (chosenMode, enemies, teamCfg = null, arenaPoints = null) => {
    enemiesRef = enemies;
    mode = chosenMode;
    if (visualGroup?.parent) scene.remove(visualGroup);
    points = (arenaPoints && arenaPoints.length ? arenaPoints : DEFAULT_POINTS)
      .map((p) => ({ ...p, owner: null }));
    buildVisuals();

    for (const e of enemies.list) {
      if (e.group?.parent) scene.remove(e.group);
    }
    enemies.list.length = 0;
    enemies.hitboxes.length = 0;
    enemies.noRevive = false;
    enemies.downMode = false;
    for (const [x, z] of ENEMY_SPAWNS) enemies.spawn(x, z);

    const allyHp = teamCfg?.allyHp || 100;
    const allyDmg = teamCfg?.allyDmg || 1;
    allies.reset({ x: 0, z: 14 }, allyHp, allyDmg, 3);
    enemies.allies.length = 0;
    enemies.allies.push(...allies.list);
    allies.objectiveFor = mode === 'domination' ? nearestPointGoal : null;

    score.us = 0;
    score.them = 0;
    t = 0;
    tickAcc = 0;
    respawnT = 0;
    over = false;
    active = true;
    prevEnemyAlive = enemies.list.filter((e) => e.alive).length;
    prevAllyStanding = allies.list.filter(allyStanding).length;
  };

  const exit = () => {
    active = false;
    allies.objectiveFor = null;
    for (const a of allies.list) {
      if (a.group?.parent) scene.remove(a.group);
    }
    allies.list.length = 0;
    if (enemiesRef) enemiesRef.allies.length = 0;
    if (visualGroup?.parent) scene.remove(visualGroup);
    visualGroup = null;
  };

  const finish = (result) => {
    over = true;
    return result;
  };

  // Devolve 'won' | 'lost' | 'respawn' | null
  const update = (dt, pos, enemies, player) => {
    if (!active || over) return null;
    t += dt;
    allies.update(dt, enemies, pos);

    // Jogador morreu: renasce no ponto do time após 3s
    player.frozen = state.hp <= 0;
    if (state.hp <= 0) {
      respawnT += dt;
      if (respawnT >= 3) {
        respawnT = 0;
        state.hp = 100;
        player.feetY = 0;
        player.velocity.set(0, 0, 0);
        camera.position.set(0, player.height, 14);
        player.frozen = false;
        return 'respawn';
      }
    } else {
      respawnT = 0;
    }

    if (mode === 'domination') {
      tickAcc += dt;
      if (tickAcc >= 1) {
        tickAcc -= 1;
        for (const p of points) {
          let us = 0;
          let them = 0;
          if (state.hp > 0 && Math.hypot(pos.x - p.x, pos.z - p.z) <= CAPTURE_RADIUS) us++;
          for (const a of allies.list) {
            if (allyStanding(a) && Math.hypot(a.x - p.x, a.z - p.z) <= CAPTURE_RADIUS) us++;
          }
          for (const e of enemies.list) {
            if (e.alive && Math.hypot(e.x - p.x, e.z - p.z) <= CAPTURE_RADIUS) them++;
          }
          p.owner = pointOwner(us, them);
          const color = OWNER_COLORS[p.owner || 'none'];
          p.ringMat?.color.setHex(color);
          p.beaconMat?.color.setHex(color);
          if (p.owner === 'us') score.us += 1;
          else if (p.owner === 'them') score.them += 1;
        }
      }
      const byScore = teamWinner(score.us, score.them, DOMINATION_TARGET);
      if (byScore) return finish(byScore);
      if (t >= DOMINATION_TIME_S) return finish(timeoutWinner(score.us, score.them));
      return null;
    }

    // Mata-mata por equipes: conta quedas de cada lado
    const enemyAlive = enemies.list.filter((e) => e.alive).length;
    if (enemyAlive < prevEnemyAlive) score.us += prevEnemyAlive - enemyAlive;
    prevEnemyAlive = enemyAlive;
    const standing = allies.list.filter(allyStanding).length;
    if (standing < prevAllyStanding) score.them += prevAllyStanding - standing;
    prevAllyStanding = standing;
    const byScore = teamWinner(score.us, score.them, TEAMDM_TARGET);
    if (byScore) return finish(byScore);
    return null;
  };

  const getScore = () => ({ us: score.us, them: score.them, mode });

  return { enter, exit, update, getScore, allies };
}
