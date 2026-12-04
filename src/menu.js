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
.bf-grid{height:100%;display:grid;grid-template-columns:2fr 1fr 1fr;grid-template-rows:1fr 1fr;gap:12px;}
.bf-tile{border:0;border-radius:12px;color:#fff;text-align:left;padding:14px;cursor:pointer;
  font-family:inherit;display:flex;flex-direction:column;justify-content:flex-end;position:relative;overflow:hidden;}
.bf-tile small{font-size:12px;opacity:.8;letter-spacing:1px;margin-top:4px;}
.bf-tile strong{font-size:clamp(18px,3.4vw,30px);font-weight:900;letter-spacing:2px;}
.bf-play{grid-row:1 / span 2;background:linear-gradient(135deg,#2fa35a,#1b6b3b);}
.bf-play strong{font-size:clamp(34px,7vw,64px);}
.bf-guns{background:linear-gradient(135deg,#c2662a,#7a3d18);}
.bf-zombies{background:linear-gradient(135deg,#557b45,#273a2b);}
.bf-cfg{background:linear-gradient(135deg,#4b5c69,#2a3640);}
.bf-map{background:linear-gradient(135deg,#3f6fa8,#24466e);grid-column:2 / span 2;}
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
  .bf-map{grid-column:1 / span 2;}
  .bf-modes{grid-template-columns:1fr;}
  .bf-back{grid-column:auto;}
}
`;

function drawWeaponPreview(canvas, kind, yaw = 0) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width = 480;
  const h = canvas.height = 210;
  ctx.clearRect(0, 0, w, h);
  const shapes = [];
  const box = (x, y, z, sx, sy, sz, color, shade = 0.78) => {
    const x0=x-sx/2, x1=x+sx/2, y0=y-sy/2, y1=y+sy/2, z0=z-sz/2, z1=z+sz/2;
    const v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
    const f=[[0,1,2,3,0.8],[4,7,6,5,1.0],[0,4,5,1,0.65],[3,2,6,7,0.9],[0,3,7,4,0.7],[1,5,6,2,0.75]];
    f.forEach(face=>shapes.push({v:face.slice(0,4).map(i=>v[i]),color,shade:face[4]*shade}));
  };
  const cylinderX = (x,y,z,length,radius,color,sides=10) => {
    const a=[],b=[];
    for(let i=0;i<sides;i++){const ang=i*Math.PI*2/sides; a.push([x-length/2,y+Math.cos(ang)*radius,z+Math.sin(ang)*radius]);b.push([x+length/2,y+Math.cos(ang)*radius,z+Math.sin(ang)*radius]);}
    for(let i=0;i<sides;i++) shapes.push({v:[a[i],a[(i+1)%sides],b[(i+1)%sides],b[i]],color,shade:0.76+i%2*0.12});
    shapes.push({v:a,color,shade:0.62},{v:b,color,shade:1});
  };
  const dark='#20272b', metal='#657078', black='#131a1e', wood='#755539', olive='#46513a', rubber='#343a3e';
  if(kind==='pistol'){
    box(0,0.05,0,0.85,0.20,0.23,metal); box(-0.05,-0.20,0.01,0.25,0.48,0.21,rubber); box(0.32,0.16,0,0.12,0.06,0.24,dark); cylinderX(0.58,0.06,0,0.32,0.07,black,8);
  } else if(kind==='rifle'){
    box(-0.63,0.02,0,0.63,0.28,0.30,wood); box(0.02,0.03,0,0.95,0.30,0.34,olive); box(0.82,0.08,0,0.80,0.10,0.14,dark); cylinderX(1.18,0.08,0,0.46,0.055,metal,10); box(-0.08,-0.30,0,0.28,0.53,0.22,black); box(0.16,0.28,0,0.75,0.07,0.20,dark); box(0.15,0.39,0,0.50,0.07,0.13,metal); box(-0.42,-0.24,0,0.28,0.08,0.28,black);
  } else if(kind==='shotgun'){
    box(-0.67,0.03,0,0.65,0.27,0.30,wood); box(0.02,0.04,0,0.76,0.28,0.32,dark); cylinderX(0.90,0.08,-0.08,0.82,0.06,metal,8); cylinderX(0.90,0.08,0.08,0.82,0.06,metal,8); box(0.40,-0.18,0,0.45,0.18,0.29,wood); box(-0.03,-0.27,0,0.22,0.42,0.24,rubber);
  } else if(kind==='smg'){
    box(-0.52,0.02,0,0.48,0.24,0.27,rubber); box(0.04,0.04,0,0.75,0.29,0.33,black); cylinderX(0.83,0.06,0,0.54,0.055,metal,8); box(-0.03,-0.30,0.02,0.20,0.43,0.20,metal); box(0.12,0.29,0,0.38,0.12,0.22,dark); cylinderX(0.12,0.32,0,0.34,0.055,metal,10);
  } else if(kind==='sniper' || kind==='m59'){
    box(-0.72,0.02,0,0.85,0.27,0.30,wood); box(0.02,0.06,0,0.90,0.26,0.34,olive); cylinderX(1.03,0.10,0,1.05,0.055,metal,10); cylinderX(0.10,0.36,0,0.64,0.11,black,12); cylinderX(0.10,0.36,0,0.72,0.045,metal,10); box(0.10,0.23,-0.04,0.08,0.22,0.08,metal); box(0.10,0.23,0.04,0.08,0.22,0.08,metal); box(0.25,-0.20,0,0.16,0.40,0.22,rubber); box(0.70,-0.17,0,0.08,0.25,0.12,metal);
  } else if(kind==='raygun') {
    box(-0.34,0.02,0,0.55,0.25,0.31,olive); box(0.05,0.10,0,0.72,0.32,0.38,'#397c57'); cylinderX(0.53,0.12,0,0.5,0.14,'#76e0a0',9); box(-0.05,-0.25,0,0.23,0.38,0.25,black); box(0.03,0.32,0,0.42,0.08,0.16,metal);
  } else if(kind==='doublebarrel') {
    box(-0.7,0,0,0.62,0.26,0.3,wood); box(0,0.02,0,0.55,0.26,0.3,dark); cylinderX(0.85,0.09,-0.09,0.95,0.065,metal,8); cylinderX(0.85,0.09,0.09,0.95,0.065,metal,8); box(0.12,-0.25,0,0.22,0.42,0.23,rubber); box(-0.24,-0.14,0,0.35,0.16,0.31,wood);
  } else if(kind==='lefaucheux') {
    box(0.18,0.06,0,0.52,0.19,0.22,metal); cylinderX(0.52,0.08,0,0.38,0.055,black,8); box(-0.23,-0.16,0,0.22,0.43,0.18,wood); cylinderX(0.0,0.18,0,0.16,0.11,metal,10); box(-0.02,0.32,0,0.28,0.05,0.08,dark);
  } else if(kind==='fnfal') {
    box(-0.67,0.02,0,0.68,0.29,0.28,wood); box(0.02,0.04,0,0.85,0.29,0.34,olive); cylinderX(1.05,0.09,0,0.9,0.055,metal,10); box(-0.1,-0.28,0,0.22,0.48,0.22,black); box(0.06,0.29,0,0.66,0.07,0.16,dark); box(0.18,-0.25,0,0.18,0.39,0.2,wood);
  } else {
    cylinderX(0,0,0,0.52,0.18,kind==='molotov'?'#8a4d2d':kind==='flash'?'#c8cdd0':'#59634b',12); box(-0.26,0,0,0.14,0.25,0.23,black); box(0.02,0.22,0,0.22,0.09,0.15,metal);
  }
  const rotate=(p)=>{const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(-0.16),sx=Math.sin(-0.16);const x=p[0]*cy-p[2]*sy,z=p[0]*sy+p[2]*cy;return [x,p[1]*cx-z*sx,p[1]*sx+z*cx];};
  const faces=shapes.map(shape=>{const v=shape.v.map(rotate);return {v,color:shape.color,shade:shape.shade,depth:v.reduce((a,p)=>a+p[2],0)/v.length};}).sort((a,b)=>a.depth-b.depth);
  ctx.fillStyle='#0c151b';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#25343d';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(18,166);ctx.lineTo(462,166);ctx.stroke();
  const previewZoom = ['he','molotov','flash','smoke'].includes(kind) ? 2.5 : 1.25;
  for(const face of faces){const pts=face.v.map(([x,y,z])=>[240+x*280*previewZoom/(z+3.4),105-y*280*previewZoom/(z+3.4)]);ctx.beginPath();ctx.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)ctx.lineTo(...pts[i]);ctx.closePath();const hex=face.color.startsWith('#')?face.color:'#46513a';ctx.fillStyle=hex;ctx.globalAlpha=Math.max(.3,Math.min(1,face.shade));ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle='#0a1014';ctx.lineWidth=1;ctx.stroke();}
  ctx.fillStyle='#b7c5cb';ctx.font='11px system-ui';ctx.fillText('ARRASTE PARA GIRAR',14,18);
}

function mountRotatablePreview(canvas, kind) {
  let yaw = -0.55, dragging = false, lastX = 0;
  const draw = () => drawWeaponPreview(canvas, kind, yaw);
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

export function createMenu({ onPlay, onSettings }) {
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
    zombies: [['warehouse','Armazém','Armazém fechado com corredores de entrada, barricadas e dois pisos'],['skyline','Arranha-céu','Cobertura de um prédio alto, com escadarias, plataformas e rotas verticais']]
  };
  const selectedMaps = { sobrevivencia:'cidade', treino:'dev', squad:'squad', cs:'poeira', zombies:'warehouse' };
  try { Object.assign(selectedMaps, JSON.parse(localStorage.getItem('blockfire-maps') || '{}')); } catch (err) {}
  for (const [mapModeName, choices] of Object.entries(MAPS)) {
    if (!choices.some(([id]) => id === selectedMaps[mapModeName])) {
      selectedMaps[mapModeName] = choices[0]?.[0];
    }
  }

  const armoryGrid = root.querySelector('#bf-armory-grid');
  for (const [title, kind, damage, magazine, range, reload, rate] of ARMORY_ITEMS) {
    const card = document.createElement('article');
    card.className = 'bf-weapon-card';
    const preview = document.createElement('canvas');
    preview.setAttribute('aria-label', `Modelo rotacionável: ${title}`);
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
    mountRotatablePreview(preview, kind);
  }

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
  root.querySelector('#bf-guns').addEventListener('click', () => showView('armory'));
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
