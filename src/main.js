<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <meta name="theme-color" content="#101820">
  <title>BLOCKFIRE</title>
  <link rel="stylesheet" href="./style.css">
  <style>
    /* HUD: placar no topo, vida à direita, munição e slots embaixo */
    #hud { font-family: system-ui, Arial, sans-serif; }
    .topbar, .stats { display: none; }

    #board {
      position: absolute; top: 10px; left: 50%; transform: translateX(-50%);
      display: flex; align-items: center; gap: 8px; pointer-events: none;
    }
    .box {
      min-width: 56px; padding: 4px 10px; border-radius: 4px; text-align: center;
      font-weight: 900; font-size: 20px; color: #fff; box-shadow: 0 2px 6px #0006;
    }
    #score-red { background: #c94a4a; }
    #score { background: #3a7bd5; }
    #timer {
      min-width: 70px; text-align: center; font-weight: 700; font-size: 16px;
      color: #fff; background: #0b1218cc; padding: 4px 8px; border-radius: 4px;
    }
    #board-label { position: absolute; top: 52px; left: 50%; transform: translateX(-50%);
      font-size: 11px; letter-spacing: 2px; opacity: .8; color: #fff; }

    #vitals {
      position: absolute; top: 10px; right: 12px; width: 180px;
      background: #0b1218cc; border-radius: 6px; padding: 6px 8px; color: #fff;
      font-size: 12px; letter-spacing: 1px; pointer-events: none;
    }
    #vitals .row { display: flex; justify-content: space-between; align-items: center; }
    #vitals b { font-size: 16px; color: #b7ff8a; }
    #hp-bar { height: 8px; background: #ffffff22; border-radius: 4px; overflow: hidden; margin-top: 6px; }
    #hp-fill { height: 100%; width: 100%; background: #7bd88f; transition: width .15s, background .15s; }

    #status-line { position: absolute; top: 14px; left: 14px; font-weight: 900; letter-spacing: 3px; font-size: 16px; }

    #weapon { display: none; }

    #bottom {
      position: absolute; bottom: 10px; left: 50%; transform: translateX(-50%);
      display: flex; flex-direction: column; align-items: center; gap: 6px; pointer-events: none;
    }
    #ammo {
      font-size: 26px; font-weight: 900; color: #fff; text-shadow: 0 2px 4px #000a;
    }
    #slots { display: flex; gap: 6px; }
    .slot {
      pointer-events: auto; width: 62px; height: 46px; border-radius: 6px;
      background: #1e2a33cc; border: 2px solid #ffffff44; color: #fff;
      font: 800 13px system-ui, Arial, sans-serif; display: flex; flex-direction: column;
      align-items: center; justify-content: center; cursor: pointer;
    }
    .slot small { font-size: 10px; opacity: .6; }
    .slot.on { border-color: #ffd34d; background: #ffd34d33; }

    #mobile-controls { position: fixed; inset: 0; pointer-events: none; }
    #stick-zone { left: 22px !important; bottom: 22px !important; top: auto !important; }
    #fire {
      right: 26px !important; bottom: 96px !important; width: 84px !important; height: 84px !important;
      font-size: 15px; letter-spacing: 1px; background: #c44732dd !important;
    }
    #reload {
      position: absolute; right: 124px; bottom: 36px; width: 60px; height: 60px; border-radius: 50%;
      border: 2px solid #ffffffaa; background: #10203099; color: #fff; font-weight: 800; font-size: 12px;
      pointer-events: auto;
    }
    #jump { right: 26px !important; bottom: 18px !important; width: 64px !important; height: 64px !important; }
    #ice {
      position: absolute; right: 196px; bottom: 36px; width: 60px; height: 60px; border-radius: 50%;
      border: 2px solid #aee8ffaa; background: #1e4a5c99; color: #fff; font-weight: 800; font-size: 11px;
      pointer-events: auto;
    }
    #dash {
      position: absolute; right: 26px; bottom: 176px; width: 56px; height: 56px; border-radius: 50%;
      border: 2px solid #ffffffaa; background: #2a3a4699; color: #fff; font-weight: 800; font-size: 11px;
      pointer-events: auto;
    }
    #money {
      position: absolute; top: 86px; left: 50%; transform: translateX(-50%); padding: 3px 10px;
      border-radius: 4px; background: #0b1218cc; color: #b7ff8a; font-weight: 800; font-size: 14px;
      pointer-events: none; display: none;
    }
    #leave {
      position: absolute; top: 44px; left: 14px; padding: 8px 14px; border-radius: 8px;
      border: 2px solid #ff7a7a; background: #3a1414ee; color: #fff; font-weight: 900;
      font-size: 13px; letter-spacing: 1px; pointer-events: auto; z-index: 10;
    }
  </style>
