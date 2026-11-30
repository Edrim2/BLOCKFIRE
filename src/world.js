
export function createWorld(THREE, scene) {
  const colliders = [];
  const targets = [];
  const windows = [];

  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const CONE = new THREE.ConeGeometry(1, 1, 6);
  const materials = new Map();

  // Vidro transparente, compartilhado por todas as janelas
  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xbfe6f2,
    transparent: true,
    opacity: 0.35,
    depthWrite: false
  });

  const mat = (color) => {
    if (!materials.has(color)) {
      materials.set(color, new THREE.MeshLambertMaterial({ color }));
    }
    return materials.get(color);
  };

  // Bloco com posição e tamanho. Se collide for true, vira colisor AABB (X/Z).
  const block = (x, y, z, sx, sy, sz, color, collide = false) => {
    const mesh = new THREE.Mesh(BOX, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    scene.add(mesh);

    if (collide) {
      colliders.push({
        minX: x - sx / 2,
        maxX: x + sx / 2,
        minZ: z - sz / 2,
        maxZ: z + sz / 2
      });
    }
    return mesh;
  };

  // Cone decorativo (copa das árvores). Sem colisor.
  const cone = (x, y, z, radius, height, color) => {
    const mesh = new THREE.Mesh(CONE, mat(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(radius, height, radius);
    scene.add(mesh);
  };

  // ---------- Céu ----------
  // Esfera invertida com gradiente: azul no alto, claro no horizonte.
  // Raio 100 para ficar dentro do plano distante da câmera (180).
  const skyGeo = new THREE.SphereGeometry(100, 16, 10);
  const skyPos = skyGeo.attributes.position;
  const skyColors = [];
  const skyTop = new THREE.Color(0x4f8fd6);
  const skyHorizon = new THREE.Color(0xc4e4f2);
  for (let i = 0; i < skyPos.count; i++) {
    const t = Math.max(0, Math.min(1, skyPos.getY(i) / 100));
    const c = skyHorizon.clone().lerp(skyTop, Math.pow(t, 0.6));
    skyColors.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(skyColors, 3));
  const sky = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    })
  );
  sky.renderOrder = -1;
  scene.add(sky);

  // Nuvens: duas caixas brancas por nuvem, sem colisor
  const clouds = [
    [-40, 52, -60], [20, 56, -72], [62, 48, 28], [-66, 50, 22],
    [8, 52, 66], [-18, 58, -34], [46, 54, -44]
  ];
  for (const [x, y, z] of clouds) {
    block(x, y, z, 12, 3, 7, 0xffffff);
    block(x + 4, y + 1, z + 1, 7, 2.5, 5, 0xffffff);
  }

  // ---------- Chão e ruas ----------
  block(0, -0.1, 0, 200, 0.2, 200, 0x59636b);
  block(0, 0.02, 0, 14, 0.04, 140, 0x30343a); // rua norte-sul
  block(0, 0.03, 0, 140, 0.04, 14, 0x30343a); // rua leste-oeste

  // Faixa central tracejada e linhas de borda da rua norte-sul
  for (let z = -56; z <= 56; z += 8) {
    block(0, 0.05, z, 0.3, 0.02, 3, 0xf2f2f2);
  }
  for (const x of [-6.5, 6.5]) {
    block(x, 0.05, 0, 0.2, 0.02, 140, 0xd9c26a);
  }

  // ---------- Casa com interior ----------
  // door: 'z-', 'z+', 'x-' ou 'x+' indica a parede com a porta.
  // Cada parede externa tem uma janela de vidro que quebra com tiro.
  // As medidas de w, d e h são multiplicadas por SCALE.
  const SCALE = 1.5;

  const house = (opts) => {
    const { x, z, color, door, furniture = true } = opts;
    const w = opts.w * SCALE;
    const d = opts.d * SCALE;
    const h = opts.h * SCALE;

    const t = 0.3;
    const gap = 2.4;
    const hw = w / 2;
    const hd = d / 2;
    const winW = 1.6;
    const sillY = 1.4;
    const lintelY = 3.0;

    const winCut = (c) => ({ s: c - winW / 2, e: c + winW / 2, window: true });
    const doorCut = (c) => ({ s: c - gap / 2, e: c + gap / 2, window: false });

    // Cada parede tem uma janela em +30% do vão; se tiver porta, ela vai no centro
    const cutsFor = (center, span, hasDoor) => {
      const list = [winCut(center + 0.3 * span)];
      if (hasDoor) list.push(doorCut(center));
      return list.sort((p, q) => p.s - q.s);
    };

    // Cria o vidro de uma janela e seu colisor, que sai ao quebrar
    const addWindow = (cut, fixed, horizontal) => {
      const len = cut.e - cut.s;
      const c = (cut.s + cut.e) / 2;
      const gh = lintelY - sillY;
      const gy = sillY + gh / 2;
      const mesh = new THREE.Mesh(BOX, glassMat);

      let collider;
      if (horizontal) {
        mesh.position.set(c, gy, fixed);
        mesh.scale.set(len, gh, 0.08);
        collider = { minX: c - len / 2, maxX: c + len / 2, minZ: fixed - 0.04, maxZ: fixed + 0.04 };
      } else {
        mesh.position.set(fixed, gy, c);
        mesh.scale.set(0.08, gh, len);
        collider = { minX: fixed - 0.04, maxX: fixed + 0.04, minZ: c - len / 2, maxZ: c + len / 2 };
      }

      scene.add(mesh);
      colliders.push(collider);

      windows.push({
        mesh,
        break() {
          if (!mesh.visible) return;
          mesh.visible = false;
          const i = colliders.indexOf(collider);
          if (i >= 0) colliders.splice(i, 1);
        }
      });
    };

    // Parede reta entre a e b, com cortes (porta ou janela) em ordem
    const wall = (a, b, fixed, horizontal, cuts) => {
      // Bloco de parede. Peitoril e verga não colidem, para passar pela janela quebrada.
      const solid = (s, e, y0, height, collide) => {
        if (e - s < 0.01) return;
        const c = (s + e) / 2;
        const len = e - s;
        if (horizontal) {
          block(c, y0 + height / 2, fixed, len, height, t, color, collide);
        } else {
          block(fixed, y0 + height / 2, c, t, height, len, color, collide);
        }
      };

      let pos = a;
      for (const cut of cuts) {
        solid(pos, cut.s, 0, h, true);
        if (cut.window) {
          solid(cut.s, cut.e, 0, sillY, false);
          solid(cut.s, cut.e, lintelY, h - lintelY, false);
          addWindow(cut, fixed, horizontal);
        }
        pos = cut.e;
      }
      solid(pos, b, 0, h, true);
    };

    // Paredes externas
    wall(x - hw, x + hw, z - hd, true, cutsFor(x, w, door === 'z-'));
    wall(x - hw, x + hw, z + hd, true, cutsFor(x, w, door === 'z+'));
    wall(z - hd, z + hd, x - hw, false, cutsFor(z, d, door === 'x-'));
    wall(z - hd, z + hd, x + hw, false, cutsFor(z, d, door === 'x+'));

    // Divisória interna com passagem
    wall(x - hw + t, x + hw - t, z, true, [doorCut(x)]);

    // Degrau da porta, mais largo que a porta
    if (door === 'z+') block(x, 0.08, z + hd + 0.7, gap + 0.6, 0.16, 1.2, 0x9a9a9a);
    if (door === 'z-') block(x, 0.08, z - hd - 0.7, gap + 0.6, 0.16, 1.2, 0x9a9a9a);
    if (door === 'x+') block(x + hw + 0.7, 0.08, z, 1.2, 0.16, gap + 0.6, 0x9a9a9a);
    if (door === 'x-') block(x - hw - 0.7, 0.08, z, 1.2, 0.16, gap + 0.6, 0x9a9a9a);

    // Piso, teto e tapete
    block(x, 0.03, z, w - t * 2, 0.06, d - t * 2, 0x8a6d4f);
    block(x, h + 0.1, z, w + 0.5, 0.2, d + 0.5, 0x5a3b33);
    block(x, 0.08, z + hd / 2, w * 0.4, 0.02, d * 0.4, 0x9b4d4d);

    if (furniture) {
      // Quarto (fundo): cama, estante e abajur
      block(x - hw / 2, 0.35, z - hd / 2, 1.4, 0.7, 2.2, 0x3d6b9e, true);
      block(x + hw - 0.55, 1.0, z - hd / 2, 0.5, 2.0, 1.8, 0x6b4a2e, true);
      block(x - hw + 0.5, 0.6, z - hd + 0.6, 0.1, 1.2, 0.1, 0x333333);
      block(x - hw + 0.5, 1.3, z - hd + 0.6, 0.4, 0.3, 0.4, 0xffe9a8);

      // Sala (frente): sofá, mesa e luminária
      block(x - hw / 2, 0.3, z + hd / 2, 1.8, 0.6, 0.8, 0x4a5d3a, true);
      block(x + hw / 2, 0.4, z + hd / 2, 1.3, 0.8, 1.3, 0x7a5230, true);
      block(x - hw + 0.5, 0.8, z + hd - 0.6, 0.1, 1.6, 0.1, 0x333333);
      block(x - hw + 0.5, 1.7, z + hd - 0.6, 0.4, 0.3, 0.4, 0xffe9a8);
    }
  };

  // Árvore: tronco com colisor e copa em cone
  const tree = (x, z, s = 1) => {
    block(x, s, z, 0.4 * s, 2 * s, 0.4 * s, 0x5d4632, true);
    cone(x, 3.6 * s, z, 1.3 * s, 3.2 * s, 0x2f6b3a);
  };

  // Arbusto sólido
  const bush = (x, z) => block(x, 0.5, z, 1.4, 1.0, 1.4, 0x3d7a3d, true);

  // Poste de luz: haste com colisor e lâmpada sem colisor
  const lamp = (x, z) => {
    block(x, 2.5, z, 0.2, 5, 0.2, 0x2b2b2b, true);
    block(x, 5.0, z, 0.8, 0.2, 0.8, 0xfff2c0);
  };

  // Carro estacionado (ao longo do eixo Z)
  const car = (x, z, color) => {
    block(x, 0.6, z, 1.9, 1.0, 4.2, color, true);
    block(x, 1.45, z - 0.2, 1.7, 0.7, 2.2, 0x20262e);
  };

  // Caixa de cobertura
  const crate = (x, z) => block(x, 0.6, z, 1.2, 1.2, 1.2, 0x8b6b3e, true);

  // Alvo de treino (sem colisor, para o tiro atingir)
  const target = (x, z) => {
    targets.push(block(x, 1, z, 1.2, 2, 1.2, 0xe34d4d));
  };

  // ---------- Casas ----------
  house({ x: 14, z: -14, w: 8, d: 7, h: 3.4, color: 0x9c755b, door: 'x-' });
  house({ x: 28, z: -14, w: 7, d: 6, h: 3.4, color: 0x647d91, door: 'z+' });
  house({ x: -14, z: -14, w: 9, d: 8, h: 3.6, color: 0xb1a17c, door: 'x+' });
  house({ x: -30, z: -18, w: 7, d: 7, h: 4.2, color: 0x8b695b, door: 'z+' });
  house({ x: 14, z: 14, w: 8, d: 8, h: 3.4, color: 0x777b87, door: 'x-' });
  house({ x: -14, z: 14, w: 10, d: 6, h: 3.2, color: 0x9a8b75, door: 'x+' });

  // Galpão com estantes de carga
  house({ x: -30, z: 30, w: 12, d: 9, h: 4.5, color: 0x637b70, door: 'z-', furniture: false });
  block(-33, 1.0, 27.5, 3.0, 2.0, 0.6, 0x4d5a66, true); // estante
  block(-27, 1.0, 27.5, 3.0, 2.0, 0.6, 0x4d5a66, true); // estante
  block(-33, 1.0, 32.5, 3.0, 2.0, 0.6, 0x4d5a66, true); // estante
  block(-33, 2.6, 27.5, 0.9, 0.9, 0.9, 0xa8844f); // caixa em cima da estante
  crate(-26, 33);
  block(-26, 1.8, 33, 1.2, 1.2, 1.2, 0x8b6b3e); // caixa empilhada

  // ---------- Árvores, arbustos, postes e carros ----------
  const trees = [
    [11, -24], [22, -22], [-10, -26], [-24, -24], [-40, -10], [-42, 8],
    [-8, 24], [-20, 38], [-42, 30], [12, 28], [50, 12], [50, -12],
    [-50, -40], [40, -40], [44, 40], [-50, 50], [-44, -30, 1.2], [46, -30, 1.1]
  ];
  for (const [x, z, s] of trees) tree(x, z, s);

  for (const [x, z] of [[20, -22], [36, -20], [-22, -22], [-40, -30],
    [22, 22], [36, 18], [-24, 10], [-42, -4]]) {
    bush(x, z);
  }

  // Postes fora das casas (z -42, -28, 24 e 42)
  for (const z of [-42, -28, 24, 42]) {
    lamp(-8, z);
    lamp(8, z);
  }

  car(-4.2, 40, 0xb03a2e);
  car(4.4, -44, 0x3a6fb0);

  // Caixas de cobertura nas ruas
  crate(-4, -3);
  crate(3.5, -2);
  crate(-9.5, 4);
  crate(9.5, -4);

  // Banco de praça
  block(9.5, 0.4, 27, 2.0, 0.8, 0.5, 0x7a5a3a, true);

  // ---------- Alvos ----------
  // Treino na rua central (mesma área de sempre)
  for (let i = 0; i < 6; i++) {
    target(-5 + (i % 3) * 5, -25 - Math.floor(i / 3) * 7);
  }

  // Estande de tiro: barreira e alvos em várias distâncias
  block(33, 0.6, 9, 20, 1.2, 0.4, 0x6b6f75, true);
  for (const z of [16, 22, 28, 34]) {
    for (const x of [24, 30, 36]) {
      target(x, z);
    }
  }

  return { colliders, targets, windows };
}
