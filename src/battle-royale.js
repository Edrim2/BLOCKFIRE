// Battle Royale solo: 19 bots espalhados pela cidade, loot pelo chão e
// zona que fecha. Vence quem ficar de pé por último. A lógica de fases é
// pura (testável); os objetos visuais são caixas de loot e o cilindro da zona.

export const BR_PHASES = [
  { at: 0, radius: 190, dps: 2 },
  { at: 25, radius: 130, dps: 5 },
  { at: 55, radius: 85, dps: 10 },
  { at: 90, radius: 50, dps: 15 },
  { at: 125, radius: 28, dps: 25 },
  { at: 165, radius: 12, dps: 35 }
];

export function zonePhaseAt(t) {
  let ph = 0;
  for (let i = 0; i < BR_PHASES.length; i++) {
    if (t >= BR_PHASES[i].at) ph = i;
  }
  return ph;
}

// Vence quem está vivo por último: jogador vivo e nenhum inimigo de pé.
export function brWinner(playerAlive, enemiesAlive) {
  if (!playerAlive) return false;
  return enemiesAlive <= 0;
}

// Pontos de nascimento dos bots: cruzamentos das ruas da cidade.
export const BR_SPAWNS = [
  [-180, -180], [180, -180], [-180, 180], [180, 180],
  [-120, -60], [120, 60], [-60, 120], [60, -120],
  [-180, 0], [180, 0], [0, -180], [0, 180],
  [-60, -60], [60, 60], [-120, 120], [120, -120],
  [-60, 180], [60, -180], [-180, 60]
];

// Pontos onde caem as caixas de loot (ruas e praças).
export const BR_LOOT_POINTS = [
  [-60, 0], [60, 0], [0, -60], [0, 60], [-120, -120], [120, 120],
  [-120, 60], [120, -60], [0, 120], [0, -120], [-180, -60], [180, 60],
  [60, 180], [-60, -180]
];

const LOOT_COLORS = { heal: 0x7bd88f, ammo: 0xffc94d, weapon: 0x5db4ff };

export function createBattleRoyale(THREE, scene, state) {
  let active = false;
  let enemiesRef = null;
  let weaponRef = null;
  let t = 0;
  let phase = 0;
  let over = false;
  let center = { x: 0, z: 0 };
  let zoneMesh = null;
  const loots = [];

  const clearLoot = () => {
    for (const l of loots) {
      if (l.mesh.parent) scene.remove(l.mesh);
    }
    loots.length = 0;
  };

  const spawnLoot = () => {
    clearLoot();
    const types = ['heal', 'ammo', 'weapon'];
    BR_LOOT_POINTS.forEach(([x, z], i) => {
      const type = types[i % types.length];
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.8, 0.8),
        new THREE.MeshLambertMaterial({ color: LOOT_COLORS[type] })
      );
      mesh.position.set(x, 0.7, z);
      scene.add(mesh);
      loots.push({ mesh, type, taken: false, phase: Math.random() * 6 });
    });
  };

  const enter = (enemies, weapon) => {
    enemiesRef = enemies;
    weaponRef = weapon;
    for (const e of enemies.list) {
      if (e.group?.parent) scene.remove(e.group);
    }
    enemies.list.length = 0;
    enemies.hitboxes.length = 0;
    enemies.noRevive = true;
    enemies.downMode = false;
    for (const [x, z] of BR_SPAWNS) enemies.spawn(x, z);

    t = 0;
    phase = 0;
    over = false;
    center = { x: 0, z: 0 };
    active = true;

    if (!zoneMesh) {
      zoneMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1, 1, 40, 40, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x37e0ff, transparent: true, opacity: 0.18,
          side: THREE.DoubleSide, depthWrite: false
        })
      );
      zoneMesh.position.y = 20;
    }
    zoneMesh.scale.set(BR_PHASES[0].radius, 1, BR_PHASES[0].radius);
    zoneMesh.position.x = center.x;
    zoneMesh.position.z = center.z;
    scene.add(zoneMesh);
    spawnLoot();
  };

  const exit = () => {
    active = false;
    if (zoneMesh?.parent) scene.remove(zoneMesh);
    clearLoot();
  };

  // Devolve 'phase' quando a zona fecha, 'won' na vitória, senão null.
  const update = (dt, pos) => {
    if (!active || over) return null;
    t += dt;

    const ph = zonePhaseAt(t);
    let event = null;
    if (ph !== phase) {
      phase = ph;
      const prevR = BR_PHASES[phase - 1].radius;
      center = {
        x: center.x + (Math.random() - 0.5) * prevR * 0.8,
        z: center.z + (Math.random() - 0.5) * prevR * 0.8
      };
      event = 'phase';
    }

    const radius = BR_PHASES[phase].radius;
    if (zoneMesh) {
      zoneMesh.scale.set(radius, 1, radius);
      zoneMesh.position.x = center.x;
      zoneMesh.position.z = center.z;
    }

    // Dano da zona no jogador
    const dist = Math.hypot(pos.x - center.x, pos.z - center.z);
    if (state.hp > 0 && dist > radius) {
      state.hp = Math.max(0, state.hp - BR_PHASES[phase].dps * dt);
    }

    // Loot: gira, flutua e é pego ao encostar
    for (const l of loots) {
      if (l.taken) continue;
      l.mesh.rotation.y += dt * 1.8;
      l.mesh.position.y = 0.7 + Math.sin(t * 3 + l.phase) * 0.18;
      if (state.hp > 0 && Math.hypot(pos.x - l.mesh.position.x, pos.z - l.mesh.position.z) < 1.9) {
        l.taken = true;
        l.mesh.visible = false;
        if (l.type === 'heal') {
          state.hp = Math.min(100, state.hp + 45);
        } else if (l.type === 'ammo' && weaponRef) {
          weaponRef.ammo = weaponRef.preset.mag;
          if (Array.isArray(weaponRef.reserveAmmo)) {
            weaponRef.reserveAmmo[weaponRef.index] = (weaponRef.preset.reserve || 0) * weaponRef.preset.mag;
          }
        } else if (l.type === 'weapon' && weaponRef) {
          const choices = [1, 2, 4, 5].filter((i) => i !== weaponRef.index);
          weaponRef.select(choices[Math.floor(Math.random() * choices.length)]);
        }
      }
    }

    const enemiesAlive = enemiesRef ? enemiesRef.list.filter((e) => e.alive).length : 0;
    if (brWinner(state.hp > 0, enemiesAlive)) {
      over = true;
      return 'won';
    }
    return event;
  };

  const getZoneInfo = () => ({
    phase,
    radius: BR_PHASES[phase].radius,
    dps: BR_PHASES[phase].dps,
    cx: center.x,
    cz: center.z,
    nextIn: phase < BR_PHASES.length - 1 ? Math.max(0, BR_PHASES[phase + 1].at - t) : 0,
    alive: enemiesRef ? enemiesRef.list.filter((e) => e.alive).length : 0
  });

  return { enter, exit, update, getZoneInfo };
}
