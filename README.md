# BLOCKFIRE

FPS 3D low-poly (estilo blocos) feito em JavaScript + [Three.js](https://threejs.org/), para
navegador, Android (APK) e Windows (EXE).

## Como rodar

**No navegador (jeito mais rápido)**

O jogo usa módulos ES, então precisa de um servidor local — abrir o `index.html` com
dois cliques não funciona (o navegador bloqueia os `import`).

```bash
npx http-server . -p 8080     # ou: python3 -m http.server 8080
```

Depois abra <http://127.0.0.1:8080>.

**Android (APK)** e **Windows (EXE)**: os workflows em `.github/workflows/` geram os
arquivos automaticamente a cada push na branch `main` (aba *Actions* → *Artifacts*).

## Estrutura do projeto

```
index.html          página do jogo (é isso que abre no navegador)
style.css           estilos do HUD
src/                código-fonte do jogo  ← é aqui que se mexe
  main.js             loop principal, câmera, HUD, modos de jogo
  world.js            mapa da cidade, prédios, alvos, janelas
  player.js           física do jogador (pulo, dash/deslize, colisão)
  controls.js         teclado, mouse e joystick virtual
  weapons.js          6 armas, tiro, granadas, gelo, som, partículas
  enemies.js          inimigos com IA, gelo, socorro entre eles
  allies.js           aliados do modo CS
  squad.js            modo Squad (times, rodadas, reviver)
  cs.js               modo CS (bomba, comprar arma, rodadas)
  menu.js             menu principal
  login.js / save.js  perfil com PIN e progresso
  settings.js         configurações
  hud-editor.js       arrastar os botões do HUD
  inventory.js, inventory-ui.js, loot.js, zombies.js
                      ⚠️ ainda não são usados por ninguém (código futuro)
www/                cópia gerada por `npm run build` (usada pelo APK/EXE)
server/signal.js    servidor de sinalização WebRTC (multiplayer, ainda não usado)
electron/main.cjs   janela do jogo no Windows
scripts/copy-web.mjs  copia index.html + style.css + src/ para www/
```

**Regra de ouro:** edite sempre `src/`, nunca `www/src/`. O `www/` é sobrescrito pelo build.

```bash
npm run build     # gera www/ a partir de src/
npm start         # build + abre no Electron (Windows/PC)
npm run dist:win  # gera o .exe em dist/
```

## Controles

| Ação | PC | Celular |
|---|---|---|
| Mover | WASD / setas | analógico esquerdo |
| Olhar | mouse | arrastar o lado direito |
| Atirar | botão esquerdo (segure para armas automáticas) | botão ATIRAR |
| Pular | Espaço | PULAR |
| Dash / deslize | Shift | DASH |
| Trocar arma | 1 a 6 | botões embaixo |
| Recarregar | R | RECARREGAR |
| Parede de gelo | Q | GELO |

## Modos

- **Sobrevivência**: inimigos voltam a nascer depois de alguns segundos.
- **Treino**: alvos fixos que reaparecem.
- **Squad**: 3 contra 3, rodadas, aliados que reanimam você.
- **CS**: comprar arma, plantar/desarmar bomba, rodadas com placar.

## Estado atual

Protótipo jogável. O que já foi corrigido na última limpeza:

- `www/src/allies.js` estava corrompido (uma URL colada no meio do código) e derrubava
  o jogo inteiro no carregamento;
- o projeto tinha **duas cópias divergentes** do código (`src/` e `www/src/`);
- o `index.html` da raiz havia sido trocado pelo servidor de sinalização, e o
  `npm run build` copiava esse arquivo para `www/` (o que quebrava o APK);
- o modo Squad chamava `enemies.reset()`, que não existia — travava no início da rodada;
- no CS, os aliados travavam o jogo com `enemies.list is not iterable`: o `allies.js`
  recebia os argumentos na ordem errada (o `update` esperava o jogador e recebia o inimigo);
- os aliados (Squad e CS) não tinham animação: agora as pernas balançam ao andar;
- o aviso de caído do Squad (30 s esperando resgate, com barra de progresso) tinha sumido
  junto com a cópia antiga do `main.js` — foi refeito, e enquanto está caído o jogador
  não anda, não pula, não dá dash e não atira;
- o dash atravessava paredes;
- no PC, segurar o botão do mouse dava um tiro só nas armas automáticas.

## Licença

Veja [LICENSE](LICENSE).
