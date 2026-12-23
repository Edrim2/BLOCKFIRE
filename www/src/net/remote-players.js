// Avatares dos outros jogadores no modo online (Wi-Fi/LAN).
//
// Cada jogador remoto é um boneco de blocos (como os inimigos/aliados) com
// gorro de Papai Noel, nome flutuante e hitboxes invisíveis de corpo e
// cabeça — são essas hitboxes que o raycast da arma acerta (ver weapons.js:
// `remoteHitboxes` + `onHitRemote`). A posição recebida pela rede é o alvo;
// o boneco anda até ela com interpolação suave e balança as pernas/pernas
// ao andar, abaixa ao agachar/deslizar e cai ao morrer.

import { SKIN_FX, accessoryById, skinById } from '../progression.js';
import { loadSettings } from '../settings.js';

const SKINS = [
  { jacket: 0xc1272d, pants: 0x274b73 }, // vermelho natal
  { jacket: 0x1e7a46, pants: 0x3a3f45 }, // verde
  { jacket: 0x2f6fd0, pants: 0x22262e }, // azul gelo
  { jacket: 0xff9f1c, pants: 0x5a4632 }, // laranja/dourado
  { jacket: 0x7a4fb5, pants: 0x2d3446 }, // roxo
  { jacket: 0xd6508a, pants: 0x3d3f45 }, // rosa
  { jacket: 0x2a9d8f, pants: 0x1b1b1b }, // teal
  { jacket: 0xe8e0d0, pants: 0x8c2f2f }  // neve/creme
];

function angleLerp(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function nameSprite(THREE, name) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = '800 34px system-ui, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,.85)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(name || 'JOGADOR').slice(0, 14), 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.9, 0.48, 1);
  sprite.position.y = 2.75;
  return sprite;
}

