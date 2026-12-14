// Menu principal do BLOCKFIRE (edição de Natal): início, escolha de modo e estatísticas.
// Modos: sobrevivência (inimigos que voltam a nascer) e treino de tiro (alvos que reaparecem).
// Mata-mata online (Wi-Fi/LAN) abre a tela de sala quando o servidor está no ar.

import {
  SKINS, WEAPON_SKINS, ATTACHMENTS, ACCESSORIES, addXP, canPrestige, equipAccessory, equipSkin,
  equipWeaponSkin, equippedAccessories, equippedAttachments, grantWeaponSkinBonus,
  equippedSkin, equippedWeaponSkin, getProgress, prestigeUp, toggleAttachment
} from './progression.js';
import { claimMission, claimableCount, getMissions } from './missions.js';
import { claimTier, getSeasonPass, seasonClaimableCount } from './seasonpass.js';
import {
  ACHIEVEMENTS, getAchievements as getAchievementsList, syncAchievements, unlockedCount
} from './achievements.js';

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
.bf-level{font:800 12px system-ui,Arial,sans-serif;letter-spacing:1px;color:#ffc94d;margin-top:4px;}
.bf-xpbar{height:8px;border-radius:4px;background:#ffffff22;margin-top:5px;overflow:hidden;}
.bf-xpbar i{display:block;height:100%;background:#ffc94d;border-radius:4px;}
.bf-skins-open{margin-top:8px;border:0;border-radius:8px;padding:8px 10px;background:#c1272d;color:#fff;
  font:800 12px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;width:100%;}
.bf-skins-panel{max-width:640px;margin:8px auto;display:flex;flex-direction:column;gap:12px;}
.bf-preview-wrap{position:relative;height:300px;border-radius:14px;overflow:hidden;
  border:2px solid #ffc94d66;background:radial-gradient(circle at 50% 30%,#3d5a73 0%,#17242e 70%);}
.bf-preview-wrap canvas{position:absolute;inset:0;width:100%;height:100%;display:block;}
.bf-preview-name{position:absolute;left:12px;bottom:10px;font:900 16px system-ui,Arial,sans-serif;
  letter-spacing:2px;color:#ffc94d;text-shadow:0 2px 6px #000;pointer-events:none;}
.bf-skins-panel h3{margin:0;font-size:20px;letter-spacing:2px;}
.bf-skins-panel p{margin:0;font-size:13px;line-height:1.5;opacity:.9;}
.bf-skins-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;}
.bf-skin-card{border:2px solid #ffffff33;border-radius:12px;padding:10px;background:#0b1218cc;color:#fff;
  font-family:inherit;cursor:pointer;text-align:left;display:flex;flex-direction:column;gap:8px;}
.bf-skin-card.on{border-color:#ffc94d;}
.bf-skin-card.locked{opacity:.55;cursor:not-allowed;}
.bf-skin-preview{height:54px;border-radius:8px;overflow:hidden;display:flex;flex-direction:column;}
.bf-skin-preview i{display:block;flex:1;}
.bf-skin-name{font:900 14px system-ui,Arial,sans-serif;letter-spacing:1px;}
.bf-skin-req{font:700 11px system-ui,Arial,sans-serif;letter-spacing:1px;color:#ffd98a;}
.bf-view{flex:1;min-width:0;display:none;overflow:auto;-webkit-overflow-scrolling:touch;}
.bf-view.on{display:block;}
.bf-grid{height:100%;display:grid;grid-template-columns:2fr 1fr 1fr;grid-template-rows:1fr 1fr;gap:12px;}
.bf-tile{border:0;border-radius:12px;color:#fff;text-align:left;padding:14px;cursor:pointer;
  font-family:inherit;display:flex;flex-direction:column;justify-content:flex-end;position:relative;overflow:hidden;}
.bf-tile small{font-size:12px;opacity:.8;letter-spacing:1px;margin-top:4px;}
.bf-tile strong{font-size:clamp(18px,3.4vw,30px);font-weight:900;letter-spacing:2px;}
.bf-play{grid-row:1 / span 2;background:linear-gradient(135deg,#2fa35a,#1b6b3b);}
.bf-play strong{font-size:clamp(34px,7vw,64px);}
.bf-guns{background:linear-gradient(135deg,#c2662a,#7a3d18);}
.bf-cfg{background:linear-gradient(135deg,#4b5c69,#2a3640);}
.bf-map{background:linear-gradient(135deg,#3f6fa8,#24466e);}
.bf-tile:active{transform:scale(.98);}
.bf-sec{font-size:13px;letter-spacing:2px;opacity:.7;margin:0 0 10px;}
.bf-dif-row{display:flex;gap:8px;align-items:center;margin-bottom:8px;font:700 12px system-ui,Arial,sans-serif;letter-spacing:1px;}
.bf-dif{padding:8px 12px;border:0;border-radius:8px;background:#ffffff1a;color:#fff;font:800 12px system-ui,Arial,sans-serif;cursor:pointer;}
.bf-dif.on{background:#ff9f1c;color:#1c1c1c;}
.bf-dif-row span{width:90px;opacity:.8;flex-shrink:0;}
.bf-online{background:linear-gradient(135deg,#d63b3b,#8c1d2b);border:2px solid #ffc94d;}
.bf-modes{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;height:100%;align-content:start;}
.bf-mode{min-height:150px;}
.bf-back{grid-column:1 / span 4;border:0;border-radius:10px;padding:12px;background:#ffffff1a;color:#fff;
  font:800 14px system-ui,Arial,sans-serif;letter-spacing:2px;cursor:pointer;}
.bf-net-panel{max-width:560px;margin:8px auto;display:flex;flex-direction:column;gap:10px;}
.bf-net-panel h3{margin:0;font-size:20px;letter-spacing:2px;}
.bf-net-panel p{margin:0;font-size:13px;line-height:1.5;opacity:.9;}
.bf-net-btn{border:0;border-radius:10px;padding:14px;background:#c1272d;color:#fff;
  font:900 15px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;}
.bf-net-btn.alt{background:#1e7a46;}
.bf-net-btn:active{transform:scale(.98);}
.bf-net-input{width:100%;padding:12px;border-radius:10px;border:2px solid #ffffff44;
  background:#0b1218cc;color:#fff;font:800 16px system-ui,Arial,sans-serif;text-transform:uppercase;}
.bf-net-input:focus{outline:none;border-color:#ffc94d;}
.bf-net-code{font-size:34px;font-weight:900;letter-spacing:8px;text-align:center;color:#ffc94d;
  background:#0b1218cc;border:2px dashed #ffc94d;border-radius:10px;padding:10px;}
.bf-net-status{font-size:13px;min-height:38px;color:#ffd98a;line-height:1.45;white-space:pre-line;}
.bf-net-label{font:800 12px system-ui,Arial,sans-serif;letter-spacing:1px;color:#ffc94d;}
.bf-net-choices{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.bf-net-choice{border:2px solid #ffffff44;border-radius:12px;padding:14px;background:#0b1218cc;color:#fff;
  font:900 15px system-ui,Arial,sans-serif;letter-spacing:1px;cursor:pointer;text-align:left;
  display:flex;flex-direction:column;gap:4px;}
.bf-net-choice small{font:600 11px system-ui,Arial,sans-serif;opacity:.75;letter-spacing:.5px;}
.bf-net-choice.on{background:#ffc94d;color:#1c1c1c;border-color:#ffc94d;}
.bf-net-sub{display:flex;flex-direction:column;gap:10px;}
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

// Função auxiliar para mostrar/esconder visualizações
const showView = (view, root) => {
  const home = root.querySelector('#bf-home');
  const modes = root.querySelector('#bf-modes');
  const onlineView = root.querySelector('#bf-online-view');
  const skinsView = root.querySelector('#bf-skins-view');
  const missionsView = root.querySelector('#bf-missions-view');
  const achView = root.querySelector('#bf-ach-view');
  if (home) home.classList.toggle('on', view === 'home');
  if (modes) modes.classList.toggle('on', view === 'modes');
  if (onlineView) onlineView.classList.toggle('on', view === 'online');
  if (skinsView) skinsView.classList.toggle('on', view === 'skins');
  if (missionsView) missionsView.classList.toggle('on', view === 'missions');
  if (achView) achView.classList.toggle('on', view === 'ach');
};

export function createMenu({ onPlay, onSettings, onOnline, onSkinChange, onWeaponSkinChange, onAttachmentsChange, onSkinPreview }) {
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
          <div style="flex:1;min-width:0;">
            <input class="bf-name" id="bf-name" maxlength="14" placeholder="Seu nome">
            <div class="bf-level" id="bf-level">Nível 1 · Recruta</div>
            <div class="bf-xpbar"><i id="bf-xpfill" style="width:0%"></i></div>
            <button class="bf-skins-open" id="bf-skins-btn" type="button">PERSONAGEM / SKINS</button>
            <button class="bf-skins-open" id="bf-missions-btn" type="button" style="background:#1e7a46;margin-top:6px;">🎯 MISSÕES</button>
            <button class="bf-skins-open" id="bf-ach-btn" type="button" style="background:#8a6d1c;margin-top:6px;">🏆 CONQUISTAS</button>
            <button class="bf-skins-open" id="bf-prestige-btn" type="button" style="background:#5b2ee5;margin-top:6px;display:none;">🌟 PRESTÍGIO</button>
          </div>
        </div>
        <div class="bf-card">
          <div class="bf-stat"><span>Abates totais</span><b id="bf-kills">0</b></div>
          <div class="bf-stat"><span>Melhor partida</span><b id="bf-best">0</b></div>
          <div class="bf-stat"><span>Partidas</span><b id="bf-games">0</b></div>
          <button class="bf-skins-open" id="bf-quick" type="button" style="background:#1e7a46;margin-top:10px;">▶ JOGAR RÁPIDO</button>
        </div>
      </div>

      <div class="bf-view on" id="bf-home">
        <div class="bf-grid">
          <button class="bf-tile bf-play" id="bf-play"><strong>JOGAR</strong><small>Escolher modo de jogo</small></button>
          <button class="bf-tile bf-guns" id="bf-guns"><strong>ARMAS</strong><small>Pistola · Rifle · Espingarda</small></button>
          <button class="bf-tile bf-cfg" id="bf-cfg"><strong>CONFIG</strong><small>Sensibilidade, gráficos, visão</small></button>
          <button class="bf-tile bf-guns" id="bf-mod-arma"><strong>MODIFICAR ARMA</strong><small>Pintura · acessórios · arsenal</small></button>
          <button class="bf-tile bf-map" id="bf-mapa-btn">
            <strong>MAPA</strong>
            <small>400 × 400 · prédios com interior · favela · posto de gasolina</small>
          </button>
        </div>
      </div>

      <div class="bf-view" id="bf-modes">
        <div class="bf-modes">
          <p class="bf-sec" style="grid-column:1 / span 3;margin:0">ESCOLHA O MODO</p>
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
            <div class="bf-dif-row" style="flex-wrap:wrap;"><span>MAPA DO CS</span>
              <button class="bf-dif" data-k="csMap" data-v="auto">ALEATÓRIO</button>
              <button class="bf-dif" data-k="csMap" data-v="poeira">POEIRA</button>
              <button class="bf-dif" data-k="csMap" data-v="estacao">ESTAÇÃO</button>
              <button class="bf-dif" data-k="csMap" data-v="usina">USINA</button>
              <button class="bf-dif" data-k="csMap" data-v="neve">NEVE ❄</button>
              <button class="bf-dif" data-k="csMap" data-v="porto">PORTO</button>
            </div>
            <div class="bf-dif-row" style="flex-wrap:wrap;"><span>ARENA (outros modos)</span>
              <button class="bf-dif" data-k="arena" data-v="cidade">CIDADE</button>
              <button class="bf-dif" data-k="arena" data-v="poeira">POEIRA</button>
              <button class="bf-dif" data-k="arena" data-v="estacao">ESTAÇÃO</button>
              <button class="bf-dif" data-k="arena" data-v="usina">USINA</button>
              <button class="bf-dif" data-k="arena" data-v="neve">NEVE ❄</button>
              <button class="bf-dif" data-k="arena" data-v="porto">PORTO</button>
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
          <button class="bf-tile bf-mode bf-online" data-mode="online">
            <strong>MATA-MATA ONLINE</strong>
            <small>Wi-Fi local · até 8 jogadores · crie ou entre numa sala com código</small>
          </button>
          <button class="bf-tile bf-mode bf-guns" data-mode="zombies">
            <strong>ZUMBIS 🧟</strong>
            <small>Hordas sem fim na cidade. Sobreviva o máximo que der.</small>
          </button>
          <button class="bf-tile bf-mode bf-cfg" data-mode="sniper">
            <strong>SNIPER 🎯</strong>
            <small>Só a sniper, um tiro por vez. Longa distância, poucos abates.</small>
          </button>
          <button class="bf-tile bf-mode bf-guns" data-mode="br">
            <strong>BATTLE ROYALE 🏆</strong>
            <small>20 vivos, loot pela cidade e zona fechando. Último de pé vence.</small>
          </button>
          <button class="bf-tile bf-mode bf-map" data-mode="domination">
            <strong>DOMINAÇÃO 🚩</strong>
            <small>Capture e segure os pontos A, B e C com seu time. Primeiro a 100 vence.</small>
          </button>
          <button class="bf-tile bf-mode bf-cfg" data-mode="teamdm">
            <strong>EQUIPES 4×5 ⚔️</strong>
            <small>Você + 3 aliados contra 5 inimigos. Primeiro time a 20 abates vence.</small>
          </button>
          <button class="bf-tile bf-mode bf-guns" data-mode="guerra">
            <strong>GUERRA 🪖</strong>
            <small>Times com carros metralhados, caças, bombas e ataque aéreo. Primeiro a 30 vence.</small>
          </button>
          <button class="bf-back" id="bf-back">VOLTAR</button>
        </div>
      </div>

      <div class="bf-view" id="bf-online-view">
        <div class="bf-net-panel">
          <h3>MATA-MATA ONLINE</h3>
          <p>Escolha <b>como</b> vocês vão se conectar:</p>
          <div class="bf-net-choices">
            <button class="bf-net-choice on" id="bf-choice-lan" type="button">
              1 · MESMO WI-FI<small>todos na mesma rede, sem internet</small>
            </button>
            <button class="bf-net-choice" id="bf-choice-wan" type="button">
              2 · WI-FIS DIFERENTES<small>cada um na sua internet</small>
            </button>
          </div>

          <div class="bf-net-label">CONFIG DA SALA (só quem cria)</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
            <select id="bf-room-mode" class="bf-net-input" style="flex:1 1 100%;text-transform:none;">
              <option value="ffa" selected>Mata-mata (todos contra todos)</option>
              <option value="tdm">Equipes (A × B, sem fogo amigo)</option>
              <option value="dom">Equipes com pontos (CS)</option>
            </select>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <select id="bf-room-mins" class="bf-net-input" style="flex:1;text-transform:none;min-width:100px;">
              <option value="180000">3 min</option>
              <option value="300000" selected>5 min</option>
              <option value="600000">10 min</option>
            </select>
            <select id="bf-room-kills" class="bf-net-input" style="flex:1;text-transform:none;min-width:100px;">
              <option value="10">10 abates</option>
              <option value="15" selected>15 abates</option>
              <option value="25">25 abates</option>
            </select>
            <select id="bf-room-bots" class="bf-net-input" style="flex:1;text-transform:none;min-width:100px;">
              <option value="0">Sem bots</option>
              <option value="2">2 no total</option>
              <option value="4" selected>4 no total</option>
              <option value="8">Sala cheia (8)</option>
            </select>
          </div>

          <div class="bf-net-sub" id="bf-lan-panel">
            <p>Todo mundo precisa estar no <b>mesmo Wi-Fi</b>. O servidor roda com
            <b>npm run lan</b> em algum aparelho da rede; no APK, preencha o IP do host abaixo.</p>
            <div class="bf-net-label">IP:PORTA DO SERVIDOR</div>
            <input class="bf-net-input" id="bf-host-addr" maxlength="40"
              placeholder="Ex.: 192.168.18.7:8080 — obrigatório no APK"
              autocomplete="off" style="text-transform:none">
            <button class="bf-net-btn" id="bf-host-btn">CRIAR SALA NESTE WI-FI</button>
            <div class="bf-net-code" id="bf-room-code" style="display:none"></div>
            <div class="bf-net-label">OU ENTRAR COM O CÓDIGO DA SALA</div>
            <input class="bf-net-input" id="bf-join-code" maxlength="5" placeholder="CÓDIGO DA SALA"
              autocomplete="off" autocapitalize="characters">
            <button class="bf-net-btn alt" id="bf-join-btn">ENTRAR NESTE WI-FI</button>
          </div>

          <div class="bf-net-sub" id="bf-wan-panel" style="display:none">
            <p>Cada jogador fica na <b>sua própria internet</b> (Wi-Fi de casa, dados móveis...).
            Não precisa de IP: quem cria a sala vira o host e recebe um
            <b>código de 6 letras/números</b> para passar aos amigos.</p>
            <button class="bf-net-btn" id="bf-wan-host-btn" style="background:#2563eb">CRIAR SALA PELA INTERNET</button>
            <div class="bf-net-label">OU ENTRAR COM O CÓDIGO DE UMA SALA</div>
            <input class="bf-net-input" id="bf-wan-code" maxlength="6" placeholder="CÓDIGO DA SALA"
              autocomplete="off" autocapitalize="characters">
            <button class="bf-net-btn alt" id="bf-wan-join-btn" style="background:#1d4ed8">ENTRAR PELA INTERNET</button>
          </div>

          <div class="bf-net-label">MEUS AMIGOS (salvos neste aparelho)</div>
          <div style="display:flex;gap:6px;">
            <input class="bf-net-input" id="bf-friend-name" maxlength="14" placeholder="Nome do amigo"
              autocomplete="off" style="flex:1;text-transform:none;">
            <button class="bf-net-btn alt" id="bf-friend-add" type="button" style="padding:10px 12px;">SALVAR CÓDIGO DA TELA</button>
          </div>
          <div id="bf-friends-list"></div>

          <div class="bf-net-status" id="bf-online-status"></div>
          <button class="bf-back" id="bf-online-back">VOLTAR</button>
        </div>
      </div>

      <div class="bf-view" id="bf-skins-view">
        <div class="bf-skins-panel" style="max-width:860px;">
          <h3>PERSONAGEM — SKINS</h3>
          <div class="bf-preview-wrap">
            <canvas id="bf-preview-canvas"></canvas>
            <div class="bf-preview-name" id="bf-preview-name"></div>
          </div>
          <p>Ganhe XP jogando (abates e vitórias) para subir de nível e desbloquear
          novas roupas. Toque num cartão para ver o boneco vestindo — skin muda seu
          avatar no online e o detalhe da sua arma, sem vantagem de jogo: é visual.</p>
          <div class="bf-skins-grid" id="bf-skins-grid"></div>
          <h3>PINTURA DA ARMA</h3>
          <p>Cor nova para o corpo das suas armas (pistola, rifle, espingarda...),
          desbloqueável pelo nível.</p>
          <div class="bf-skins-grid" id="bf-ws-grid"></div>
          <h3>ACESSÓRIOS DA ARMA</h3>
          <p>Equipe vários ao mesmo tempo: eles deixam o tiro mais preciso, o recuo menor
          e a recarga mais rápida. Desbloqueie subindo de nível.</p>
          <div class="bf-skins-grid" id="bf-att-grid"></div>
          <h3>ACESSÓRIOS DO PERSONAGEM</h3>
          <p>Chapéu, rosto e costas combináveis com qualquer skin — os amigos veem no online.
          Toque num acessório bloqueado para prová-lo no boneco.</p>
          <div class="bf-skins-grid" id="bf-acc-grid"></div>
          <button class="bf-back" id="bf-skins-back">VOLTAR</button>
        </div>
      </div>

      <div class="bf-view" id="bf-ach-view">
        <div class="bf-skins-panel">
          <h3>🏆 CONQUISTAS</h3>
          <p>Troféus permanentes da sua jornada. Cada um paga <b>+25 XP</b> na hora em que desbloqueia.</p>
          <div id="bf-ach-list"></div>
          <button class="bf-back" id="bf-ach-back">VOLTAR</button>
        </div>
      </div>

      <div class="bf-view" id="bf-missions-view">
        <div class="bf-skins-panel">
          <h3>🎯 MISSÕES</h3>
          <p>Complete objetivos jogando e pegue a recompensa em XP aqui.
          As diárias trocam à meia-noite; as semanais, toda segunda.</p>
          <div id="bf-missions-list"></div>
          <button class="bf-back" id="bf-missions-back">VOLTAR</button>
        </div>
      </div>

    </div>`;
  document.body.appendChild(root);

  const home = root.querySelector('#bf-home');
  const modes = root.querySelector('#bf-modes');
  const onlineView = root.querySelector('#bf-online-view');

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

  const hexCss = (hex) => '#' + hex.toString(16).padStart(6, '0');

  const refreshStats = () => {
    const s = loadStats();
    root.querySelector('#bf-kills').textContent = s.kills;
    root.querySelector('#bf-best').textContent = s.best;
    root.querySelector('#bf-games').textContent = s.games;
    // Nível/XP e avatar do perfil vestindo a skin equipada
    const p = getProgress();
    const stars = p.prestige > 0
      ? ` ${'★'.repeat(Math.min(5, p.prestige))}${p.prestige > 5 ? `+${p.prestige}` : ''}`
      : '';
    root.querySelector('#bf-level').textContent =
      `Nível ${p.level} · ${p.title}${stars}` + (p.level >= 20 ? ' (máx)' : ` · ${p.xpIntoLevel}/${p.xpForNext} XP`);
    root.querySelector('#bf-ach-btn').textContent =
      `🏆 CONQUISTAS (${unlockedCount()}/${ACHIEVEMENTS.length})`;
    root.querySelector('#bf-prestige-btn').style.display = canPrestige() ? 'block' : 'none';
    root.querySelector('#bf-xpfill').style.width = `${Math.round(p.xpPct * 100)}%`;
    const pendentes = claimableCount() + seasonClaimableCount();
    root.querySelector('#bf-missions-btn').textContent =
      pendentes > 0 ? `🎯 MISSÕES (${pendentes} pra pegar!)` : '🎯 MISSÕES';
    const skin = equippedSkin();
    const avatar = root.querySelector('#bf-initial');
    avatar.style.background = hexCss(skin.jacket);
    avatar.style.color = hexCss(skin.trim);
  };

  // Cartões de skin: prévia de cores, nível exigido e estado equipada/bloqueada
  const skinsGrid = root.querySelector('#bf-skins-grid');
  const buildSkinCards = () => {
    const p = getProgress();
    const previewNameEl = root.querySelector('#bf-preview-name');
    if (previewNameEl) previewNameEl.textContent = equippedSkin().name.toUpperCase();
    skinsGrid.replaceChildren();
    for (const skin of SKINS) {
      const unlocked = p.bestLevel >= skin.level;
      const equipped = p.skin === skin.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'bf-skin-card' + (equipped ? ' on' : '') + (unlocked ? '' : ' locked');
      const preview = document.createElement('div');
      preview.className = 'bf-skin-preview';
      const top = document.createElement('i');
      top.style.background = hexCss(skin.jacket);
      const bottom = document.createElement('i');
      bottom.style.background = hexCss(skin.pants);
      preview.append(top, bottom);
      const name = document.createElement('span');
      name.className = 'bf-skin-name';
      name.textContent = skin.name;
      const req = document.createElement('span');
      req.className = 'bf-skin-req';
      req.textContent = equipped
        ? 'EQUIPADA ✓'
        : unlocked
          ? 'TOQUE PARA EQUIPAR'
          : skin.seasonOnly
            ? '🎟️ PASSE DA TEMPORADA'
            : `🔒 NÍVEL ${skin.level}`;
      card.append(preview, name, req);
      card.addEventListener('click', () => {
        // Tocar no cartão mostra o boneco vestindo (bloqueada: só provar)
        if (previewNameEl) {
          previewNameEl.textContent = skin.name.toUpperCase() + (unlocked ? '' : ` 🔒Nv${skin.level}`);
        }
        onSkinPreview?.(true, skin.id);
        if (unlocked && equipSkin(skin.id)) {
          buildSkinCards();
          refreshStats();
          onSkinChange?.(equippedSkin());
        }
      });
      skinsGrid.appendChild(card);
    }

    // Pinturas de arma (mesma grade de cartões, prévia de uma cor só)
    const wsGrid = root.querySelector('#bf-ws-grid');
    wsGrid.replaceChildren();
    for (const skin of WEAPON_SKINS) {
      const unlocked = p.bestLevel >= skin.level || (p.weaponSkinBonus || []).includes(skin.id);
      const equipped = p.weaponSkin === skin.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'bf-skin-card' + (equipped ? ' on' : '') + (unlocked ? '' : ' locked');
      const preview = document.createElement('div');
      preview.className = 'bf-skin-preview';
      const block = document.createElement('i');
      block.style.background = skin.color ? hexCss(skin.color) : '#3d444d';
      preview.appendChild(block);
      const name = document.createElement('span');
      name.className = 'bf-skin-name';
      name.textContent = skin.name;
      const req = document.createElement('span');
      req.className = 'bf-skin-req';
      req.textContent = equipped
        ? 'EQUIPADA ✓'
        : unlocked
          ? 'TOQUE PARA EQUIPAR'
          : skin.seasonOnly
            ? '🎟️ PASSE DA TEMPORADA'
            : `🔒 NÍVEL ${skin.level}`;
      card.append(preview, name, req);
      if (unlocked) {
        card.addEventListener('click', () => {
          if (equipWeaponSkin(skin.id)) {
            buildSkinCards();
            onWeaponSkinChange?.(equippedWeaponSkin());
          }
        });
      }
      wsGrid.appendChild(card);
    }

    // Acessórios: vários equipados ao mesmo tempo (liga/desliga tocando)
    const attGrid = root.querySelector('#bf-att-grid');
    attGrid.replaceChildren();
    const equippedAtt = new Set(equippedAttachments().map((a) => a.id));
    for (const att of ATTACHMENTS) {
      const unlocked = p.bestLevel >= att.level;
      const equipped = equippedAtt.has(att.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'bf-skin-card' + (equipped ? ' on' : '') + (unlocked ? '' : ' locked');
      const name = document.createElement('span');
      name.className = 'bf-skin-name';
      name.textContent = att.name;
      const desc = document.createElement('span');
      desc.className = 'bf-skin-req';
      desc.style.color = '#fff';
      desc.textContent = att.desc;
      const req = document.createElement('span');
      req.className = 'bf-skin-req';
      req.textContent = equipped
        ? 'EQUIPADO ✓ (toque p/ tirar)'
        : unlocked
          ? 'TOQUE PARA EQUIPAR'
          : `🔒 NÍVEL ${att.level}`;
      card.append(name, desc, req);
      if (unlocked) {
        card.addEventListener('click', () => {
          toggleAttachment(att.id);
          buildSkinCards();
          onAttachmentsChange?.();
        });
      }
      attGrid.appendChild(card);
    }

    // Acessórios do personagem: um por slot, combináveis com qualquer skin
    const accGrid = root.querySelector('#bf-acc-grid');
    accGrid.replaceChildren();
    const equippedAcc = equippedAccessories();
    const SLOT_LABEL = { chapeu: 'Chapéu', rosto: 'Rosto', costas: 'Costas' };
    for (const att of ACCESSORIES) {
      const unlocked = p.bestLevel >= att.level;
      const equipped = equippedAcc[att.slot] === att.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'bf-skin-card' + (equipped ? ' on' : '') + (unlocked ? '' : ' locked');
      const name = document.createElement('span');
      name.className = 'bf-skin-name';
      name.textContent = att.name;
      const desc = document.createElement('span');
      desc.className = 'bf-skin-req';
      desc.style.color = '#fff';
      desc.textContent = SLOT_LABEL[att.slot] || att.slot;
      const req = document.createElement('span');
      req.className = 'bf-skin-req';
      req.textContent = equipped
        ? 'EQUIPADO ✓ (toque p/ tirar)'
        : unlocked
          ? 'TOQUE PARA EQUIPAR'
          : `🔒 NÍVEL ${att.level}`;
      card.append(name, desc, req);
      card.addEventListener('click', () => {
        // Prova no boneco primeiro (bloqueado: só prova, não equipa)
        const tryAcc = { ...equippedAccessories(), [att.slot]: att.id };
        onSkinPreview?.(true, equippedSkin().id, tryAcc);
        if (unlocked) {
          equipAccessory(att.id);
          buildSkinCards();
          onSkinPreview?.(true, equippedSkin().id, equippedAccessories());
        }
      });
      accGrid.appendChild(card);
    }
  };

  // Lista de missões (diárias e semanais) com progresso e resgate de XP
  const buildMissions = () => {
    const list = root.querySelector('#bf-missions-list');
    list.replaceChildren();
    const { daily, weekly } = getMissions();
    const sectionTitle = (text) => {
      const el = document.createElement('div');
      el.className = 'bf-net-label';
      el.style.margin = '14px 0 8px';
      el.textContent = text;
      list.appendChild(el);
    };
    const render = (missions) => {
      for (const m of missions) {
        const row = document.createElement('div');
        row.style.cssText =
          'background:#0b1218cc;border:1px solid #ffffff26;border-radius:10px;padding:10px 12px;margin-bottom:8px;';
        const top = document.createElement('div');
        top.style.cssText = 'display:flex;justify-content:space-between;gap:10px;align-items:center;';
        const name = document.createElement('span');
        name.style.font = '800 14px system-ui,Arial,sans-serif';
        name.textContent = m.name;
        const meta = document.createElement('span');
        meta.style.cssText = 'font:700 12px system-ui;opacity:.8;white-space:nowrap;';
        meta.textContent = `${m.progress}/${m.goal} · +${m.xp} XP`;
        top.append(name, meta);
        const bar = document.createElement('div');
        bar.className = 'bf-xpbar';
        const fill = document.createElement('i');
        fill.style.width = `${Math.min(100, (m.progress / Math.max(1, m.goal)) * 100)}%`;
        bar.appendChild(fill);
        row.append(top, bar);
        if (m.claimed) {
          const done = document.createElement('div');
          done.style.cssText = 'font:800 12px system-ui;color:#7bd88f;margin-top:6px;';
          done.textContent = 'RESGATADO ✓';
          row.appendChild(done);
        } else if (m.done) {
          const btn = document.createElement('button');
          btn.className = 'bf-skins-open';
          btn.style.background = '#1e7a46';
          btn.textContent = `PEGAR +${m.xp} XP`;
          btn.addEventListener('click', () => {
            const xp = claimMission(m.period, m.id);
            if (xp > 0) addXP(xp);
            refreshStats();
            buildMissions();
            onProgressChange?.();
          });
          row.appendChild(btn);
        }
        list.appendChild(row);
      }
    };
    sectionTitle('DIÁRIAS (hoje)');
    render(daily);
    sectionTitle('SEMANAIS (segunda a domingo)');
    render(weekly);

    // Passe de temporada: recompensas por nível de carreira (reseta todo mês)
    const pass = getSeasonPass();
    sectionTitle(`🎟️ PASSE DE TEMPORADA (${pass.month}) · carreira Nv${pass.career}`);
    for (const tier of pass.tiers) {
      const skinName = tier.weaponSkin
        ? (WEAPON_SKINS.find((s) => s.id === tier.weaponSkin)?.name || tier.weaponSkin)
        : null;
      const row = document.createElement('div');
      row.style.cssText =
        'background:#0b1218cc;border:1px solid ' + (tier.canClaim ? '#ffc94d' : '#ffffff26') +
        ';border-radius:10px;padding:10px 12px;margin-bottom:8px;';
      const top = document.createElement('div');
      top.style.cssText = 'display:flex;justify-content:space-between;gap:10px;align-items:center;';
      const name = document.createElement('span');
      name.style.font = '800 14px system-ui,Arial,sans-serif';
      name.textContent = `Carreira Nv${tier.level}: ${skinName ? 'Pintura ' + skinName : `+${tier.xp} XP`}`;
      const meta = document.createElement('span');
      meta.style.cssText = 'font:700 12px system-ui;opacity:.8;white-space:nowrap;';
      meta.textContent = tier.claimed ? 'RESGATADO ✓' : `${pass.career}/${tier.level}`;
      top.append(name, meta);
      row.appendChild(top);
      if (tier.canClaim) {
        const btn = document.createElement('button');
        btn.className = 'bf-skins-open';
        btn.style.background = '#8a6d1c';
        btn.textContent = 'PEGAR RECOMPENSA';
        btn.addEventListener('click', () => {
          const reward = claimTier(tier.level);
          if (!reward) return;
          if (reward.weaponSkin) grantWeaponSkinBonus(reward.weaponSkin);
          if (reward.xp > 0) addXP(reward.xp);
          refreshStats();
          buildMissions();
          onProgressChange?.();
        });
        row.appendChild(btn);
      }
      list.appendChild(row);
    }
  };

  root.querySelector('#bf-missions-btn').addEventListener('click', () => {
    buildMissions();
    showView('missions', root);
  });
  root.querySelector('#bf-missions-back').addEventListener('click', () => showView('home', root));

  // Conquistas: lista de troféus com progresso (desbloqueio paga +25 XP)
  const buildAchievements = () => {
    const list = root.querySelector('#bf-ach-list');
    list.replaceChildren();
    for (const a of getAchievementsList()) {
      const row = document.createElement('div');
      row.style.cssText =
        'background:#0b1218cc;border:1px solid ' + (a.unlocked ? '#ffc94d' : '#ffffff26') +
        ';border-radius:10px;padding:10px 12px;margin-bottom:8px;' + (a.unlocked ? '' : 'opacity:.75;');
      const top = document.createElement('div');
      top.style.cssText = 'display:flex;justify-content:space-between;gap:10px;align-items:center;';
      const name = document.createElement('span');
      name.style.font = '800 14px system-ui,Arial,sans-serif';
      name.textContent = `${a.icon} ${a.name}`;
      const state = document.createElement('span');
      state.style.cssText = 'font:700 12px system-ui;white-space:nowrap;';
      state.textContent = a.unlocked ? 'DESBLOQUEADO ✓' : `${a.progress}/${a.goal}`;
      top.append(name, state);
      const locked = document.createElement('div');
      locked.style.cssText = 'font:600 12px system-ui;opacity:.8;margin-top:3px;';
      locked.textContent = a.desc;
      row.append(top, locked);
      list.appendChild(row);
    }
  };

  root.querySelector('#bf-ach-btn').addEventListener('click', () => {
    buildAchievements();
    showView('ach', root);
  });
  root.querySelector('#bf-ach-back').addEventListener('click', () => showView('home', root));

  // Prestígio: nível máximo -> volta ao 1 com estrela permanente (desbloqueios ficam)
  root.querySelector('#bf-prestige-btn').addEventListener('click', () => {
    const ok = confirm(
      'Dar PRESTÍGIO? 🌟\n\nSeu nível volta para 1, mas você ganha uma estrela ' +
      'permanente no perfil/lobby e mantém TODOS os desbloqueios (skins, pinturas e acessórios).'
    );
    if (!ok) return;
    if (prestigeUp()) {
      const news = syncAchievements();
      if (news.length) addXP(news.length * 25);
      refreshStats();
      buildSkinCards();
      onProgressChange?.();
    }
  });

  root.querySelector('#bf-skins-btn').addEventListener('click', () => {
    // Abre a tela PRIMEIRO: se a prévia 3D falhar, a tela ainda abre
    showView('skins', root);
    try {
      buildSkinCards();
      onSkinPreview?.(true, equippedSkin().id);
    } catch (err) {
      console.warn('Tela de skins:', err);
    }
  });
  root.querySelector('#bf-skins-back').addEventListener('click', () => {
    showView('home', root);
    try { onSkinPreview?.(false); } catch { /* ignora */ }
  });

  const refreshDiff = () => {
    for (const b of modes.querySelectorAll('.bf-dif')) {
      b.classList.toggle('on', diff[b.dataset.k] === b.dataset.v);
    }
  };

  // Dificuldade escolhida (inimigos e seu time), salva no navegador
  const DIF_KEY = 'blockfire-dif';
  let diff = { enemy: 'normal', team: 'normal', csMap: 'auto', arena: 'cidade' };
  try {
    diff = { ...diff, ...JSON.parse(localStorage.getItem(DIF_KEY) || '{}') };
  } catch (err) {
    // Sem armazenamento, volta ao normal
  }
  for (const b of modes.querySelectorAll('.bf-dif')) {
    b.classList.toggle('on', diff[b.dataset.k] === b.dataset.v);
  }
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
  refreshStats();

  // Botões da tela inicial / modos
  root.querySelector('#bf-play').addEventListener('click', () => showView('modes', root));

  // JOGAR RÁPIDO: volta direto pro último modo jogado (online abre a escolha)
  root.querySelector('#bf-quick').addEventListener('click', () => {
    let last = 'sobrevivencia';
    try {
      last = localStorage.getItem('blockfire-last-mode') || last;
    } catch { /* sem armazenamento: sobrevivência */ }
    if (last === 'online') showView('modes', root);
    else onPlay(last, { ...diff });
  });
  root.querySelector('#bf-back').addEventListener('click', () => showView('home', root));
  root.querySelector('#bf-cfg').addEventListener('click', () => onSettings?.());

  // MODIFICAR ARMA: abre a personalização (pintura/acessórios) já rolada
  // até a parte da arma, na tela PERSONAGEM / SKINS.
  root.querySelector('#bf-mod-arma').addEventListener('click', () => {
    showView('skins', root);
    try {
      buildSkinCards();
      onSkinPreview?.(true, equippedSkin().id);
    } catch (err) {
      console.warn('Tela de skins:', err);
    }
    root.querySelector('#bf-ws-grid')?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  });
  root.querySelector('#bf-mapa-btn').addEventListener('click', () => {
    alert('MAPA DA CIDADE\\n400 × 400 com ruas em grade, prédios com interior (porta, móveis), favela e posto de gasolina.\\nNos modos online e por equipes o minimapa mostra pontos coloridos e a zona.');
  });
  root.querySelector('#bf-guns').addEventListener('click', () => {
    alert('PISTOLA: semiautomática, 12 balas, 40 de dano.\nRIFLE: automática (segure ATIRAR), 30 balas, 25 de dano.\nESPINGARDA: 6 projéteis, alcance curto, 22 de dano cada.\nLMG: metralhadora leve, 75 balas, recarga longa.\nTiro na cabeça dá dano dobrado.');
  });

  for (const btn of modes.querySelectorAll('[data-mode]')) {
    if (btn.disabled) continue;
    btn.addEventListener('click', () => {
      // Online abre a tela de sala (criar/entrar); os demais começam na hora
      if (btn.dataset.mode === 'online') showView('online', root);
      else onPlay(btn.dataset.mode, { ...diff });
    });
  }

  // Tela online (Wi-Fi): criar sala, entrar com código e IP do host
  const onlineStatus = root.querySelector('#bf-online-status');
  const roomCodeEl = root.querySelector('#bf-room-code');
  const joinCodeInput = root.querySelector('#bf-join-code');
  const hostAddrInput = root.querySelector('#bf-host-addr');
  const HOST_KEY = 'blockfire-lan-host';
  try {
    hostAddrInput.value = localStorage.getItem(HOST_KEY) || '';
  } catch (err) { /* sem armazenamento, vale só nesta sessão */ }
  // No APK (página em localhost sem porta) não há servidor "na mesma página":
  // é preciso informar onde o servidor LAN está rodando. Se nada foi salvo,
  // sugiro o endereço do host atual (pode ser apagado/trocado no campo).
  const isApkLike = (() => {
    try {
      const l = window.location;
      return !/^https?:$/.test(l.protocol) ||
        ((l.hostname === 'localhost' || l.hostname === '127.0.0.1') && !l.port);
    } catch (err) { return false; }
  })();
  if (!hostAddrInput.value && isApkLike) hostAddrInput.value = '192.168.18.7:8080';
  const saveHost = () => {
    try { localStorage.setItem(HOST_KEY, hostAddrInput.value.trim()); } catch (err) { }
  };
  hostAddrInput.addEventListener('change', saveHost);
  hostAddrInput.addEventListener('input', saveHost);

  const setOnlineStatus = (text, code) => {
    onlineStatus.textContent = text || '';
    if (code) {
      roomCodeEl.textContent = code;
      roomCodeEl.style.display = 'block';
    }
  };

  // No APK, criar/entrar sem o IP do host nem tenta conectar: avisa antes.
  const faltaHost = () => {
    if (hostAddrInput.value.trim() || !isApkLike) return false;
    setOnlineStatus(
      'Falta o IP do host! Preencha o 1º campo ("IP:PORTA", ex.: 192.168.18.7:8080) ' +
      'com o endereço de quem rodou "npm run lan" e toque de novo.'
    );
    hostAddrInput.focus();
    return true;
  };

  const readRoomSettings = () => ({
    matchMs: Number(root.querySelector('#bf-room-mins')?.value) || 300000,
    matchKills: Number(root.querySelector('#bf-room-kills')?.value) || 15,
    botTarget: Number(root.querySelector('#bf-room-bots')?.value) || 4
  });

  const readRoomMode = () => root.querySelector('#bf-room-mode')?.value || 'ffa';

  root.querySelector('#bf-host-btn').addEventListener('click', () => {
    if (faltaHost()) return;
    setOnlineStatus('Criando a sala…');
    onOnline?.({
      action: 'create',
      name: nameInput.value.trim() || 'JOGADOR',
      host: hostAddrInput.value.trim(),
      settings: readRoomSettings(),
      mode: readRoomMode()
    });
  });
  root.querySelector('#bf-join-btn').addEventListener('click', () => {
    const code = joinCodeInput.value.trim().toUpperCase();
    if (!code) {
      setOnlineStatus('Digite o código da sala (5 letras/números).');
      return;
    }
    if (faltaHost()) return;
    setOnlineStatus('Entrando na sala…');
    onOnline?.({
      action: 'join',
      code,
      name: nameInput.value.trim() || 'JOGADOR',
      host: hostAddrInput.value.trim()
    });
  });
  // Duas escolhas de conexão: (1) mesmo Wi-Fi (LAN, com IP do servidor) e
  // (2) Wi-Fis diferentes (internet, o host da sala coordena a partida).
  const lanPanel = root.querySelector('#bf-lan-panel');
  const wanPanel = root.querySelector('#bf-wan-panel');
  const choiceLan = root.querySelector('#bf-choice-lan');
  const choiceWan = root.querySelector('#bf-choice-wan');
  const showNetChoice = (which) => {
    lanPanel.style.display = which === 'lan' ? 'flex' : 'none';
    wanPanel.style.display = which === 'wan' ? 'flex' : 'none';
    choiceLan.classList.toggle('on', which === 'lan');
    choiceWan.classList.toggle('on', which === 'wan');
  };
  choiceLan.addEventListener('click', () => showNetChoice('lan'));
  choiceWan.addEventListener('click', () => showNetChoice('wan'));

  const wanCodeInput = root.querySelector('#bf-wan-code');
  wanCodeInput.addEventListener('input', () => {
    wanCodeInput.value = wanCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  });
  root.querySelector('#bf-wan-host-btn').addEventListener('click', () => {
    setOnlineStatus('Criando a sala pela internet…');
    onOnline?.({
      action: 'create-wan',
      name: nameInput.value.trim() || 'JOGADOR',
      settings: readRoomSettings(),
      mode: readRoomMode()
    });
  });
  root.querySelector('#bf-wan-join-btn').addEventListener('click', () => {
    const code = wanCodeInput.value.trim().toUpperCase();
    if (!code) {
      setOnlineStatus('Digite o código da sala (6 letras/números) e toque de novo.');
      return;
    }
    setOnlineStatus('Entrando na sala pela internet…');
    onOnline?.({
      action: 'join-wan',
      code,
      name: nameInput.value.trim() || 'JOGADOR'
    });
  });
  joinCodeInput.addEventListener('input', () => {
    joinCodeInput.value = joinCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  });
  root.querySelector('#bf-online-back').addEventListener('click', () => showView('modes', root));

  // Amigos salvos neste aparelho: salvar o código da tela e entrar com 1 toque
  const FRIENDS_KEY = 'blockfire-friends-v1';
  const loadFriends = () => {
    try {
      const list = JSON.parse(localStorage.getItem(FRIENDS_KEY) || '[]');
      return Array.isArray(list) ? list.filter((f) => f && f.code) : [];
    } catch {
      return [];
    }
  };
  const saveFriends = (list) => {
    try {
      localStorage.setItem(FRIENDS_KEY, JSON.stringify(list.slice(0, 12)));
    } catch { /* sem armazenamento */ }
  };
  const buildFriends = () => {
    const listEl = root.querySelector('#bf-friends-list');
    listEl.replaceChildren();
    const friends = loadFriends();
    if (!friends.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'font-size:12px;opacity:.75;padding:4px 2px;';
      empty.textContent = 'Nenhum amigo salvo ainda. Digite um código acima e toque em SALVAR.';
      listEl.appendChild(empty);
      return;
    }
    friends.forEach((friend, idx) => {
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;justify-content:space-between;align-items:center;gap:8px;' +
        'background:#0b1218cc;border:1px solid #ffffff26;border-radius:10px;padding:8px 12px;margin-bottom:6px;';
      const label = document.createElement('span');
      label.style.cssText = 'font:800 13px system-ui,Arial,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      label.textContent = `${friend.name || 'Amigo'} · ${friend.code} · ${friend.mode === 'wan' ? 'internet' : 'mesmo Wi-Fi'}`;
      const joinBtn = document.createElement('button');
      joinBtn.className = 'bf-net-btn alt';
      joinBtn.style.cssText = 'padding:8px 12px;font-size:12px;';
      joinBtn.textContent = 'ENTRAR';
      joinBtn.addEventListener('click', () => {
        const playerName = nameInput.value.trim() || 'JOGADOR';
        if (friend.mode === 'wan') {
          wanCodeInput.value = friend.code;
          setOnlineStatus('Entrando na sala do amigo pela internet…');
          onOnline?.({ action: 'join-wan', code: friend.code, name: playerName });
        } else {
          joinCodeInput.value = friend.code;
          if (friend.host) hostAddrInput.value = friend.host;
          if (faltaHost()) return;
          setOnlineStatus('Entrando na sala do amigo…');
          onOnline?.({ action: 'join', code: friend.code, name: playerName, host: friend.host || '' });
        }
      });
      const delBtn = document.createElement('button');
      delBtn.textContent = '✕';
      delBtn.style.cssText =
        'border:0;border-radius:8px;padding:8px 10px;background:#762b32;color:#fff;font:800 12px system-ui;cursor:pointer;';
      delBtn.addEventListener('click', () => {
        const list = loadFriends();
        list.splice(idx, 1);
        saveFriends(list);
        buildFriends();
      });
      row.append(label, joinBtn, delBtn);
      listEl.appendChild(row);
    });
  };
  root.querySelector('#bf-friend-add').addEventListener('click', () => {
    const isWanPanel = wanPanel.style.display !== 'none';
    const code = (isWanPanel ? wanCodeInput.value : joinCodeInput.value).trim().toUpperCase();
    if (!code) {
      setOnlineStatus('Digite primeiro um código de sala no campo acima e toque em SALVAR.');
      return;
    }
    const friendName = root.querySelector('#bf-friend-name').value.trim() || 'Amigo';
    const list = loadFriends();
    list.unshift({
      name: friendName.slice(0, 14),
      code,
      mode: isWanPanel ? 'wan' : 'lan',
      host: hostAddrInput.value.trim()
    });
    saveFriends(list);
    buildFriends();
    setOnlineStatus(`Amigo "${friendName}" salvo (${code}). Na próxima, é só tocar em ENTRAR.`);
  });
  buildFriends();

  refreshStats();

  return {
    setOnlineStatus,
    // Atualiza nível/XP, avatar e cartões de skin (ex.: painel DEV mexeu neles)
    refresh() {
      refreshStats();
      buildSkinCards();
      buildMissions();
      buildAchievements();
    },
    show() {
      onSkinPreview?.(false);
      const savedName = readName();
      if (savedName) {
        nameInput.value = savedName;
        initial.textContent = savedName.charAt(0).toUpperCase();
      }
      refreshStats();
      showView('home', root);
      root.style.display = 'flex';
    },
    hide() {
      onSkinPreview?.(false);
      root.style.display = 'none';
    }
  };
}