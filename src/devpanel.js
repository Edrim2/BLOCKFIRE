// Painel DEV (só aparece na build de desenvolvedor).
//
// Botão "DEV" ao lado do botão de configurações, com atalhos de depuração:
// mudar nível/XP, equipar qualquer skin ou pintura sem ter o nível,
// desbloquear tudo, e cheats de partida (vida, munição, dinheiro, matar
// todos). Na build normal DEV_MODE é falso e nada disto é criado.
import { DEV_MODE } from './devgate.js';
import {
  SKINS,
  WEAPON_SKINS,
  ATTACHMENTS,
  ACCESSORIES,
  addXP,
  debugEquipAccessory,
  debugEquipSkin,
  debugEquipWeaponSkin,
  debugSetXp,
  debugToggleAttachment,
  equippedAccessories,
  equippedAttachments,
  equippedSkin,
  equippedWeaponSkin,
  getProgress,
  prestigeUp,
  resetProgressForTest,
  xpForLevel,
  MAX_LEVEL
} from './progression.js';
import { applyProject, buildProjectJson, parseProject } from './devproject.js';

const BTN_STYLE =
  'border:0;border-radius:8px;padding:9px 10px;background:#ffffff1a;color:#fff;' +
  'font:800 12px system-ui,Arial,sans-serif;letter-spacing:.5px;cursor:pointer;text-align:left;';
const BTN_DANGER = BTN_STYLE.replace('#ffffff1a', '#762b32');
const LABEL_STYLE = 'font:900 11px system-ui,Arial,sans-serif;letter-spacing:1px;color:#ffc94d;margin-top:12px;';