export class RemotePlayers {
  constructor(THREE, scene) {
    this.THREE = THREE;
    this.scene = scene;
    this.map = new Map(); // id -> avatar
    this.hitboxes = [];   // referência passada para a arma (não trocar o array!)
    this.tracers = [];
    this.box = new THREE.BoxGeometry(1, 1, 1);
    this.mats = new Map();
    this.hitMat = new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0, depthWrite: false
    });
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

  hitbox(avatar, head, x, y, z, sx, sy, sz) {
    const m = new this.THREE.Mesh(this.box, this.hitMat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.userData = { remote: avatar.id, head };
    avatar.group.add(m);
    avatar.hitboxes.push(m);
    this.hitboxes.push(m);
    return m;
  }

  add(info) {
    if (!info || info.id == null || this.map.has(info.id)) return this.map.get(info?.id);
    const THREE = this.THREE;
    // Skin escolhida pelo jogador (progressão) ou, sem ela, cor por id.
    const chosenSkin = skinById(info.skin);
    const skin = chosenSkin || SKINS[Math.abs(Number(info.id) || 0) % SKINS.length];
    const pants = skin.pants;
    const boots = 0x1b1b1b;
    const skinTone = 0xd9a77e;
    const gunDark = 0x222222;
    const stock = 0x5a4632;
    const trim = 0xf5f5f5;
    const hatRed = 0xc1272d;

    const group = new THREE.Group();
    group.rotation.order = 'YXZ';
    group.position.set(info.x || 0, info.y || 0, info.z || 0);
    this.scene.add(group);

    const a = {
      id: info.id,
      name: info.name || 'JOGADOR',
      group,
      x: group.position.x, y: group.position.y, z: group.position.z,
      tx: info.x || 0, ty: info.y || 0, tz: info.z || 0,
      yaw: info.yaw || 0, tyaw: info.yaw || 0,
      pitch: 0, tpitch: 0,
      crouch: 0, tcrouch: 0, aim: false, sliding: false, walking: false,
      alive: info.alive !== false,
      deathT: 0, walkPhase: Math.random() * 6, flashT: 0,
      hitboxes: [],
      skinId: chosenSkin ? chosenSkin.id : null,
      jacketParts: [], pantsParts: []
    };

    // Pernas nos quadris (balançam ao andar)
    const legL = new THREE.Group();
    legL.position.set(-0.2, 0.95, 0);
    group.add(legL);
    const legR = new THREE.Group();
    legR.position.set(0.2, 0.95, 0);
    group.add(legR);
    a.pantsParts.push(this.part(legL, pants, 0, -0.35, 0, 0.3, 0.7, 0.3));
    a.pantsParts.push(this.part(legR, pants, 0, -0.35, 0, 0.3, 0.7, 0.3));
    this.part(legL, boots, 0, -0.83, -0.04, 0.32, 0.24, 0.36);
    this.part(legR, boots, 0, -0.83, -0.04, 0.32, 0.24, 0.36);
    a.legL = legL;
    a.legR = legR;

    const body = new THREE.Group();
    group.add(body);
    a.body = body;

    // Tronco com faixa, cinto, cabeça, barba e gorro de Papai Noel
    a.jacketParts.push(this.part(body, skin.jacket, 0, 1.2, 0, 0.7, 0.9, 0.4));
    this.part(body, trim, 0, 1.28, -0.21, 0.18, 0.72, 0.03);
    this.part(body, 0x2a2a2a, 0, 0.84, 0, 0.72, 0.1, 0.42);
    this.part(body, 0xffc94d, 0, 0.84, -0.22, 0.16, 0.1, 0.03);
    this.part(body, skinTone, 0, 1.85, 0, 0.42, 0.42, 0.42);

    // Acessórios (chapéu/rosto/costas) num grupo próprio para trocar sem
    // reconstruir o boneco. Sem chapéu equipado, vale o gorro de Natal.
    a.accGroup = new THREE.Group();
    body.add(a.accGroup);
    this._buildAccessories(a, info.accessories);

    // Braço direito com arma (gira com a mira) + flash do disparo
    const arm = new THREE.Group();
    arm.position.set(0.5, 1.5, -0.05);
    body.add(arm);
    a.jacketParts.push(this.part(arm, skin.jacket, 0, -0.3, 0, 0.25, 0.8, 0.25));
    this.part(arm, skinTone, -0.05, -0.48, -0.35, 0.14, 0.14, 0.14);
    this.part(arm, gunDark, -0.05, -0.25, -0.7, 0.14, 0.16, 0.9);
    this.part(arm, stock, -0.05, -0.3, 0.07, 0.12, 0.2, 0.4);
    a.arm = arm;

    const muzzle = new THREE.Object3D();
    muzzle.position.set(-0.05, -0.25, -1.2);
    arm.add(muzzle);
    a.muzzle = muzzle;

    const flash = new THREE.Mesh(
      this.box,
      new THREE.MeshBasicMaterial({ color: 0xffc06a, transparent: true, opacity: 0.95, depthTest: false })
    );
    flash.scale.set(0.34, 0.34, 0.1);
    flash.position.copy(muzzle.position);
    flash.visible = false;
    arm.add(flash);
    a.flash = flash;

    // Nome flutuante
    const label = nameSprite(THREE, a.name);
    group.add(label);
    a.label = label;

    this.hitbox(a, false, 0, 1.2, 0, 0.85, 1.05, 0.55);
    this.hitbox(a, true, 0, 1.9, 0, 0.55, 0.65, 0.55);

    this.map.set(a.id, a);
    this._setAvatarFx(a, chosenSkin);
    return a;
  }

  // Efeito de partículas da skin do personagem (lava, neve, brasa...) em
  // volta do avatar. Sem tema (skin padrão), nenhum efeito.
  // (Re)monta os acessórios do avatar a partir de {chapeu, rosto, costas}.
  _buildAccessories(a, rawAcc) {
    const group = a.accGroup;
    if (!group) return;
    while (group.children.length) {
      const child = group.children[0];
      group.remove(child);
      if (child.geometry && child.userData.ownedGeo) child.geometry.dispose();
    }
    const get = (slot) => {
      const id = rawAcc?.[slot];
      const def = accessoryById(id);
      return def && def.slot === slot ? def : null;
    };
    const hat = get('chapeu');
    const face = get('rosto');
    const back = get('costas');
    a.accessories = { chapeu: hat?.id || null, rosto: face?.id || null, costas: back?.id || null };
    const part = (color, x, y, z, sx, sy, sz) => this.part(group, color, x, y, z, sx, sy, sz);

    // Chapéu (ou o gorro de Natal padrão, se nenhum equipado)
    if (hat?.id === 'gorro') {
      part(0xffffff, 0, 1.66, -0.19, 0.38, 0.36, 0.1); // barba
      part(0x1e7a46, 0, 2.12, 0, 0.5, 0.16, 0.5);
      part(0x1e7a46, 0.04, 2.34, 0, 0.42, 0.34, 0.42);
      part(0xffffff, 0.24, 2.5, 0, 0.17, 0.17, 0.17);
    } else if (hat?.id === 'capacete') {
      part(0x8f98a3, 0, 2.18, 0, 0.56, 0.28, 0.56);
      part(0x2b2f36, 0, 2.04, -0.28, 0.5, 0.08, 0.2);
      part(0xffc94d, 0, 2.2, -0.29, 0.2, 0.08, 0.02);
    } else if (hat?.id === 'chifres') {
      const left = part(0xd9c9a8, -0.24, 2.34, 0, 0.09, 0.36, 0.09);
      left.rotation.z = 0.55;
      const right = part(0xd9c9a8, 0.24, 2.34, 0, 0.09, 0.36, 0.09);
      right.rotation.z = -0.55;
    } else if (hat?.id === 'aureola') {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 8, 20), this.mat(0xffc94d));
      halo.position.y = 2.48;
      halo.rotation.x = Math.PI / 2;
      halo.userData.ownedGeo = true;
      group.add(halo);
    } else if (loadSettings().natal !== 'nao') {
      part(0xf5f5f5, 0, 1.66, -0.19, 0.38, 0.36, 0.1); // barba
      part(0xc1272d, 0, 2.12, 0, 0.5, 0.16, 0.5);
      part(0xc1272d, 0.04, 2.34, 0, 0.42, 0.34, 0.42);
      part(0xffffff, 0.24, 2.5, 0, 0.17, 0.17, 0.17);
    }

    // Rosto
    if (face?.id === 'oculos') {
      part(0x111318, 0, 1.9, -0.235, 0.46, 0.13, 0.03);
      part(0x37e0ff, -0.11, 1.9, -0.255, 0.16, 0.09, 0.02);
      part(0x37e0ff, 0.11, 1.9, -0.255, 0.16, 0.09, 0.02);
    } else if (face?.id === 'mascara') {
      part(0x23232e, 0, 1.68, -0.19, 0.42, 0.24, 0.12);
      part(0xc1272d, 0, 1.72, -0.26, 0.42, 0.05, 0.02);
    } else if (face?.id === 'viseira') {
      part(0x39ff88, 0, 1.92, -0.24, 0.5, 0.16, 0.03);
    }

    // Costas (mochila/asa atrás do tronco, z positivo)
    if (back?.id === 'mochila' || back?.id === 'mochila-dourada') {
      const gold = back.id === 'mochila-dourada';
      part(gold ? 0xffc94d : 0x5a6b3a, 0, 1.25, 0.3, 0.44, 0.62, 0.22);
      part(gold ? 0x8a6d1c : 0x3d4a2a, 0, 1.44, 0.42, 0.44, 0.18, 0.02);
    } else if (back?.id === 'asinhas') {
      const wl = part(0xf5f5f5, -0.3, 1.48, 0.26, 0.34, 0.5, 0.06);
      wl.rotation.z = 0.5;
      const wr = part(0xf5f5f5, 0.3, 1.48, 0.26, 0.34, 0.5, 0.06);
      wr.rotation.z = -0.5;
    }
  }

  _setAvatarFx(a, skinDef) {
    if (a.fxPoints) {
      a.group.remove(a.fxPoints);
      a.fxPoints.geometry?.dispose?.();
      a.fxPoints.material?.dispose?.();
      a.fxPoints = null;
      a.fxSpeeds = null;
    }
    const theme = skinDef?.fx ? SKIN_FX[skinDef.fx] : null;
    a.fxTheme = theme || null;
    if (!theme) return;
    const T = this.THREE;
    const count = 36;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const col = new T.Color();
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 0.9;
      positions[i * 3 + 1] = Math.random() * 2.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
      col.setHex(theme.colors[Math.floor(Math.random() * theme.colors.length)]);
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
      speeds[i] = 0.6 + Math.random() * 0.9;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const mat = new T.PointsMaterial({
      size: theme.size * 1.6,
      vertexColors: true,
      transparent: true,
      opacity: theme.opacity,
      blending: T.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    const points = new T.Points(geo, mat);
    points.frustumCulled = false;
    a.group.add(points);
    a.fxPoints = points;
    a.fxSpeeds = speeds;
  }

  _animateAvatarFx(a, dt, time) {
    // Modo Leve: sem efeitos de partícula nos avatares (economia de CPU)
    if (this.lowFx) {
      if (a.fxPoints) a.fxPoints.visible = false;
      return;
    }
    if (a.fxPoints) a.fxPoints.visible = true;
    if (!a.fxPoints || !a.fxTheme) return;
    const theme = a.fxTheme;
    const attr = a.fxPoints.geometry.attributes.position;
    const arr = attr.array;
    for (let i = 0; i < a.fxSpeeds.length; i++) {
      const idx = i * 3;
      arr[idx + 1] += theme.rise * a.fxSpeeds[i] * dt;
      arr[idx] += Math.sin(time * 2 + i * 1.7) * 0.05 * dt;
      if (arr[idx + 1] > 2.25) arr[idx + 1] = 0;
      else if (arr[idx + 1] < 0) arr[idx + 1] = 2.25;
    }
    attr.needsUpdate = true;
    if (theme.flicker) {
      a.fxPoints.material.opacity = theme.opacity * (0.72 + 0.28 * Math.sin(time * 9 + a.id));
    }
  }

  applyState(s) {
    if (!s || s.id == null) return;
    const a = this.map.get(s.id) || this.add(s);
    if (!a) return;
    a.tx = Number(s.x) || 0;
    a.ty = Number(s.y) || 0;
    a.tz = Number(s.z) || 0;
    a.tyaw = Number(s.yaw) || 0;
    a.tpitch = Number(s.pitch) || 0;
    a.tcrouch = s.crouch ? 1 : 0;
    a.aim = !!s.aim;
    a.sliding = !!s.sliding;
    a.walking = !!s.walking;
    if (s.alive !== undefined) a.alive = !!s.alive;
    // Acessórios: reconstrói chapéu/rosto/costas quando o jogador troca
    if (s.accessories) {
      const next = [s.accessories.chapeu || '', s.accessories.rosto || '', s.accessories.costas || ''].join('|');
      const cur = [a.accessories?.chapeu || '', a.accessories?.rosto || '', a.accessories?.costas || ''].join('|');
      if (next !== cur) this._buildAccessories(a, s.accessories);
    }
    // Skin de personagem: recolore jaqueta/calça quando o jogador troca.
    if (s.skin && s.skin !== a.skinId) {
      const sk = skinById(s.skin);
      if (sk) {
        for (const m of a.jacketParts) m.material = this.mat(sk.jacket);
        for (const m of a.pantsParts) m.material = this.mat(sk.pants);
        a.skinId = sk.id;
        this._setAvatarFx(a, sk);
      }
    }
  }

  setAlive(id, alive, spawn) {
    const a = this.map.get(id);
    if (!a) return;
    a.alive = !!alive;
    if (alive && spawn) {
      a.x = a.tx = spawn.x; a.y = a.ty = spawn.y || 0; a.z = a.tz = spawn.z;
      a.yaw = a.tyaw = spawn.yaw || 0;
      a.deathT = 0;
      a.group.rotation.x = 0;
    }
  }

  remove(id) {
    const a = this.map.get(id);
    if (!a) return;
    this.scene.remove(a.group);
    for (const h of a.hitboxes) {
      const i = this.hitboxes.indexOf(h);
      if (i >= 0) this.hitboxes.splice(i, 1);
    }
    a.label?.material?.map?.dispose?.();
    a.label?.material?.dispose?.();
    this.map.delete(id);
  }

  clear() {
    for (const id of [...this.map.keys()]) this.remove(id);
  }

  drawBeam(from, to, color = 0xff7043) {
    const THREE = this.THREE;
    const len = from.distanceTo(to);
    if (len < 0.01) return;
    const dir = to.clone().sub(from).normalize();
    const group = new THREE.Group();
    group.position.copy(from).add(to).multiplyScalar(0.5);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, len, 6),
      new THREE.MeshBasicMaterial({ color: 0xfff2d8, transparent: true, opacity: 1, depthTest: false })
    );
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, len, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false })
    );
    group.add(glow, core);
    group.renderOrder = 997;
    this.scene.add(group);
    this.tracers.push({ group, core, glow, life: 0.18, max: 0.18 });
  }

  // Tiro visto de outro jogador: flash na arma dele + rastro até o ponto atingido.
  showShot(id, from, end) {
    const a = this.map.get(id);
    if (!a || !Array.isArray(from) || !Array.isArray(end)) return;
    a.flashT = 0.07;
    a.flash.visible = true;
    a.flash.rotation.z = Math.random() * Math.PI;
    a.flash.scale.setScalar(0.8 + Math.random() * 0.5);
    a.group.updateMatrixWorld(true);
    const start = a.muzzle.getWorldPosition(new this.THREE.Vector3());
    const target = new this.THREE.Vector3(end[0], end[1], end[2]);
    this.drawBeam(start, target);
    void from;
  }

  update(dt) {
    if (dt <= 0) return;
    this._fxTime = (this._fxTime || 0) + dt;
    for (const a of this.map.values()) {
      // Teleporta se ficou muito para trás (renascimento/erro); senão interpola.
      const distT = Math.hypot(a.tx - a.x, a.tz - a.z);
      const snap = distT > 18 || Math.abs(a.ty - a.y) > 8;
      const t = snap ? 1 : 1 - Math.exp(-dt * 14);
      const px = a.x; const pz = a.z;
      a.x += (a.tx - a.x) * t;
      a.y += (a.ty - a.y) * t;
      a.z += (a.tz - a.z) * t;
      const moved = Math.hypot(a.x - px, a.z - pz);
      a.yaw = angleLerp(a.yaw, a.tyaw, snap ? 1 : 1 - Math.exp(-dt * 16));
      a.pitch += (a.tpitch - a.pitch) * Math.min(1, dt * 16);
      a.crouch += (a.tcrouch - a.crouch) * Math.min(1, dt * 12);

      if (moved > 0.001 && a.alive) a.walkPhase += moved * 2.4;
      const walkAmt = a.alive ? Math.min(1, moved / Math.max(dt, 0.001) / 3) : 0;
      const swing = Math.sin(a.walkPhase) * 0.55 * walkAmt;
      a.legL.rotation.x = swing;
      a.legR.rotation.x = -swing;

      const sink = a.crouch * 0.38 + (a.sliding ? 0.25 : 0);
      a.body.position.y = -sink;
      if (a.arm) {
        // Arma acompanhando a mira; sem mirar, ela fica um pouco mais baixa.
        a.arm.rotation.x = a.aim ? a.pitch * 0.9 : a.pitch * 0.55 - 0.3 - a.crouch * 0.2;
      }

      if (!a.alive) {
        a.deathT = Math.min(1, a.deathT + dt * 3);
        a.group.rotation.x = -Math.min(1, a.deathT) * (Math.PI / 2);
      } else {
        a.deathT = Math.max(0, a.deathT - dt * 4);
        a.group.rotation.x = -a.deathT * (Math.PI / 2);
      }

      a.group.position.set(a.x, a.y, a.z);
      a.group.rotation.y = a.yaw;

      // Emote físico (acenar/dançar/pular/joia/apontar/sentar) sobre a pose normal
      if (a.emote) {
        a.emoteT = (a.emoteT || 0) + dt;
        const t = a.emoteT;
        if (a.emote !== 'dance') a.body.rotation.z = 0;
        if (a.emote === 'wave' && t < 1.6) {
          a.arm.rotation.x = -2.3 + Math.sin(t * 11) * 0.55;
        } else if (a.emote === 'dance' && t < 2.4) {
          a.body.rotation.z = Math.sin(t * 7) * 0.16;
          a.group.position.y += Math.abs(Math.sin(t * 7)) * 0.1;
        } else if (a.emote === 'jump' && t < 0.7) {
          a.group.position.y += Math.sin(Math.PI * Math.min(t / 0.7, 1)) * 0.65;
        } else if (a.emote === 'thumb' && t < 1.4) {
          // Braço erguido segurando a "joia"
          a.arm.rotation.x = -2.1 + Math.sin(t * 9) * 0.12;
        } else if (a.emote === 'point' && t < 1.4) {
          // Braço na horizontal apontando para frente
          a.arm.rotation.x = -1.55 + Math.sin(t * 13) * 0.08;
        } else if (a.emote === 'sit' && t < 2.6) {
          // Sentado: corpo desce e as pernas vão para frente
          const k = Math.min(1, t / 0.25, (2.6 - t) / 0.25);
          a.body.position.y -= 0.42 * k;
          a.legL.rotation.x = -1.45 * k;
          a.legR.rotation.x = -1.45 * k;
        }
        const done = (a.emote === 'wave' && t >= 1.6)
          || (a.emote === 'dance' && t >= 2.4)
          || (a.emote === 'jump' && t >= 0.7)
          || (a.emote === 'thumb' && t >= 1.4)
          || (a.emote === 'point' && t >= 1.4)
          || (a.emote === 'sit' && t >= 2.6);
        if (done) {
          a.emote = null;
          a.emoteT = 0;
          a.body.rotation.z = 0;
        }
      }

      if (a.flashT > 0) {
        a.flashT -= dt;
        if (a.flashT <= 0) a.flash.visible = false;
      }

      this._animateAvatarFx(a, dt, this._fxTime);
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      const k = Math.max(0, tr.life / tr.max);
      tr.core.material.opacity = k;
      tr.glow.material.opacity = 0.45 * k;
      if (tr.life <= 0) {
        this.scene.remove(tr.group);
        tr.core.geometry.dispose();
        tr.glow.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }
  }
}
