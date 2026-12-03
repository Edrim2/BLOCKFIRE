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
    return { kills: 0, best: 0, games: 0, ...JSON.parse(localStorage.getItem(STATS_KEY) || '{}') };
  } catch (err) {
    return { kills: 0, best: 0, games: 0 };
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
.bf-map{background:linear-gradient(135deg,#3f6fa8,#24466e);grid-column:2 / span 2;cursor:default;}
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

      <div class="bf-view on" id="bf-home">
        <div class="bf-grid">
          <button class="bf-tile bf-play" id="bf-play"><strong>JOGAR</strong><small>Escolher modo de jogo</small></button>
          <button class="bf-tile bf-guns" id="bf-guns"><strong>ARMAS</strong><small>Pistola · Rifle · Espingarda</small></button>
          <button class="bf-tile bf-cfg" id="bf-cfg"><strong>CONFIG</strong><small>Sensibilidade, gráficos, visão</small></button>
          <div class="bf-tile bf-map">
            <strong>MAPA</strong>
            <small>400 × 400 · prédios com interior · favela · posto de gasolina</small>
          </div>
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
    </div>`;
  document.body.appendChild(root);

  const home = root.querySelector('#bf-home');
  const modes = root.querySelector('#bf-modes');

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
  };

  const showView = (view) => {
    home.classList.toggle('on', view === 'home');
    modes.classList.toggle('on', view === 'modes');
  };

  root.querySelector('#bf-play').addEventListener('click', () => showView('modes'));
  root.querySelector('#bf-back').addEventListener('click', () => showView('home'));
  root.querySelector('#bf-cfg').addEventListener('click', () => onSettings());
  root.querySelector('#bf-guns').addEventListener('click', () => {
    alert('PISTOLA: semiautomática, 12 balas, 40 de dano.\nRIFLE: automática (segure ATIRAR), 30 balas, 25 de dano.\nESPINGARDA: 6 projéteis, alcance curto, 22 de dano cada.\nTiro na cabeça dá dano dobrado.');
  });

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

  for (const btn of modes.querySelectorAll('[data-mode]')) {
    if (btn.disabled) continue;
    btn.addEventListener('click', () => onPlay(btn.dataset.mode, { ...diff }));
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
