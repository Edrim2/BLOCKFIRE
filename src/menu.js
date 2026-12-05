import { createWeaponPreviewModel } from './weapons.js';
import { createWorkshop } from './workshop.js';

// Menu principal do BLOCKFIRE: início, escolha de modo e estatísticas.
// Modos: sobrevivência (inimigos que voltam a nascer) e treino de tiro (alvos que reaparecem).
// Mata-mata online aparece bloqueado, para ser ligado quando o servidor existir.
// Nome e estatísticas ficam salvos no navegador.

const STATS_KEY = 'blockfire-stats';
const NAME_KEY = 'blockfire-name';

// Ler o nome pode falhar em navegador com armazenamento bloqueado
function readName() {
  try {
    return localStorage.getItem(NAME_KEY);
  } catch (err) {
    return null;
  }
}

export function loadStats() {
  try {
    return { kills: 0, best: 0, games: 0, zombieKills: 0, zombieBestWave: 0, zombieGames: 0, ...JSON.parse(localStorage.getItem(STATS_KEY) || '{}') };
  } catch (err) {
    return { kills: 0, best: 0, games: 0, zombieKills: 0, zombieBestWave: 0, zombieGames: 0 };
  }
}

// Soma uma partida de sobrevivência que acabou de terminar
export function recordGame(kills) {
  const s = loadStats();
  s.kills += kills;
  s.best = Math.max(s.best, kills);
  s.games += 1;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(s));
  } catch (err) {
    // Sem armazenamento, as estatísticas valem só nesta sessão
  }
}

export function recordZombieGame(kills, bestWave) {
  const s = loadStats();
  s.zombieKills = (s.zombieKills || 0) + Math.max(0, Number(kills) || 0);
  s.zombieBestWave = Math.max(s.zombieBestWave || 0, Number(bestWave) || 0);
  s.zombieGames = (s.zombieGames || 0) + 1;
  try { localStorage.setItem(STATS_KEY, JSON.stringify(s)); } catch (err) {}
}