export function createDevPanel(hooks = {}) {
  if (!DEV_MODE) return null;

  const state = { god: false, ammo: false, freeze: false };

  const btn = document.createElement('button');
  btn.textContent = '🛠 DEV';
  btn.style.cssText =
    'position:fixed;left:150px;top:88px;z-index:55;border:0;border-radius:6px;' +
    'padding:6px 10px;background:#7a4fb5;color:#fff;' +
    'font:800 12px system-ui,sans-serif;letter-spacing:1px;cursor:pointer;';

  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:14px;top:150px;z-index:58;display:none;width:min(340px,94vw);' +
    'max-height:72vh;overflow:auto;background:#1b1030f5;border:2px solid #7a4fb5;' +
    'border-radius:14px;padding:16px;font-family:system-ui,Arial,sans-serif;color:#fff;';

  document.body.append(btn, panel);

  const changed = () => {
    hooks.onProgressChange?.();
    build();
  };

  function build() {
    panel.replaceChildren();
    const p = getProgress();

    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
    const title = document.createElement('h2');
    title.style.cssText = 'margin:0;font-size:16px;letter-spacing:2px;';
    title.textContent = '🛠 PAINEL DEV';
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    closeBtn.style.cssText = 'border:0;border-radius:8px;padding:6px 10px;background:#ffffff1a;color:#fff;font:800 13px system-ui;cursor:pointer;';
    closeBtn.addEventListener('click', () => toggle(false));
    head.append(title, closeBtn);
    panel.appendChild(head);

    const info = document.createElement('div');
    info.style.cssText = 'font-size:13px;opacity:.85;margin-top:6px;';
    info.textContent = `Nível ${p.level} (${p.title}) · ${p.xp} XP · skin: ${equippedSkin().name}`;
    panel.appendChild(info);

    const section = (label) => {
      const el = document.createElement('div');
      el.style.cssText = LABEL_STYLE;
      el.textContent = label;
      panel.appendChild(el);
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px;';
      panel.appendChild(grid);
      return grid;
    };
    const addBtn = (grid, text, fn, danger = false) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.style.cssText = danger ? BTN_DANGER : BTN_STYLE;
      b.addEventListener('click', () => { fn(); });
      grid.appendChild(b);
      return b;
    };

    // Projeto: exportar/importar TODO o estado salvo do jogo (backup/teste)
    const g0 = section('PROJETO — EXPORTAR/IMPORTAR');
    const projArea = document.createElement('textarea');
    projArea.rows = 6;
    projArea.placeholder = 'JSON do projeto aparece aqui (exportar) ou cole um projeto e toque em Importar…';
    projArea.style.cssText =
      'width:100%;box-sizing:border-box;margin-top:8px;border-radius:10px;border:1px solid #ffffff44;' +
      'background:#0b1218;color:#bfe3b4;font:600 11px ui-monospace,Menlo,monospace;padding:8px;';
    panel.appendChild(projArea);
    const projMsg = document.createElement('div');
    projMsg.style.cssText = 'font-size:12px;min-height:18px;margin-top:6px;color:#ffd98a;';
    panel.appendChild(projMsg);
    const downloadProject = () => {
      const blob = new Blob([projArea.value], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'blockfire-projeto.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
    addBtn(g0, '📤 EXPORTAR', () => {
      projArea.value = buildProjectJson();
      projMsg.textContent = 'Projeto gerado abaixo. Copie/baixe e guarde.';
    });
    addBtn(g0, '⬇️ BAIXAR .JSON', () => {
      if (!projArea.value) projArea.value = buildProjectJson();
      downloadProject();
      projMsg.textContent = 'Download de blockfire-projeto.json iniciado.';
    });
    addBtn(g0, '📋 COPIAR', async () => {
      if (!projArea.value) projArea.value = buildProjectJson();
      try {
        await navigator.clipboard.writeText(projArea.value);
        projMsg.textContent = 'JSON copiado para a área de transferência.';
      } catch {
        projArea.select();
        document.execCommand?.('copy');
        projMsg.textContent = 'JSON selecionado — use copiar do sistema.';
      }
    });
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'application/json,.json';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      projArea.value = await file.text();
      projMsg.textContent = `Arquivo "${file.name}" carregado. Toque em IMPORTAR para aplicar.`;
    });
    panel.appendChild(fileInput);
    addBtn(g0, '📂 ABRIR ARQUIVO…', () => fileInput.click());
    addBtn(g0, '📥 IMPORTAR E RECARREGAR', () => {
      try {
        const project = parseProject(projArea.value);
        const applied = applyProject(project);
        projMsg.textContent = `Aplicado: ${applied.join(', ') || 'nada'}. Recarregando o jogo…`;
        setTimeout(() => location.reload(), 1000);
      } catch (err) {
        projMsg.textContent = err.message;
      }
    }, true);

    // Jogador: nível e XP na hora
    const g1 = section('JOGADOR — NÍVEL/XP');
    addBtn(g1, '+100 XP', () => { addXP(100); changed(); });
    addBtn(g1, '+1000 XP', () => { addXP(1000); changed(); });
    addBtn(g1, '+1 NÍVEL', () => {
      if (p.level < MAX_LEVEL) { debugSetXp(xpForLevel(p.level + 1)); changed(); }
    });
    addBtn(g1, 'NÍVEL 10', () => { debugSetXp(xpForLevel(10)); changed(); });
    addBtn(g1, 'DESBLOQUEAR TUDO', () => { debugSetXp(xpForLevel(MAX_LEVEL)); changed(); });
    addBtn(g1, '🌟 PRESTÍGIO', () => { if (prestigeUp()) changed(); });
    addBtn(g1, 'ZERAR PROGRESSO', () => { resetProgressForTest(); changed(); }, true);

    // Skins de personagem: equipa qualquer uma, com ou sem nível
    const g2 = section('SKINS DO PERSONAGEM (força o equipar)');
    for (const skin of SKINS) {
      const on = equippedSkin().id === skin.id;
      addBtn(g2, `${on ? '✓ ' : ''}${skin.name} (Nv${skin.level})`, () => {
        if (debugEquipSkin(skin.id)) {
          hooks.onSkinChange?.(equippedSkin());
          changed();
        }
      });
    }

    // Pinturas de arma: idem
    const g3 = section('PINTURAS DE ARMA (força o equipar)');
    for (const skin of WEAPON_SKINS) {
      const on = equippedWeaponSkin().id === skin.id;
      addBtn(g3, `${on ? '✓ ' : ''}${skin.name} (Nv${skin.level})`, () => {
        if (debugEquipWeaponSkin(skin.id)) {
          hooks.onWeaponSkinChange?.(equippedWeaponSkin());
          changed();
        }
      });
    }

    // Acessórios: liga/desliga qualquer um, sem nível
    const gAtt = section('ACESSÓRIOS (força equipar/tirar)');
    const equippedAtt = new Set(equippedAttachments().map((a) => a.id));
    for (const att of ATTACHMENTS) {
      const on = equippedAtt.has(att.id);
      addBtn(gAtt, `${on ? '✓ ' : ''}${att.name} (Nv${att.level})`, () => {
        if (debugToggleAttachment(att.id)) {
          hooks.onAttachmentsChange?.();
          changed();
        }
      });
    }

    // Acessórios do personagem: força equipar/tirar qualquer slot
    const gAcc = section('ACESSÓRIOS (força equipar/tirar)');
    const equippedAccNow = equippedAccessories();
    for (const acc of ACCESSORIES) {
      const on = equippedAccNow[acc.slot] === acc.id;
      addBtn(gAcc, `${on ? '✓ ' : ''}${acc.name} (Nv${acc.level})`, () => {
        if (debugEquipAccessory(acc.id)) {
          hooks.onAccessoriesChange?.();
          changed();
        }
      });
    }

    // Cheats de partida
    const g4 = section('PARTIDA — CHEATS');
    addBtn(g4, '❤️ VIDA CHEIA', () => hooks.onHeal?.());
    addBtn(g4, state.god ? '❤️ VIDA INFINITA: ON' : '❤️ Vida infinita: OFF', () => {
      state.god = !state.god;
      hooks.onGodMode?.(state.god);
      build();
    });
    addBtn(g4, state.ammo ? '🔫 MUNIÇÃO INFINITA: ON' : '🔫 Munição infinita: OFF', () => {
      state.ammo = !state.ammo;
      hooks.onAmmo?.(state.ammo);
      build();
    });
    addBtn(g4, '💰 +$9.999 (CS)', () => hooks.onMoney?.());
    addBtn(g4, '☠️ MATAR TODOS', () => hooks.onKillAll?.(), true);

    // Mundo/partida: modificar o jogo ao vivo (velocidade, gravidade, FOV, tempo)
    const g5 = section('MUNDO — MODIFICAR O JOGO');
    const slider = (label, min, max, step, value, fmt, fn) => {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'margin-top:10px;';
      const head = document.createElement('div');
      head.style.cssText = 'display:flex;justify-content:space-between;font-size:12px;opacity:.9;';
      const name = document.createElement('span');
      name.textContent = label;
      const val = document.createElement('b');
      val.textContent = fmt(value);
      head.append(name, val);
      const input = document.createElement('input');
      input.type = 'range';
      input.min = min;
      input.max = max;
      input.step = step;
      input.value = value;
      input.style.cssText = 'width:100%;margin-top:4px;';
      input.addEventListener('input', () => {
        const v = Number(input.value);
        val.textContent = fmt(v);
        fn(v);
      });
      wrap.append(head, input);
      panel.appendChild(wrap);
    };
    slider('Velocidade do jogador', 0.5, 3, 0.1, 1, (v) => `${Number(v).toFixed(1)}x`, (v) => hooks.onPlayerSpeed?.(v));
    slider('Gravidade', 0.2, 2.5, 0.1, 1, (v) => `${Number(v).toFixed(1)}x`, (v) => hooks.onGravity?.(v));
    slider('Campo de visão (FOV)', 60, 115, 1, 75, (v) => `${Math.round(v)}°`, (v) => hooks.onFov?.(v));
    slider('Tempo do jogo', 0.25, 2.5, 0.25, 1, (v) => `${Number(v).toFixed(2)}x`, (v) => hooks.onTimeScale?.(v));

    addBtn(g5, state.freeze ? '🧊 INIMIGOS CONGELADOS: ON' : '🧊 Congelar inimigos: OFF', () => {
      state.freeze = !state.freeze;
      hooks.onFreezeEnemies?.(state.freeze);
      build();
    });
    addBtn(g5, '📍 Ir para o centro', () => hooks.onTeleportCenter?.());
    addBtn(g5, '🎲 Ir para um spawn', () => hooks.onTeleportRandomSpawn?.());
    addBtn(g5, '👾 Spawnar inimigo', () => hooks.onSpawnEnemy?.());
    addBtn(g5, '❤️ Renascer', () => hooks.onRevive?.());
  }

  const toggle = (force) => {
    const open = force !== undefined ? force : panel.style.display === 'none';
    panel.style.display = open ? 'block' : 'none';
    if (open) {
      build();
      hooks.onPanelOpen?.();
    } else {
      hooks.onPanelClose?.();
    }
  };

  btn.addEventListener('click', () => toggle());
  window.addEventListener('keydown', (e) => {
    if (e.code === 'F8') toggle();
  });

  return { toggle, build };
}
