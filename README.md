# BLOCKFIRE · Edição de Natal 🎄

FPS 3D low-poly (estilo blocos) feito em JavaScript + [Three.js](https://threejs.org/), para
navegador, Android (APK) e Windows (EXE). A cidade está nevada e enfeitada para o Natal
(pinheiros com luzes, presentes, bonecos de neve, trenó com rena, guirlandas e neve caindo),
e dá para jogar **online com amigos na mesma rede Wi-Fi ou pela internet, cada um na sua
própria rede** (mata-mata para até 8 jogadores).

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

## Online no Wi-Fi (mata-mata, até 8 jogadores) e pela internet

1. No aparelho do host (PC ou celular), rode:

   ```bash
   npm run lan
   ```

   Ele serve o jogo na rede local e imprime um endereço tipo
   `http://192.168.0.10:8080`. **Deixe esse terminal aberto** — é ele que mantém a sala.
2. Nos outros aparelhos (mesmo Wi-Fi), abra esse endereço no navegador.
3. No menu → **MATA-MATA ONLINE**: o host toca **CRIAR SALA** e passa o código
   (5 letras/números, também fica no topo da tela durante a partida);
   os amigos digitam o código e tocam **ENTRAR NA SALA**.
4. Cada um simula o próprio jogador; o servidor repassa posição/mira/tiros,
   controla vida (tiro na cabeça = dano ×2,5), abates/mortes e o renascimento
   (3 s, em ponto longe dos demais).

No APK/Electron não há endereço web: informe o campo **IP do host:porta**
(ex.: `192.168.0.10:8080`) na mesma tela. Neste modo LAN, todo mundo precisa estar
na mesma rede local; bots, chat rápido/de texto e emotes funcionam. Se o host fechar
o servidor, a sala cai. Para jogar **sem estar no mesmo Wi-Fi**, use a opção pela
internet logo abaixo.

### Online pela internet (Wi-Fis e cidades diferentes)

Este modo serve para amigos que moram longe e usam redes diferentes — por exemplo,
três amigos em casas ou cidades diferentes, cada um no seu Wi-Fi ou nos dados móveis.
Ninguém precisa rodar `npm run lan`, abrir portas no roteador ou manter um servidor próprio.

Como jogar:

1. O host abre **MATA-MATA ONLINE → 2 · WI-FIS DIFERENTES**.
2. Antes de criar, ele pode ajustar a sala: duração, abates para vencer e quantidade
   de bots. Para jogar só entre três pessoas, escolha **Sem bots**.
3. O host toca em **CRIAR SALA PELA INTERNET** e compartilha o código de 6 caracteres
   apenas com os amigos.
4. Cada amigo abre o jogo, escolhe **2 · WI-FIS DIFERENTES**, digita o código e toca
   em **ENTRAR PELA INTERNET**.
5. No lobby, todos veem quem entrou; somente o host inicia a partida.

Como funciona por dentro:

- O aparelho do host vira o coordenador da sala;
- a nuvem pública do PeerJS ajuda os aparelhos a se encontrarem e trocarem as
  informações de conexão;
- depois disso, posição, tiros, chat e emotes trafegam principalmente em conexões
  WebRTC diretas entre os jogadores, com o host repassando as mensagens dos convidados
  entre si;
- cada aparelho simula o próprio jogador. Diferentemente do modo LAN, não há um
  servidor central validando tudo: a vida de cada jogador é cuidada pelo próprio aparelho,
  enquanto o host coordena sala, bots, placar e início/fim da partida;
- o host precisa manter o jogo aberto. Se ele sair, a sala termina (convidados tentam
  reconectar automaticamente por alguns instantes quando a conexão cai).

#### Lag, distância e qualidade da conexão

Morar a cerca de **1 km** ou **40 km** de distância, por si só, praticamente não causa lag.
O sinal na fibra percorre essas distâncias rápido demais para isso importar; o atraso real
vem principalmente da rota entre os provedores, da qualidade do Wi-Fi, de downloads/enlaces
saturados e da estabilidade da conexão do host.

- Em conexões residenciais estáveis na mesma cidade/região, a partida tende a rodar com
  atraso baixo e praticamente imperceptível.
- Atraso constante acima de aproximadamente **80–100 ms**, engasgos ou “rubber-band”
  geralmente indicam problema de rota/conexão, não a distância física entre as casas.
- O movimento remoto é suavizado por interpolação, o que disfarça pequenas variações.
- O host merece atenção especial: use Wi-Fi forte, fique perto do roteador (ou no cabo,
  se estiver no PC) e evite downloads pesados durante a partida.
- Algumas redes móveis com CGNAT simétrico, Wi-Fis corporativos ou conexões muito
  restritas podem impedir a conexão direta, mesmo com boa velocidade. Nesse caso,
  trocar o lado que hospeda ou usar outra rede pode ajudar.

O código da sala é o endereço temporário dela, não uma senha forte: compartilhe somente
com quem você quer que entre. O modo pela internet dispensa o mesmo Wi-Fi, mas exige
internet funcionando em todos os aparelhos.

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
  nexora/              IA local no jogo (painel N) + contrato do llama.cpp
  christmas.js         neve 3D do mundo + neve 2D dos menus (tema de Natal)
  net/online.js        cliente WebSocket do mata-mata Wi-Fi (LAN)
  net/wan.js           cliente WebRTC/P2P do online pela internet (host coordena a sala)
  net/remote-players.js avatares dos outros jogadores (com hitboxes p/ a arma)
www/                cópia gerada por `npm run build` (usada pelo APK/EXE)
server/signal.js    servidor de sinalização WebRTC antigo (o online atual é o lan-game)
server/lan-game.mjs salas, vida, placar e renascimento do mata-mata online (Wi-Fi)
electron/main.cjs   janela do jogo no Windows + proxy da IA local
tools/nexora-dev.mjs  NEXORA Dev: análise, plano, testes e relatório
tools/serve.mjs     servidor web local (`npm run serve`) e LAN (`npm run lan`)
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
| Correr | Shift (segure) | analógico todo para a frente |
| Olhar | mouse | arrastar o lado direito |
| Atirar | botão esquerdo (segure para armas automáticas) | botão ATIRAR |
| Pular | Espaço | PULAR |
| Agachar / deslizar | C (agachar correndo desliza) | DASH (desliza) |
| Trocar arma | 1 a 6 | botões embaixo |
| Recarregar | R | RECARREGAR |
| Parede de gelo | Q | GELO |
| NEXORA (IA local) | N | botão NEXORA |

## NEXORA

O painel **NEXORA (N)** usa IA local de verdade em `127.0.0.1:9931` (llama.cpp
compatível com OpenAI). Sem esse servidor, ele mostra indisponível e não inventa
resposta. A NEXORA não controla o jogador nem o placar.

No Electron, o jogo faz proxy de `/nexora/*` para o servidor local. No Android
atual, o plugin nativo da NEXORA ainda não está incluído.

Para o agente de desenvolvimento:

```bash
npm run nexora:status
npm run nexora:analyze
npm run nexora:test
npm run nexora:run -- "objetivo" . --authorize --mode=propose
```

Testes só rodam com `--authorize`; nada é enviado ao GitHub. Detalhes em
[`docs/nexora.md`](docs/nexora.md).

## Modos

- **Sobrevivência**: inimigos voltam a nascer depois de alguns segundos.
- **Treino**: alvos fixos que reaparecem.
- **Squad**: 3 contra 3, rodadas, aliados que reanimam você.
- **CS**: comprar arma, plantar/desarmar bomba, rodadas com placar.
- **Mata-mata online (Wi-Fi)**: até 8 jogadores na mesma rede, salas com código,
  vida/placar/renascimento controlados pelo servidor LAN (`npm run lan`).
- **Mata-mata online pela internet**: jogadores em Wi-Fis ou cidades diferentes,
  sala coordenada pelo host via PeerJS/WebRTC, sem servidor próprio obrigatório.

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
- **Edição de Natal (1.1.0)**: cidade nevada (céu de inverno, chão e telhados com neve,
  janelas quentes), pinheiros enfeitados com bolinhas e estrela, presentes nas calçadas,
  bonecos de neve, trenó com rena na calçada, pista de gelo na praça, guirlandas de luz
  entre postes, neve caindo no mundo e nos menus, gorros de Papai Noel nos bonecos e
  sinos de Natal (*jingle bells*) ao abater; menus/HUD em vermelho, verde e dourado;
- **Online via Wi-Fi**: salas com código para até 8 jogadores (`npm run lan`),
  avatares com nome e gorro, sincronização de posição/mira/tiros a ~30 Hz,
  dano/morte/renascimento com autoridade do servidor e placar de abates × mortes;
- **Corrida e deslize** (estilo Blood Strike): Shift ou analógico para a frente corre;
  agachar correndo (C) ou o botão DASH desliza e sai embalado, sem frear seco.

## Licença

Veja [LICENSE](LICENSE).