const CSS = `
.bf-menu{position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;
  color:#fff;font-family:system-ui,Arial,sans-serif;user-select:none;
  background:radial-gradient(circle at 75% 15%,#34566a 0%,#17242e 55%,#0c1419 100%);}
.bf-top{display:flex;align-items:center;justify-content:space-between;
  padding:10px 18px;background:#0b1218d9;border-bottom:2px solid #ff9f1c;}
.bf-logo{display:flex;align-items:center;gap:10px;font-weight:900;letter-spacing:3px;font-size:18px;}
.bf-logo i{width:28px;height:28px;border-radius:6px;background:#ff9f1c;display:block;}
.bf-status{font-size:12px;letter-spacing:2px;opacity:.7;}
.bf-body{flex:1;display:flex;gap:14px;padding:14px;min-height:0;}
.bf-side{width:min(250px,34vw);display:flex;flex-direction:column;gap:10px;}
.bf-card{background:#0b1218cc;border-radius:10px;padding:12px;}
.bf-profile{display:flex;align-items:center;gap:12px;}
.bf-avatar{width:56px;height:56px;border-radius:10px;background:#ff9f1c;color:#1c1c1c;
  display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:900;flex-shrink:0;}
.bf-name{background:transparent;border:0;border-bottom:1px solid #ffffff55;color:#fff;
  font:800 18px system-ui,Arial,sans-serif;width:100%;padding:2px 0;outline:none;}
.bf-stat{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #ffffff1a;font-size:14px;}
.bf-stat b{color:#b7ff8a;}
.bf-view{flex:1;min-width:0;display:none;}
.bf-view.on{display:block;}
.bf-grid{height:100%;display:grid;grid-template-columns:2fr 1fr 1fr;grid-template-rows:1fr 1fr 1fr;gap:12px;}
.bf-tile{border:0;border-radius:12px;color:#fff;text-align:left;padding:14px;cursor:pointer;
  font-family:inherit;display:flex;flex-direction:column;justify-content:flex-end;position:relative;overflow:hidden;}
.bf-tile small{font-size:12px;opacity:.8;letter-spacing:1px;margin-top:4px;}
.bf-tile strong{font-size:clamp(18px,3.4vw,30px);font-weight:900;letter-spacing:2px;}
.bf-play{grid-row:1 / span 3;background:linear-gradient(135deg,#2fa35a,#1b6b3b);}
.bf-play strong{font-size:clamp(34px,7vw,64px);}
.bf-guns{background:linear-gradient(135deg,#c2662a,#7a3d18);}
.bf-zombies{background:linear-gradient(135deg,#557b45,#273a2b);}
.bf-br{background:linear-gradient(135deg,#397fbe,#1e3559);}
.bf-cfg{background:linear-gradient(135deg,#4b5c69,#2a3640);}
.bf-map{background:linear-gradient(135deg,#3f6fa8,#24466e);grid-column:2 / span 2;grid-row:2;}
.bf-workshop{background:linear-gradient(135deg,#7553a8,#392d5c);grid-column:2 / span 2;grid-row:3;}
.bf-mapview,.bf-armory{height:100%;overflow:auto;background:#0b1218aa;border-radius:12px;padding:16px;box-sizing:border-box;}
.bf-mapbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0 18px;}
.bf-mapbar select{padding:10px;border-radius:7px;border:1px solid #ffffff33;background:#182731;color:#fff;font:700 14px system-ui;}
.bf-mapchoices{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;}
.bf-mapchoice{border:1px solid #ffffff33;background:#1d2c35;color:#fff;border-radius:9px;padding:14px;text-align:left;cursor:pointer;font:800 14px system-ui;}
.bf-mapchoice.on{border-color:#ff9f1c;background:#49371f;}
.bf-mapchoice small{display:block;font-weight:500;opacity:.75;margin-top:5px;}
.bf-armory-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;}
.bf-weapon-card{background:#14222b;border:1px solid #ffffff22;border-radius:10px;padding:13px;}
.bf-weapon-card h3{margin:0 0 8px;color:#ffbd64;font-size:17px;}
.bf-weapon-card p{margin:6px 0;font-size:12px;line-height:1.45;opacity:.9;}
.bf-weapon-card canvas{display:block;width:100%;height:205px;border-radius:7px;cursor:grab;touch-action:pan-y;}
.bf-weapon-card canvas:active{cursor:grabbing;}
.bf-weapon-stats{display:grid;grid-template-columns:1fr 1fr;gap:5px 8px;margin-top:8px;}
.bf-weapon-stats span{font-size:11px;color:#c5d0d5;}
.bf-weapon-stats b{color:#b7ff8a;}
.bf-tile:active{transform:scale(.98);}
.bf-modes{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;height:100%;}
.bf-mode{min-height:150px;}
.bf-mode.off{opacity:.45;cursor:not-allowed;background:linear-gradient(135deg,#3a3f46,#22262b);}
.bf-mode.off:active{transform:none;}
.bf-back{grid-column:1 / -1;border:0;border-radius:10px;padding:12px;background:#ffffff1a;color:#fff;
  font:800 14px system-ui,Arial,sans-serif;letter-spacing:2px;cursor:pointer;}
.bf-sec{font-size:13px;letter-spacing:2px;opacity:.7;margin:0 0 10px;}
.bf-dif-row{display:flex;gap:8px;align-items:center;margin-bottom:8px;font:700 12px system-ui,Arial,sans-serif;letter-spacing:1px;}
.bf-dif-row span{width:90px;opacity:.8;}
.bf-dif{padding:8px 12px;border:0;border-radius:8px;background:#ffffff1a;color:#fff;font:800 12px system-ui,Arial,sans-serif;cursor:pointer;}
.bf-dif.on{background:#ff9f1c;color:#1c1c1c;}
@media (max-width:700px){
  .bf-body{flex-direction:column;overflow:auto;}
  .bf-side{width:100%;flex-direction:row;}
  .bf-side .bf-card{flex:1;}
  .bf-grid{grid-template-columns:1fr 1fr;grid-template-rows:auto;}
  .bf-play{grid-column:1 / span 2;grid-row:auto;min-height:110px;}
  .bf-map,.bf-workshop{grid-column:1 / span 2;grid-row:auto;}
  .bf-modes{grid-template-columns:1fr;}
  .bf-back{grid-column:auto;}
}
`;

