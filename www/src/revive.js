// Sistema de reviver estilo Free Fire, compartilhado por inimigos, aliados e jogador.
//
// Fluxo: vida zerou -> CAÍDO (30 s) -> um companheiro chega perto, levanta uma parede
// de gelo entre o caído e a ameaça e revive em alguns segundos -> o caído levanta no
// mesmo lugar com 40% da vida. Se ninguém chegar a tempo, morre de vez.
//
// Este arquivo não conhece enemies.js nem squad.js: quem usa só precisa ter objetos
// com { x, z } e os campos downed / downT / reviver / reviveProgress / rescue.

export const REVIVE = {
  downTime: 30,        // segundos caído até morrer de vez
  channelTime: 3,      // segundos para completar o reviver
  hpFraction: 0.4,     // vida ao levantar (40%)
  range: 1.8,          // distância para começar a reviver
  searchRange: 45,     // até onde um companheiro procura caídos
  downHp: 60,          // vida do caído: tiros nele podem finalizá-lo
  wallLife: 6,         // duração da parede de gelo de cobertura
  wallDistance: 2.4,   // distância da parede até o caído
  wallWidth: 4.6,
  wallHeight: 2.6,
  wallThick: 0.4
};

// Contador flutuante sobre o corpo: segundos restantes e barra de reviver
export function createTimerLabel(THREE, scene, tint = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.9, 0.7, 1);
  sprite.renderOrder = 998;
  scene.add(sprite);

  let lastKey = '';

  return {
    sprite,
    setPosition(x, y, z) {
      sprite.position.set(x, y, z);
    },
    draw(secondsLeft, progress) {
      const key = `${Math.max(0, Math.ceil(secondsLeft))}|${Math.round(progress * 10)}`;
      if (key === lastKey || !ctx) return;
      lastKey = key;

      ctx.clearRect(0, 0, 128, 48);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, 128, 48);

      ctx.fillStyle = tint;
      ctx.font = 'bold 26px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${Math.max(0, Math.ceil(secondsLeft))}s`, 64, 18);

      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(10, 34, 108, 8);
      if (progress > 0) {
        ctx.fillStyle = '#7fe3ff';
        ctx.fillRect(10, 34, 108 * Math.min(1, progress), 8);
      }
      texture.needsUpdate = true;
    },
    dispose() {
      scene.remove(sprite);
      texture.dispose();
      material.dispose();
    }
  };
}

// Cancela o resgate de quem está socorrendo e libera o caído para outro companheiro
export function cancelRescue(who) {
  const r = who && who.rescue;
  if (!r) return;
  const t = r.target;
  if (t && t.reviver === who) {
    t.reviver = null;
    t.reviveProgress = 0;
  }
  who.rescue = null;
}

// Escolhe o caído mais próximo que ainda dá tempo de alcançar e ninguém está socorrendo
export function chooseRescue(who, candidates, speed) {
  let best = null;
  let bestD = REVIVE.searchRange;

  for (const c of candidates) {
    if (c === who || !c.downed || c.dead) continue;
    if (c.reviver && c.reviver !== who) continue;

    const d = Math.hypot(c.x - who.x, c.z - who.z);
    if (d >= bestD) continue;
    if (c.downT < d / speed + REVIVE.channelTime + 1) continue; // não dá tempo

    best = c;
    bestD = d;
  }
  return best;
}

