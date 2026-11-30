
const STATS_KEY = 'blockfire-stats';
const NAME_KEY = 'blockfire-name';

export function loadStats() {
  try {
    return JSON.parse(localStorage.getItem(STATS_KEY)) || {
      matches: 0,
      kills: 0
    };
  } catch {
    return { matches: 0, kills: 0 };
  }
}

export function recordGame(kills = 0) {
  const stats = loadStats();

  stats.matches++;
  stats.kills += kills;

  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

export function createMenu({ onPlay, onSettings }) {
  const root = document.createElement('div');

  root.id = 'main-menu';

  Object.assign(root.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '1000',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #080d17, #111d2d)',
    color: '#fff',
    fontFamily: 'Arial, sans-serif'
  });

  root.innerHTML = `
    <div class="bf-panel">
      <div class="bf-logo">BLOCK<span>FIRE</span></div>
      <div class="bf-subtitle">URBAN COMBAT</div>

      <div class="bf-home">
        <div class="bf-profile">
          <span>OPERADOR</span>
          <input id="bf-name" maxlength="16" placeholder="Seu nome">
        </div>

        <button class="bf-primary" data-action="play">
          JOGAR
        </button>

        <button data-action="settings">
          CONFIGURAÇÕES
        </button>

        <div class="bf-stat">
          <div>
            <small>PARTIDAS</small>
            <strong id="bf-matches">0</strong>
          </div>

          <div>
            <small>ABATES</small>
            <strong id="bf-kills">0</strong>
          </div>
        </div>
      </div>

      <div class="bf-modes" style="display:none">
        <div class="bf-heading">ESCOLHA SEU MODO</div>

        <button data-mode="sobrevivencia">
          <strong>SOBREVIVÊNCIA</strong>
          <small>Enfrente inimigos pela cidade</small>
        </button>

        <button data-mode="treino">
          <strong>TREINO DE TIRO</strong>
          <small>Pratique sua precisão</small>
        </button>

        <button data-mode="zumbi" class="bf-zombie">
          <strong>☣ MODO ZUMBI</strong>
          <small>Explore, procure suprimentos e sobreviva</small>
        </button>

        <button data-mode="online" disabled>
          <strong>MATA-MATA ONLINE</strong>
          <small>Em desenvolvimento</small>
        </button>

        <button data-action="back" class="bf-back">
          VOLTAR
        </button>
      </div>
    </div>
  `;

  const style = document.createElement('style');

  style.textContent = `
    #main-menu * {
      box-sizing: border-box;
    }

    .bf-panel {
      width: min(420px, 92vw);
      padding: 28px;
      border: 1px solid #34445b;
      border-radius: 16px;
      background: #101a29;
      box-shadow: 0 20px 70px #0009;
    }

    .bf-logo {
      text-align: center;
      font-size: 38px;
      font-weight: 1000;
      letter-spacing: 4px;
    }

    .bf-logo span {
      color: #ff9f1c;
    }

    .bf-subtitle {
      text-align: center;
      color: #8195ad;
      font-size: 10px;
      letter-spacing: 5px;
      margin: 5px 0 28px;
    }

    .bf-profile {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 18px;
      color: #9fb1c7;
      font-size: 11px;
      letter-spacing: 2px;
    }

    .bf-profile input {
      width: 100%;
      padding: 13px;
      border: 1px solid #34445b;
      border-radius: 7px;
      background: #0a1220;
      color: white;
      font-size: 15px;
    }

    #main-menu button {
      width: 100%;
      padding: 15px;
      margin: 6px 0;
      border: 1px solid #35465e;
      border-radius: 8px;
      background: #19283b;
      color: white;
      cursor: pointer;
      text-align: left;
      font-weight: bold;
    }

    #main-menu button:hover:not(:disabled) {
      border-color: #ff9f1c;
      background: #263951;
    }

    #main-menu .bf-primary {
      background: #ff9f1c;
      color: #171717;
      border: none;
      text-align: center;
      font-size: 17px;
      font-weight: 900;
    }

    .bf-stat {
      display: flex;
      justify-content: space-around;
      margin-top: 25px;
      padding-top: 18px;
      border-top: 1px solid #34445b;
    }

    .bf-stat div {
      display: flex;
      flex-direction: column;
      gap: 5px;
      text-align: center;
    }

    .bf-stat small {
      color: #8195ad;
      font-size: 10px;
    }

    .bf-stat strong {
      font-size: 22px;
      color: #ff9f1c;
    }

    .bf-heading {
      text-align: center;
      font-size: 14px;
      letter-spacing: 2px;
      margin: 8px 0 18px;
      color: #ffbd59;
    }

    .bf-modes button {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .bf-modes button small {
      color: #a5b4c7;
      font-weight: normal;
    }

    .bf-modes .bf-zombie {
      border-color: #9cbd60;
      background: #243522;
    }

    .bf-modes .bf-zombie:hover {
      background: #354b2b;
      border-color: #c4ec77;
    }

    .bf-modes button:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    #main-menu .bf-back {
      text-align: center;
      background: transparent;
    }
  `;

  document.head.appendChild(style);
  document.body.appendChild(root);

  const home = root.querySelector('.bf-home');
  const modes = root.querySelector('.bf-modes');
  const nameInput = root.querySelector('#bf-name');

  nameInput.value = localStorage.getItem(NAME_KEY) || '';

  const stats = loadStats();

  root.querySelector('#bf-matches').textContent = stats.matches;
  root.querySelector('#bf-kills').textContent = stats.kills;

  nameInput.addEventListener('input', () => {
    localStorage.setItem(NAME_KEY, nameInput.value);
  });

  root.addEventListener('click', event => {
    const button = event.target.closest('button');

    if (!button || button.disabled) return;

    if (button.dataset.action === 'play') {
      home.style.display = 'none';
      modes.style.display = 'block';
    }

    if (button.dataset.action === 'settings') {
      onSettings?.();
    }

    if (button.dataset.action === 'back') {
      modes.style.display = 'none';
      home.style.display = 'block';
    }

    if (button.dataset.mode) {
      onPlay?.(button.dataset.mode);
    }
  });

  return {
    show() {
      root.style.display = 'flex';
    },

    hide() {
      root.style.display = 'none';
    }
  };
}