function drawWeaponPreview(canvas, model, THREE, yaw = -0.55) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !model) return;
  const w = canvas.width = 480;
  const h = canvas.height = 210;
  ctx.fillStyle = '#0c151b';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#25343d'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(18, 174); ctx.lineTo(462, 174); ctx.stroke();

  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.25);
  const fit = 2.9 / maxDim;
  const rotation = new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationX(-0.14));
  const view = new THREE.Vector3(0.72, 0.25, 0.65).normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), view).normalize();
  const up = new THREE.Vector3().crossVectors(view, right).normalize();
  const light = new THREE.Vector3(-0.35, 0.82, 0.46).normalize();
  const faces = [];
  const vertex = new THREE.Vector3();

  const project = p => {
    const depth = Math.max(0.35, 3.25 - p.dot(view));
    const focal = 310;
    return { x: 240 + p.dot(right) * focal / depth, y: 103 - p.dot(up) * focal / depth, depth: p.dot(view) };
  };
  const edge = (ax, ay, bx, by, px, py) => (px - ax) * (by - ay) - (py - ay) * (bx - ax);

  model.traverse(mesh => {
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    let ancestor = mesh;
    while (ancestor) { if (!ancestor.visible) return; ancestor = ancestor.parent; }
    const geometry = mesh.geometry;
    const attr = geometry.attributes.position;
    const index = geometry.index;
    const count = index ? index.count : attr.count;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const baseColor = material?.color ? material.color.getHex() : 0x657078;
    const readVertex = i => {
      const vi = index ? index.getX(i) : i;
      vertex.fromBufferAttribute(attr, vi).applyMatrix4(mesh.matrixWorld).sub(center).multiplyScalar(fit).applyMatrix4(rotation);
      return vertex.clone();
    };
    for (let i = 0; i + 2 < count; i += 3) {
      const a = readVertex(i), b = readVertex(i + 1), c = readVertex(i + 2);
      const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
      const shade = Math.max(0.38, Math.min(1.08, 0.54 + Math.abs(normal.dot(light)) * 0.52));
      const color = [
        Math.min(255, Math.round(((baseColor >> 16) & 255) * shade)),
        Math.min(255, Math.round(((baseColor >> 8) & 255) * shade)),
        Math.min(255, Math.round((baseColor & 255) * shade))
      ];
      faces.push({ points: [project(a), project(b), project(c)], color });
    }
  });

  // Software depth buffer: nearer triangles overwrite farther ones, so hidden
  // surfaces stay hidden instead of making the weapon look transparent/X-ray.
  const image = ctx.createImageData(w, h);
  const pixels = image.data;
  const depthBuffer = new Float32Array(w * h);
  depthBuffer.fill(-Infinity);
  for (const face of faces) {
    const [a, b, c] = face.points;
    if (a.x < -w || a.x > w * 2 || a.y < -h || a.y > h * 2 ||
        b.x < -w || b.x > w * 2 || b.y < -h || b.y > h * 2 ||
        c.x < -w || c.x > w * 2 || c.y < -h || c.y > h * 2) continue;
    const area = edge(a.x, a.y, b.x, b.y, c.x, c.y);
    if (Math.abs(area) < 0.0001) continue;
    const minX = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
    const maxX = Math.min(w - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
    const minY = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
    const maxY = Math.min(h - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
    if (minX > maxX || minY > maxY) continue;
    const invArea = 1 / area;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5, py = y + 0.5;
        const wa = edge(b.x, b.y, c.x, c.y, px, py) * invArea;
        const wb = edge(c.x, c.y, a.x, a.y, px, py) * invArea;
        const wc = 1 - wa - wb;
        if (wa < -0.0005 || wb < -0.0005 || wc < -0.0005) continue;
        const depth = wa * a.depth + wb * b.depth + wc * c.depth;
        const offset = y * w + x;
        if (depth <= depthBuffer[offset]) continue;
        depthBuffer[offset] = depth;
        const pixel = offset * 4;
        pixels[pixel] = face.color[0];
        pixels[pixel + 1] = face.color[1];
        pixels[pixel + 2] = face.color[2];
        pixels[pixel + 3] = 255;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.fillStyle = '#b7c5cb'; ctx.font = '11px system-ui'; ctx.fillText('DRAG TO ROTATE', 14, 18);
}

function mountRotatablePreview(canvas, model, THREE) {
  let yaw = -0.55, dragging = false, lastX = 0;
  const draw = () => drawWeaponPreview(canvas, model, THREE, yaw);
  canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if(!dragging) return; yaw += (e.clientX-lastX)*0.012; lastX=e.clientX; draw(); });
  const stop = () => { dragging = false; };
  canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop); canvas.addEventListener('lostpointercapture', stop);
  draw();
}