function nearestThreat(target, threats) {
  let best = null;
  let bestD = 70;
  for (const p of threats) {
    const d = Math.hypot(p.x - target.x, p.z - target.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Parede de gelo entre o caído (e quem socorre) e a ameaça.
// ctx = { THREE, scene, colliders, walls, box } — walls é a lista de paredes que o dono expira.
// Retorna a parede, ou null se não couber sem prender alguém dentro dela.
export function placeCoverWall(ctx, target, who, dirX, dirZ, avoid = []) {
  const len = Math.hypot(dirX, dirZ);
  if (len < 0.001) return null;

  const dx = dirX / len;
  const dz = dirZ / len;

  // Se quem socorre está do lado da ameaça, a parede vai além dele
  const reach = (who.x - target.x) * dx + (who.z - target.z) * dz;
  const base = Math.max(REVIVE.wallDistance, reach + 1.4);

  const alongX = Math.abs(dx) > Math.abs(dz);
  const sx = alongX ? REVIVE.wallThick : REVIVE.wallWidth;
  const sz = alongX ? REVIVE.wallWidth : REVIVE.wallThick;

  for (const extra of [0, 1.5, 3]) {
    const cx = target.x + dx * (base + extra);
    const cz = target.z + dz * (base + extra);
    const collider = {
      minX: cx - sx / 2,
      maxX: cx + sx / 2,
      minY: 0,
      maxY: REVIVE.wallHeight,
      bottom: 0,
      top: REVIVE.wallHeight,
      minZ: cz - sz / 2,
      maxZ: cz + sz / 2
    };

    const blocked = avoid.some(p =>
      p.x > collider.minX - 0.7 && p.x < collider.maxX + 0.7 &&
      p.z > collider.minZ - 0.7 && p.z < collider.maxZ + 0.7
    );
    if (blocked) continue;

    const material = new ctx.THREE.MeshLambertMaterial({
      color: 0xaee8ff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    const mesh = new ctx.THREE.Mesh(ctx.box, material);
    mesh.position.set(cx, REVIVE.wallHeight / 2, cz);
    mesh.scale.set(sx, REVIVE.wallHeight, sz);
    ctx.scene.add(mesh);
    ctx.colliders.push(collider);

    const wall = { mesh, material, collider, life: REVIVE.wallLife, hp: 220, maxHp: 220 };
    collider.iceWall = wall;
    ctx.walls.push(wall);
    return wall;
  }
  return null;
}

// Um passo do resgate de quem socorre (who.rescue já definido pelo chamador).
// opt = { speed, move(dx, dz), threats: [{x,z}], avoid: () => [{x,z}] }
// Retorna { state: 'go' | 'channel' | 'done' | null, target, dx, dz, dirX, dirZ }
export function stepRescue(ctx, who, dt, opt) {
  const r = who.rescue;
  if (!r) return { state: null };

  const t = r.target;
  if (!t.downed || t.dead) {
    cancelRescue(who);
    return { state: null };
  }

  // Direção da ameaça: fixa depois que a parede é levantada
  if (!r.walled) {
    const th = nearestThreat(t, opt.threats);
    r.dirX = th ? th.x - t.x : 0;
    r.dirZ = th ? th.z - t.z : 0;
  }
  const hasDir = Math.hypot(r.dirX, r.dirZ) > 0.001;
  const dist = Math.hypot(t.x - who.x, t.z - who.z);

  if (r.phase === 'go') {
    r.goT += dt;
    if (r.goT > 15) {
      who.rescueCd = 6; // travou no caminho: tenta outra coisa por um tempo
      cancelRescue(who);
      return { state: null };
    }

    const near = dist <= REVIVE.range || (r.goT > 4 && dist <= 3);
    if (!near) {
      // Posição de reviver: atrás do caído, longe da ameaça
      const len = Math.hypot(r.dirX, r.dirZ) || 1;
      const spotX = hasDir ? t.x - (r.dirX / len) * 1.1 : t.x + 1.0;
      const spotZ = hasDir ? t.z - (r.dirZ / len) * 1.1 : t.z;
      const dx = spotX - who.x;
      const dz = spotZ - who.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.3) opt.move((dx / d) * opt.speed * dt, (dz / d) * opt.speed * dt);
      return { state: 'go', target: t, dx, dz, dirX: r.dirX, dirZ: r.dirZ };
    }

    // Chegou: levanta a parede de gelo (uma vez) e começa a reviver
    if (hasDir && !r.walled) {
      placeCoverWall(ctx, t, who, r.dirX, r.dirZ, opt.avoid ? opt.avoid() : []);
      r.walled = true;
    }
    r.phase = 'channel';
    r.t = 0;
  }

  // Revivendo: precisa ficar perto
  if (dist > REVIVE.range * 1.8) {
    r.phase = 'go';
    r.t = 0;
    t.reviveProgress = 0;
    return { state: 'go', target: t, dx: t.x - who.x, dz: t.z - who.z, dirX: r.dirX, dirZ: r.dirZ };
  }

  r.t += dt;
  t.reviveProgress = Math.min(1, r.t / REVIVE.channelTime);

  if (r.t >= REVIVE.channelTime) {
    t.reviver = null;
    t.reviveProgress = 0;
    who.rescue = null;
    return { state: 'done', target: t };
  }
  return { state: 'channel', target: t, dirX: r.dirX, dirZ: r.dirZ };
}
