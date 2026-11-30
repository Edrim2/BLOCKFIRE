// Menu principal do BLOCKFIRE: perfil, estatísticas e botões grandes.
// Layout próprio, no estilo de jogo de tiro. Salva nome e estatísticas no navegador.

const STATS_KEY = 'blockfire-stats';
const NAME_KEY = 'blockfire-name';

export function loadStats() {
  try {
    return { kills: 0, best: 0, games: 0, ...JSON.parse(localStorage.getItem(STATS_KEY) || '{}') };
  } catch (err) {
    return { kills: 0, best: 0, games: 0 };
  }
}

// Soma uma partida que acabou de terminar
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
.bf-grid{flex:1;display:grid;grid-template-columns:2fr 1fr 1fr;grid-template-rows:1fr 1fr;gap:12px;min-width:0;}
.bf-tile{border:0;border-radius:12px;color:#fff;text-align:left;padding:14px;cursor:pointer;
  font-family:inherit;display:flex;flex-direction:column;justify-content:flex-end;position:relative;overflow:hidden;}
.bf-tile small{font-size:12px;opacity:.8;letter-spacing:1px;margin-top:4px;}
.bf-tile strong{font-size:clamp(18px,3.4vw,30px);font-weight:900;letter-spacing:2px;}
.bf-play{grid-row:1 / span 2;background:linear-gradient(135deg,#2fa35a,#1b6b3b);font-size:clamp(28px,6vw,52px);}
.bf-play strong{font-size:clamp(34px,7vw,64px);}
.bf-guns{background:linear-gradient(135deg,#c2662a,#7a3d18);}
.bf-cfg{background:linear-gradient(135deg,#4b5c69,#2a3640);}
.bf-map{background:linear-gradient(135deg,#3f6fa8,#24466e);grid-column:2 / span 2;}
.bf-tile:active{transform:scale(.98);}
@media (max-width:700px){
  .bf-body{flex-direction:column;overflow:auto;}
  .bf-side{width:100%;flex-direction:row;}
  .bf-side .bf-card{flex:1;}
  .bf-grid{grid-template-columns:1fr 1fr;grid-template-rows:auto;}
  .bf-play{grid-column:1 / span 2;grid-row:auto;min-height:110px;}
  .bf-map{grid-column:1 / span 2;}
}
`;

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
        </div>
      </div>
      <div class="bf-grid">
        <button class="bf-tile bf-play" id="bf-play"><strong>JOGAR</strong><small>Cidade, favela e posto de gasolina</small></button>
        <button class="bf-tile bf-guns" id="bf-guns"><strong>ARMAS</strong><small>Pistola · Rifle · Espingarda</small></button>
        <button class="bf-tile bf-cfg" id="bf-cfg"><strong>CONFIG</strong><small>Sensibilidade, gráficos, visão</small></button>
        <div class="bf-tile bf-map" style="cursor:default">
          <strong>MAPA</strong>
          <small>400 × 400 · prédios com interior · favela · posto de gasolina</small>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);

  const nameInput = root.querySelector('#bf-name');
  const initial = root.querySelector('#bf-initial');
  const savedName = localStorage.getItem(NAME_KEY) || 'JOGADOR';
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
  };

  root.querySelector('#bf-play').addEventListener('click', () => onPlay());
  root.querySelector('#bf-cfg').addEventListener('click', () => onSettings());
  root.querySelector('#bf-guns').addEventListener('click', () => {
    alert('PISTOLA: semiautomática, 12 balas, 40 de dano.\nRIFLE: automática (segure), 30 balas, 25 de dano.\nESPINGARDA: 6 projéteis, alcance curto, 22 de dano cada.\nTiro na cabeça dá dano dobrado.');
  });

  refreshStats();

  return {
    show() {
      refreshStats();
      root.style.display = 'flex';
    },
    hide() {
      root.style.display = 'none';
    }
  };
}
