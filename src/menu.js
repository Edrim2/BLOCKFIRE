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
.bf-weapon-card b{color:#b7ff8a;}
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
          <h2 style="margin:0;letter-spacing:2px">ARSENAL · ARMAS E EQUIPAMENTOS</h2>
          <p class="bf-sec">Dano, manuseio, pontos fortes e recomendações táticas.</p>
          <div class="bf-armory-grid">
            <article class="bf-weapon-card"><h3>PISTOLA</h3><p><b>28 dano</b> · 15 balas · alcance 58 m · recarga 1,25 s · intervalo 0,23 s</p><p><b>Característica:</b> baixa dispersão inicial, mas perde precisão em movimento. A recarga inclui remoção do carregador e puxada do ferrolho.</p><p><b>Estratégia:</b> use tiros cadenciados a curta/média distância e mantenha a mira na altura do peito/cabeça.</p></article>
            <article class="bf-weapon-card"><h3>RIFLE</h3><p><b>29 dano</b> · 30 balas · alcance 105 m · recarga 2,45 s · intervalo 0,105 s</p><p><b>Característica:</b> bom alcance e recuo acumulado em rajadas longas; o carregador é animado durante a troca.</p><p><b>Estratégia:</b> faça rajadas curtas em médias/longas distâncias. Fique parado para reduzir a dispersão.</p></article>
            <article class="bf-weapon-card"><h3>ESPINGARDA</h3><p><b>8 projéteis × 12 dano</b> · 6 cartuchos · alcance 25 m · intervalo 0,82 s · recarga por cartucho 0,62 s</p><p><b>Característica:</b> dispersão ampla e recuo forte; pode completar a recarga com cartuchos individuais.</p><p><b>Estratégia:</b> aproxime-se antes de disparar, mantenha o alvo centralizado e use cobertura enquanto recarrega.</p></article>
            <article class="bf-weapon-card"><h3>SMG</h3><p><b>21 dano</b> · 32 balas · alcance 58 m · recarga 2,05 s · intervalo 0,078 s · FOV ADS 66°</p><p><b>Característica:</b> cadência alta e óptica compacta; a dispersão aumenta bastante ao correr.</p><p><b>Estratégia:</b> explore mobilidade e flancos em ambientes fechados. Use rajadas controladas quando o alvo estiver distante.</p></article>
            <article class="bf-weapon-card"><h3>SNIPER</h3><p><b>45 sem mira · 100 com mira</b> · 5 balas · alcance 165 m · recarga 3,2 s · intervalo 1,55 s · FOV ADS 24°</p><p><b>Característica:</b> 100% de precisão ao mirar, forte recuo e animação de ferrolho após o disparo.</p><p><b>Estratégia:</b> escolha linhas de visão longas, dispare com calma e recue para cobertura enquanto o ferrolho/recarga é concluído.</p></article>
            <article class="bf-weapon-card"><h3>GRANADA HE</h3><p><b>Até 95 dano</b> · raio 6,5 m · fusível 1,4 s</p><p><b>Característica:</b> dano em área; a trajetória pode ser exibida ao equipar.</p><p><b>Estratégia:</b> lance para dentro de salas ou atrás de cobertura e evite detoná-la perto do próprio time.</p></article>
            <article class="bf-weapon-card"><h3>FLASHBANG</h3><p><b>Sem dano</b> · raio de efeito 15 m · fusível 1,15 s</p><p><b>Característica:</b> desorienta adversários sem causar dano direto.</p><p><b>Estratégia:</b> lance antes de invadir uma sala e entre enquanto o inimigo ainda está afetado.</p></article>
            <article class="bf-weapon-card"><h3>SMOKE</h3><p><b>Sem dano</b> · área de fumaça 5,5 m · fusível 1,1 s</p><p><b>Característica:</b> cria ocultação e corta linhas de visão.</p><p><b>Estratégia:</b> bloqueie corredores e rotas de sniper, ou cubra uma reposição de aliados.</p></article>
            <article class="bf-weapon-card"><h3>MOLOTOV</h3><p><b>16 dano por aplicação</b> · raio 4,2 m · fusível 1 s</p><p><b>Característica:</b> cria uma zona incendiária que pune quem atravessa o local.</p><p><b>Estratégia:</b> negue passagens estreitas, entradas e posições defensivas; force o adversário a mudar de rota.</p></article>
          </div>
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
    sobrevivencia: [['cidade','Cidade BLOCKFIRE','Mapa urbano principal'],['dev','DEV GRAYBOX','Arena fechada de testes com cobertura e linhas de tiro']],
    treino: [['dev','DEV GRAYBOX','Sala fechada de testes, alvos e geometrias cinza'],['city_range','Estande urbano','Área de treino na cidade']],
    squad: [['squad','Arena Squad','Mapa tático com zona, loot e aliados']],
    cs: [['poeira','Poeira','Rotas e dois bombsites'],['estacao','Estação','Vagões e corredores'],['usina','Usina','Centro compacto e vertical']],
    zombies: [['nacht','Nacht der Untoten','Bunker com janelas barricadas e armas na parede']]
  };
  const selectedMaps = { sobrevivencia:'cidade', treino:'dev', squad:'squad', cs:'poeira', zombies:'nacht' };
  try { Object.assign(selectedMaps, JSON.parse(localStorage.getItem('blockfire-maps') || '{}')); } catch (err) {}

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
