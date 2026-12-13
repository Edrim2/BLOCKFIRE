// Tema de Natal — efeitos reutilizáveis:
//  - createSnowfall: neve 3D caindo sobre a cidade (segue a câmera).
//  - startDomSnow: neve 2D sobre os menus/login (canvas fixo, sem ponteiro).
// As decorações do mapa (pinheiros enfeitados, presentes, bonecos de neve,
// trenó, guirlandas) ficam em world.js, junto do resto da cidade.

export const SNOW_COLORS = [0xd63b3b, 0xffc94d, 0x3fa7e0, 0x7bd88f, 0xffffff];

// Mantém `value` dentro da caixa [center-size/2, center+size/2] com wrap.
export function wrapIntoBox(value, center, size) {
  if (!Number.isFinite(value) || !Number.isFinite(center) || !(size > 0)) return value;
  let v = value;
  const min = center - size / 2;
  while (v < min) v += size;
  while (v >= min + size) v -= size;
  return v;
}

function snowTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,.95)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function createSnowfall(THREE, scene, opts = {}) {
  const count = opts.count ?? 1400;
  const area = opts.area ?? 150;
  const height = opts.height ?? 45;

  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() * 2 - 1) * (area / 2);
    positions[i * 3 + 1] = Math.random() * height;
    positions[i * 3 + 2] = (Math.random() * 2 - 1) * (area / 2);
    speeds[i] = 1.6 + Math.random() * 2.4;
    seeds[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.38,
    map: snowTexture(THREE),
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    sizeAttenuation: true,
    color: 0xffffff
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  let elapsed = 0;
  function update(dt, camera) {
    if (!camera || !(dt > 0)) return;
    elapsed += dt;
    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      positions[j + 1] -= speeds[i] * dt;
      positions[j] += Math.sin(elapsed * 1.3 + seeds[i]) * dt * 0.7;
      // Recicla os flocos ao redor da câmera (caixa que acompanha o jogador)
      positions[j] = wrapIntoBox(positions[j], cx, area);
      positions[j + 2] = wrapIntoBox(positions[j + 2], cz, area);
      if (positions[j + 1] < cy - 4) positions[j + 1] += height;
      else if (positions[j + 1] > cy + height) positions[j + 1] -= height;
    }
    geo.attributes.position.needsUpdate = true;
  }

  return { update, points, count };
}

// Neve 2D para menus/login: canvas fixo por cima de tudo, sem capturar toque.
// Retorna a função para parar (usada quando a partida começa).
export function startDomSnow(flakes = 110) {
  if (typeof document === 'undefined') return () => {};
  const canvas = document.createElement('canvas');
  canvas.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90;';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let w = 0; let h = 0;
  const resize = () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  const drops = Array.from({ length: flakes }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    r: 1 + Math.random() * 2.2,
    s: 0.5 + Math.random() * 1.3,
    drift: Math.random() * Math.PI * 2
  }));

  let raf = 0;
  let stopped = false;
  const tick = () => {
    if (stopped) return;
    raf = requestAnimationFrame(tick);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (const f of drops) {
      f.y += f.s;
      f.drift += 0.01;
      f.x += Math.sin(f.drift) * 0.4;
      if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
      if (f.x > w + 4) f.x = -4;
      if (f.x < -4) f.x = w + 4;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  tick();

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    canvas.remove();
  };
}