</head>
<body>
  <div id="game"></div>
  <div id="hud">
    <div id="status-line">BLOCKFIRE</div>

    <div id="board">
      <div class="box" id="score-red">0</div>
      <div id="timer">00:00</div>
      <div class="box" id="score">0</div>
    </div>
    <div id="board-label">ABATES</div>
    <div id="money">$800</div>

    <div id="vitals">
      <div class="row"><span>VIDA</span><b id="health">100</b></div>
      <div id="hp-bar"><div id="hp-fill"></div></div>
    </div>
    <button id="leave">SAIR</button>

    <div id="crosshair">+</div>
    <div id="message">Toque em INICIAR para jogar</div>
    <button id="start">INICIAR PARTIDA</button>
    <div id="desktop-help">WASD mover · Mouse olhar · Espaço pular · Clique atirar · 1/2/3/4/5/6 trocar arma · Q gelo · Shift dash · R recarregar · Esc liberar mouse</div>

    <div id="bottom">
      <div id="ammo">0/0</div>
      <div id="slots">
        <button class="slot" data-slot="0">1<small>PISTOLA</small></button>
        <button class="slot" data-slot="1">2<small>RIFLE</small></button>
        <button class="slot" data-slot="2">3<small>ESPING.</small></button>
        <button class="slot" data-slot="3">4<small>GRANADA</small></button>
        <button class="slot" data-slot="4">5<small>SMG</small></button>
        <button class="slot" data-slot="5">6<small>SNIPER</small></button>
      </div>
      <div id="weapon">PISTOLA</div>
    </div>

    <div id="mobile-controls">
      <div id="stick-zone"><div id="stick"></div></div>
      <button id="reload">RECARREGAR</button>
      <button id="ice">GELO</button>
      <button id="dash">DASH</button>
      <button id="jump">PULAR</button>
      <button id="fire">ATIRAR</button>
    </div>
  </div>

  <!-- Visor de erros: mostra qualquer erro de carregamento ou de execução na própria tela -->
  <script>
    function mostrarErro(texto) {
      var m = document.getElementById('message');
      if (m) {
        m.style.pointerEvents = 'auto';
        m.style.cursor = 'pointer';
        m.textContent = 'ERRO: ' + texto;
      }
    }
    window.addEventListener('error', function (e) {
      mostrarErro((e.message || (e.error && e.error.message)) + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : ''));
    });
    window.addEventListener('unhandledrejection', function (e) {
      mostrarErro(e.reason && e.reason.message ? e.reason.message : String(e.reason));
    });
  </script>

  <!-- Diagnóstico: testa cada módulo em ordem e mostra o primeiro que falhar -->
  <script type="module">
    const modulos = [
      './src/world.js', './src/player.js', './src/controls.js', './src/weapons.js',
      './src/allies.js', './src/enemies.js', './src/squad.js', './src/cs.js',
      './src/save.js', './src/login.js', './src/hud-editor.js', './src/settings.js',
      './src/menu.js'
    ];
    for (const m of modulos) {
      try {
        await import(m);
      } catch (err) {
        const msg = document.getElementById('message');
        msg.style.pointerEvents = 'auto';
        msg.textContent = 'ERRO em ' + m + ': ' + (err.message || err);
        break;
      }
    }
  </script>

  <!-- Jogo principal -->
  <script type="module" src="./src/main.js"></script>
</body>
</html>