const ARMORY_ITEMS = [
  ['PISTOLA','pistol','28 por tiro','15','58 m','1,25 s','0,23 s'],
  ['RIFLE','rifle','29 por tiro','30','105 m','2,45 s','0,105 s'],
  ['ESPINGARDA','shotgun','8 × 12 por tiro','6','25 m','2,25 s / 0,62 s por cartucho','0,82 s'],
  ['SMG','smg','21 por tiro','32','58 m','2,05 s','0,078 s'],
  ['SNIPER','sniper','45 sem mira / 100 com mira','5','165 m','3,2 s','1,55 s'],
  ['GRANADA HE','he','até 95 em área','3','raio 6,5 m','3 s','fusível 1,4 s'],
  ['MOLOTOV','molotov','16 por aplicação','1','raio 4,2 m','—','fusível 1 s'],
  ['FLASHBANG','flash','0','1','raio 15 m','—','fusível 1,15 s'],
  ['SMOKE','smoke','0','1','área 5,5 m','—','fusível 1,1 s'],
  ['RAY GUN','raygun','145 por tiro','20','130 m','2,7 s','0,19 s'],
  ['DOUBLE BARREL','doublebarrel','8 × 12 por tiro + fogo','2','29 m','2,65 s','0,68 s'],
  ['LEFAUCHEUX M1854','lefaucheux','58 por tiro','6','66 m','2,5 s','0,38 s'],
  ['FN FAL','fnfal','42 por tiro','20','125 m','2,55 s','0,17 s'],
  ['KONGSBERG M59','m59','92 por tiro','5','155 m','3,1 s','1,25 s']
];

export function createMenu({ onPlay, onSettings, THREE, getMapPreviewGroup = null }) {
  if (!document.querySelector('#bf-menu-style')) {
    const style = document.createElement('style');
    style.id = 'bf-menu-style';
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  const root = document.createElement('div');
  root.className = 'bf-menu';
  root.innerHTML = `
    <div class="bf-top">
      <div class="bf-logo"><i></i>BLOCKFIRE</div>
      <div class="bf-status">PROTÓTIPO 0.1</div>
    </div>
    <div class="bf-body">
      <div class="bf-side">
        <div class="bf-card bf-profile">
          <div class="bf-avatar" id="bf-initial">J</div>
          <input class="bf-name" id="bf-name" maxlength="14" placeholder="Seu nome">
        </div>
        <div class="bf-card">
          <div class="bf-stat"><span>Abates totais</span><b id="bf-kills">0</b></div>
          <div class="bf-stat"><span>Melhor partida</span><b id="bf-best">0</b></div>
          <div class="bf-stat"><span>Partidas</span><b id="bf-games">0</b></div>
          <div class="bf-stat"><span>Zumbis abatidos</span><b id="bf-zombie-kills">0</b></div>
          <div class="bf-stat"><span>Melhor onda Zombies</span><b id="bf-zombie-best-wave">0</b></div>
          <div class="bf-stat"><span>Partidas Zombies</span><b id="bf-zombie-games">0</b></div>
        </div>
      </div>

      <div class="bf-view on" id="bf-home">
        <div class="bf-grid">
          <button class="bf-tile bf-play" id="bf-play"><strong>JOGAR</strong><small>Escolher modo de jogo</small></button>
          <button class="bf-tile bf-guns" id="bf-guns"><strong>ARMAS</strong><small>Pistola · Rifle · Espingarda</small></button>
          <button class="bf-tile bf-cfg" id="bf-cfg"><strong>CONFIG</strong><small>Sensibilidade, gráficos, visão</small></button>
          <button class="bf-tile bf-map" id="bf-map">
            <strong>MAPAS</strong>
            <small>Escolha o mapa de cada modo de jogo</small>
          </button>
          <button class="bf-tile bf-workshop" id="bf-workshop">
            <strong>DEVELOPER STUDIO</strong>
            <small>Crie e edite armas, animações e mapas</small>
          </button>
        </div>
      </div>

      <div class="bf-view" id="bf-modes">
        <div class="bf-modes">
          <p class="bf-sec" style="grid-column:1 / -1;margin:0">ESCOLHA O MODO</p>
          <div class="bf-diff" style="grid-column:1 / -1">
            <div class="bf-dif-row"><span>INIMIGOS</span>
              <button class="bf-dif" data-k="enemy" data-v="facil">FÁCIL</button>
              <button class="bf-dif" data-k="enemy" data-v="normal">NORMAL</button>
              <button class="bf-dif" data-k="enemy" data-v="dificil">DIFÍCIL</button>
            </div>
            <div class="bf-dif-row"><span>SEU TIME</span>
              <button class="bf-dif" data-k="team" data-v="facil">FÁCIL</button>
              <button class="bf-dif" data-k="team" data-v="normal">NORMAL</button>
              <button class="bf-dif" data-k="team" data-v="dificil">DIFÍCIL</button>
            </div>
          </div>
          <button class="bf-tile bf-mode bf-cfg" data-mode="sobrevivencia">
            <strong>SOBREVIVÊNCIA</strong>
            <small>Inimigos atacam e voltam a nascer. Quanto mais abates, melhor.</small>
          </button>
          <button class="bf-tile bf-mode bf-map" data-mode="treino">
            <strong>TREINO DE TIRO</strong>
            <small>Sem inimigos. Os alvos reaparecem em 2 segundos. Conte seus acertos.</small>
          </button>
          <button class="bf-tile bf-mode bf-guns" data-mode="squad">
            <strong>SQUAD</strong>
            <small>Zona que encolhe, suprimentos e aliados. Mapa híbrido com parkour.</small>
          </button>
          <button class="bf-tile bf-mode bf-cfg" data-mode="cs">
            <strong>CS</strong>
            <small>5 contra 5 com bomba. Compre armas, plante ou desarme nos sites A e B.</small>
          </button>
          <button class="bf-tile bf-mode bf-zombies" data-mode="zombies">
            <strong>ZUMBIS</strong>
            <small>Sobreviva a ondas de zumbis que perseguem e atacam de perto.</small>
          </button>
          <button class="bf-tile bf-mode bf-br" data-mode="battle-royale">
            <strong>BATTLE ROYALE</strong>
            <small>25 jogadores, baús e tempestade. Seja o último sobrevivente.</small>
          </button>
          <button class="bf-tile bf-mode off" data-mode="online" disabled>
            <strong>MATA-MATA</strong>
            <small>Online · em breve</small>
          </button>
          <button class="bf-back" id="bf-back">VOLTAR</button>
        </div>
      </div>

      <div class="bf-view" id="bf-mapview">
        <div class="bf-mapview">
          <h2 style="margin:0;letter-spacing:2px">SELEÇÃO DE MAPA</h2>
          <p class="bf-sec">Escolha um modo e defina o mapa que será usado na próxima partida.</p>
          <div class="bf-mapbar"><label for="bf-map-mode">MODO</label><select id="bf-map-mode">
            <option value="sobrevivencia">SOBREVIVÊNCIA</option><option value="treino">TREINO DE TIRO</option>
            <option value="squad">SQUAD</option><option value="cs">CS</option><option value="zombies">ZUMBIS</option>
          </select></div>
          <div class="bf-mapchoices" id="bf-mapchoices"></div>
          <button class="bf-back" id="bf-map-back" style="margin-top:16px">VOLTAR</button>
        </div>
      </div>

      <div class="bf-view" id="bf-armory">
        <div class="bf-armory">
          <h2 style="margin:0;letter-spacing:2px">ARSENAL · MODELOS E ESTATÍSTICAS</h2>
          <p class="bf-sec">Arraste cada modelo para girá-lo. Valores básicos de cada equipamento.</p>
          <div class="bf-armory-grid" id="bf-armory-grid"></div>
          <button class="bf-back" id="bf-armory-back" style="margin-top:16px">VOLTAR</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);
  // Keep the menu hidden until login succeeds. If a later feature fails to
  // initialize, it must never leave a visible but non-interactive menu behind.
  root.style.display = 'none';

  // The Workshop owns three WebGL viewports and can build large map previews.
  // Create it only when requested, never during login/menu startup.
  let workshop = null;
  const openWorkshop = () => {
    root.style.display = 'none';
    try {
      if (!workshop) {
        workshop = createWorkshop({
          THREE,
          getMapPreviewGroup,
          onClose: () => { root.style.display = 'flex'; showView('home'); }
        });
      }
      workshop.show();
    } catch (error) {
      console.error('Developer Studio initialization failed:', error);
      root.style.display = 'flex';
      showView('home');
      let notice = root.querySelector('#bf-workshop-error');
      if (!notice) {
        notice = document.createElement('p');
        notice.id = 'bf-workshop-error';
        notice.style.cssText = 'position:absolute;left:50%;bottom:12px;transform:translateX(-50%);max-width:90%;padding:8px 12px;border-radius:6px;background:#702d2d;color:white;font:700 12px system-ui;z-index:5;';
        root.appendChild(notice);
      }
      notice.textContent = `Developer Studio não pôde ser iniciado: ${error?.message || error}`;
    }
  };

  const home = root.querySelector('#bf-home');
  const modes = root.querySelector('#bf-modes');
  const mapView = root.querySelector('#bf-mapview');
  const armory = root.querySelector('#bf-armory');
  const mapMode = root.querySelector('#bf-map-mode');
  const mapChoices = root.querySelector('#bf-mapchoices');
  const MAPS = {
    sobrevivencia: [['cidade','Cidade','Arena principal do jogo, contem predios altos, favelas e arvores'],['dev','Training Room','Arena de treinamento, contem linhas de tiro']],
    treino: [['dev','Training Room','Arena de treinamento, contem linhas de tiro'],['city_range','Cidade','Arena principal do jogo, contem predios altos, favelas e arvores']],
    squad: [['squad','Floresta','No meio de uma floresta aleatoria']],
    cs: [['poeira','Poeira','Rotas e dois bombsites'],['estacao','Estação','Vagões e corredores'],['usina','Usina','Centro compacto e vertical']],
    zombies: [['warehouse','Armazém','Armazém fechado com corredores de entrada, barricadas e dois pisos'],['barn','Celeiro','Celeiro rural fechado, com mezanino, feno e quatro entradas barricadas']]
  };
  const selectedMaps = { sobrevivencia:'cidade', treino:'dev', squad:'squad', cs:'poeira', zombies:'warehouse' };
  try { Object.assign(selectedMaps, JSON.parse(localStorage.getItem('blockfire-maps') || '{}')); } catch (err) {}
  if (selectedMaps.zombies === 'skyline') selectedMaps.zombies = 'barn';
  for (const [mapModeName, choices] of Object.entries(MAPS)) {
    if (!choices.some(([id]) => id === selectedMaps[mapModeName])) {
      selectedMaps[mapModeName] = choices[0]?.[0];
    }
  }

  const armoryGrid = root.querySelector('#bf-armory-grid');
  const PREVIEW_INDEX = { pistol:0, rifle:1, shotgun:2, he:3, smg:4, sniper:5, molotov:6, flash:7, smoke:8, raygun:9, doublebarrel:10, lefaucheux:11, fnfal:12, m59:13 };
  let armoryBuilt = false;
  let armoryRenderToken = 0;
  const buildArmory = () => {
    if (armoryBuilt) return;
    armoryBuilt = true;
    const previewJobs = [];
    for (const [title, kind, damage, magazine, range, reload, rate] of ARMORY_ITEMS) {
      const card = document.createElement('article');
      card.className = 'bf-weapon-card';
      const preview = document.createElement('canvas');
      preview.setAttribute('aria-label', `Modelo rotacionável: ${title}`);
      preview.width = 320;
      preview.height = 140;
      const heading = document.createElement('h3');
      heading.textContent = title;
      const stats = document.createElement('div');
      stats.className = 'bf-weapon-stats';
      const grenadeStats = {
        he: [['DANO EM ÁREA', damage], ['RAIO DA EXPLOSÃO', range], ['CARGAS', magazine], ['TEMPO DE RECARGA', rate], ['REPOSIÇÃO', reload]],
        molotov: [['DANO POR SEGUNDO', damage], ['RAIO DE FOGO', range], ['FRASCOS', magazine], ['TEMPO DE IGNIÇÃO', rate], ['DURAÇÃO', reload]],
        flash: [['EFEITO', damage], ['RAIO DO CLARÃO', range], ['UNIDADES', magazine], ['TEMPO DO FUSÍVEL', rate], ['REPOSIÇÃO', reload]],
        smoke: [['COBERTURA', damage], ['RAIO DA FUMAÇA', range], ['UNIDADES', magazine], ['TEMPO DO FUSÍVEL', rate], ['DURAÇÃO', reload]]
      };
      const values = grenadeStats[kind] || [['DANO',damage],['CARREGADOR',magazine],['ALCANCE',range],['RECARGA',reload],['INTERVALO',rate]];
      for (const [label, value] of values) {
        const item = document.createElement('span');
        item.innerHTML = `<b>${label}</b><br>${value}`;
        stats.appendChild(item);
      }
      card.append(heading, preview, stats);
      armoryGrid.appendChild(card);
      previewJobs.push({ preview, index: PREVIEW_INDEX[kind], title });
    }

    // Render one 2D weapon preview per frame. This keeps menu input responsive,
    // especially on low-end Android devices where the software depth pass is costly.
    const token = ++armoryRenderToken;
    let cursor = 0;
    const renderNext = () => {
      if (token !== armoryRenderToken || cursor >= previewJobs.length) return;
      const job = previewJobs[cursor++];
      try {
        const model = createWeaponPreviewModel(THREE, job.index);
        mountRotatablePreview(job.preview, model, THREE);
      } catch (error) {
        console.warn(`Weapon preview failed (${job.title}):`, error);
        const ctx = job.preview.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0c151b'; ctx.fillRect(0, 0, job.preview.width, job.preview.height);
          ctx.fillStyle = '#d7e0e4'; ctx.font = '12px system-ui'; ctx.fillText('Preview unavailable', 12, 24);
        }
      }
      if (cursor < previewJobs.length) requestAnimationFrame(renderNext);
    };
    requestAnimationFrame(renderNext);
  };

  const nameInput = root.querySelector('#bf-name');
  const initial = root.querySelector('#bf-initial');
  const savedName = readName() || 'JOGADOR';
  nameInput.value = savedName;
  initial.textContent = savedName.charAt(0).toUpperCase();

  nameInput.addEventListener('input', () => {
    const name = nameInput.value.trim() || 'JOGADOR';
    initial.textContent = name.charAt(0).toUpperCase();
    try {
      localStorage.setItem(NAME_KEY, nameInput.value.trim());
    } catch (err) {
      // Sem armazenamento, o nome vale só nesta sessão
    }
  });

  const refreshStats = () => {
    const s = loadStats();
    root.querySelector('#bf-kills').textContent = s.kills;
    root.querySelector('#bf-best').textContent = s.best;
    root.querySelector('#bf-games').textContent = s.games;
    const zombieKills = root.querySelector('#bf-zombie-kills'); if (zombieKills) zombieKills.textContent = s.zombieKills || 0;
    const zombieWave = root.querySelector('#bf-zombie-best-wave'); if (zombieWave) zombieWave.textContent = s.zombieBestWave || 0;
    const zombieGames = root.querySelector('#bf-zombie-games'); if (zombieGames) zombieGames.textContent = s.zombieGames || 0;
  };

  const showView = (view) => {
    home.classList.toggle('on', view === 'home');
    modes.classList.toggle('on', view === 'modes');
    mapView.classList.toggle('on', view === 'maps');
    armory.classList.toggle('on', view === 'armory');
  };
  const refreshMapChoices = () => {
    const mode = mapMode.value;
    mapChoices.innerHTML = '';
    for (const [id, title, desc] of (MAPS[mode] || [])) {
      const btn = document.createElement('button');
      btn.className = 'bf-mapchoice' + (selectedMaps[mode] === id ? ' on' : '');
      btn.innerHTML = `<strong>${title}</strong><small>${desc}</small>`;
      btn.addEventListener('click', () => {
        selectedMaps[mode] = id;
        try { localStorage.setItem('blockfire-maps', JSON.stringify(selectedMaps)); } catch (err) {}
        refreshMapChoices();
      });
      mapChoices.appendChild(btn);
    }
  };

  root.querySelector('#bf-play').addEventListener('click', () => showView('modes'));
  root.querySelector('#bf-back').addEventListener('click', () => showView('home'));
  root.querySelector('#bf-map').addEventListener('click', () => { mapMode.value = 'treino'; refreshMapChoices(); showView('maps'); });
  mapMode.addEventListener('change', refreshMapChoices);
  root.querySelector('#bf-map-back').addEventListener('click', () => showView('home'));
  root.querySelector('#bf-cfg').addEventListener('click', () => onSettings());
  root.querySelector('#bf-guns').addEventListener('click', () => { showView('armory'); buildArmory(); });
  root.querySelector('#bf-workshop').addEventListener('click', openWorkshop);
  root.querySelector('#bf-armory-back').addEventListener('click', () => showView('home'));

  // Dificuldade escolhida (inimigos e seu time), salva no navegador
  const DIF_KEY = 'blockfire-dif';
  let diff = { enemy: 'normal', team: 'normal' };
  try {
    diff = { ...diff, ...JSON.parse(localStorage.getItem(DIF_KEY) || '{}') };
  } catch (err) {
    // Sem armazenamento, volta ao normal
  }

  const refreshDiff = () => {
    for (const b of modes.querySelectorAll('.bf-dif')) {
      b.classList.toggle('on', diff[b.dataset.k] === b.dataset.v);
    }
  };
  for (const b of modes.querySelectorAll('.bf-dif')) {
    b.addEventListener('click', () => {
      diff[b.dataset.k] = b.dataset.v;
      try {
        localStorage.setItem(DIF_KEY, JSON.stringify(diff));
      } catch (err) {
        // Sem armazenamento, a escolha vale só nesta sessão
      }
      refreshDiff();
    });
  }
  refreshDiff();
  refreshMapChoices();

  for (const btn of modes.querySelectorAll('[data-mode]')) {
    if (btn.disabled) continue;
    btn.addEventListener('click', () => onPlay(btn.dataset.mode, { ...diff }, selectedMaps[btn.dataset.mode]));
  }

  refreshStats();

  return {
    show() {
      const savedName = readName();
      if (savedName) {
        nameInput.value = savedName;
        initial.textContent = savedName.charAt(0).toUpperCase();
      }
      refreshStats();
      showView('home');
      root.style.display = 'flex';
    },
    hide() {
      root.style.display = 'none';
    }
  };
}
