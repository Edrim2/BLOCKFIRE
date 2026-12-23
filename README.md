# BLOCKFIRE · Edição de Natal 🎄

<p align="center">
  <img src="assets/branding/icone-192.png" width="120" alt="BLOCKFIRE" style="border-radius:24px">
</p>

**Versão atual: 2.6.0** · [Baixe e jogue](#baixe-e-jogue) · [Novidades](CHANGELOG.md)

FPS 3D low-poly (estilo blocos) feito em JavaScript + [Three.js](https://threejs.org/),
para **navegador, Android (APK) e Windows (EXE)**.

A cidade começa nevada e enfeitada para o Natal (céu de inverno, chão e telhados com
neve, pinheiros com luzes, presentes, bonecos de neve, trenó com rena, guirlandas,
pista de gelo e neve caindo), mas o tema pode ser desligado nas configurações.

Dá para jogar sozinho contra bots em vários modos ou **online com amigos**:

- na **mesma rede Wi-Fi**, com servidor LAN local;
- **pela internet**, cada um na sua própria rede/cidade, sem servidor próprio obrigatório.

## 🎬 Gameplay (vídeo)

[![Assistir BLOCKFIRE no YouTube](https://img.youtube.com/vi/pEauByksAe8/hqdefault.jpg)](https://youtu.be/pEauByksAe8)

> ▶️ Clique na imagem para assistir no YouTube.

## Baixe e jogue

| Onde | O que baixar |
|---|---|
| 📱 **Android (APK)** | [Releases](https://github.com/Edrim2/BLOCKFIRE/releases/latest) → `BLOCKFIRE-vX.apk` (versão normal) |
| 🔐 **Android DEV** | Releases → tag `-dev` → APK de desenvolvedor (pede a senha) |
| 🪟 **Windows 10+** | [Releases](https://github.com/Edrim2/BLOCKFIRE/releases/latest) → `BLOCKFIRE-vX.exe` (ou Actions → *Build BLOCKFIRE Windows EXE*) |
| 🪟 **Windows 7** | Releases → `BLOCKFIRE-vX-Windows7-Legacy.exe` (build legado) |
| 🐧 **Linux (Kubuntu/Ubuntu)** | [Releases](https://github.com/Edrim2/BLOCKFIRE/releases/latest) → `BLOCKFIRE-vX.AppImage` (recomendado) ou `.deb` |
| 🌐 **Navegador** | Clone o projeto e rode `npm run serve` → <http://127.0.0.1:8080> |

Quem já tem o jogo pode atualizar pelo botão **VERIFICAR ATUALIZAÇÃO** nas configurações.
O APK novo é instalado **por cima** do antigo (o progresso fica no aparelho).

**Linux (Kubuntu/Ubuntu):** o jeito mais fácil é o **AppImage**. Baixe, dê permissão e rode:
```bash
chmod +x BLOCKFIRE-*.AppImage
./BLOCKFIRE-*.AppImage
```
Também há pacote `.deb` (instala com `sudo dpkg -i BLOCKFIRE-*.deb`).

## Linux ARM64

Se você usa o BLOCKFIRE em um celular com **Linux via Termux** (ou outro dispositivo ARM64), use a versão **ARM64**:

1. Baixe `BLOCKFIRE-v2.5.5-arm64.AppImage` na [release mais recente](https://github.com/Edrim2/BLOCKFIRE/releases/latest).
2. No terminal do Linux dentro do Termux:
   ```bash
   chmod +x BLOCKFIRE-v2.5.5-arm64.AppImage
   ./BLOCKFIRE-v2.5.5-arm64.AppImage
   ```

Se o AppImage não abrir no Termux (precisa de servidor X11/Termux:X11 e libs do sistema), jogue pelo **navegador** no próprio Linux do Termux:

```bash
sudo apt update && sudo apt install -y nodejs git
git clone https://github.com/Edrim2/BLOCKFIRE.git
cd BLOCKFIRE
npm install
npm run serve
```

Abra então **http://127.0.0.1:8080** no navegador daquele Linux — é o mesmo jogo da versão desktop, sem precisar de arquivo ARM64 baixado.


## Índice

- [Como rodar](#como-rodar)
- [Downloads e atualizações](#downloads-e-atualizações)
- [Modos de jogo](#modos-de-jogo)
- [Online no Wi-Fi (LAN) e pela internet](#online-no-wi-fi-mata-mata-até-8-jogadores-e-pela-internet)
- [Online pela internet](#online-pela-internet-wi-fis-e-cidades-diferentes)
- [Progressão, missões, conquistas e passe](#progressão-missões-conquistas-e-passe)
- [Personagem, skins e acessórios](#personagem-skins-e-acessórios)
- [Arsenal](#arsenal)
- [Controles](#controles)
- [Configurações e desempenho](#configurações-e-desempenho)
- [Perfil e salvamento](#perfil-e-salvamento)
- [Versão desenvolvedor (DEV)](#versão-desenvolvedor-dev)
- [NEXORA](#nexora)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Desenvolvimento e testes](#desenvolvimento-e-testes)
- [Limitações conhecidas](#limitações-conhecidas)
- [Licença](#licença)

## Como rodar

### Navegador (jeito mais rápido)

O jogo usa módulos ES, então precisa de um servidor local — abrir o `index.html`
com dois cliques não funciona (o navegador bloqueia os `import`).

```bash
npm run serve
```

Depois abra <http://127.0.0.1:8080>. O `tools/serve.mjs` também faz proxy da NEXORA
local em `/nexora/*`.

Também é possível usar um servidor estático simples (`npx http-server . -p 8080` ou
`python3 -m http.server 8080`), abrindo mão do online LAN/navegador e do proxy da NEXORA.

### Windows (Electron)

```bash
npm start
```

Isso gera o `www/` e abre o jogo no Electron. Para gerar o executável:

```bash
npm run dist:win
```

### Android (APK) e PCs/builds automatizados

Os workflows em `.github/workflows/` geram o APK normal, o APK DEV e o EXE do Windows
a cada push na branch `main`:

| Workflow | Artefato | Observação |
|---|---|---|
| `Build BLOCKFIRE APK` | `BLOCKFIRE-APK` | versão normal do jogador |
| `Build BLOCKFIRE APK (DEV)` | `BLOCKFIRE-APK-DEV` | exige a senha de desenvolvedor |
| `Build BLOCKFIRE Windows EXE` | `BLOCKFIRE-Windows` | build para Windows 10+ |
| `Build BLOCKFIRE Windows EXE (Legacy, Windows 7)` | `BLOCKFIRE-Windows-Legacy-Win7` | build legado com Electron 22 (Windows 7/8) |

As páginas de **Releases** do GitHub publicam os APKs das versões estáveis nas duas
variantes: normal e DEV.

## Downloads e atualizações

O botão **VERIFICAR ATUALIZAÇÃO**, nas configurações, consulta o `update.json` publicado
na branch `main`, compara a versão do jogo e avisa quando há novidade. Se existir uma
versão mais nova, o botão muda para **BAIXAR NOVA VERSÃO** e abre o APK da release.

Importante: o jogo **não se atualiza sozinho**. O Android exige baixar o APK novo e
instalá-lo por cima do anterior. As versões do `package.json`, do `GAME_VERSION` em
`src/settings.js` e do `update.json` precisam andar juntas (isso é verificado por teste).

## Modos de jogo

### Sobrevivência

Inimigos atacam, derrubam você e voltam a nascer. Quanto mais abates, melhor. Conta
para missões/conquistas e para as estatísticas salvas.

### Treino de tiro

Sem inimigos. Alvos fixos reaparecem para você treinar mira, armas e utilitários.

### Squad

5×5 por rodadas no mapa híbrido do Squad: zona que fecha em fases, suprimentos pelo
mapa, aliados com papéis próprios e sistema completo de **caído/reviver** — quem cai
espera até 30 s por socorro, com parede de gelo de cobertura; sem ninguém de pé, o time
perde a rodada. Primeiro time a **7 pontos** vence a partida. A zona causa dano maior a
cada fase e a rodada tem limite de tempo (vence quem estiver com mais gente de pé).

### CS

5 contra 5 com bomba, inspirado no estilo Counter-Strike:

- você e seus aliados são **T** e plantam nos sites **A/B**;
- economia completa: bônus de derrota, recompensa por abate, colete, capacete,
  kit de desarme e utilitários;
- compra travada na fase de freeze, bomba com pickup/plant/desarmar, bipes e cronômetro;
- radar, killfeed, placar (Tab) e letras **A/B flutuantes** sobre os sites;
- primeiro a **7 rodadas** vence;
- mapas: **Poeira, Estação, Usina, Neve e Porto** (escolha no menu ou deixe aleatório).

### Mata-mata online

Até 8 jogadores em salas com código, no modo LAN ou pela internet (detalhes nas seções
seguintes). Tem lobby (o host começa a partida), bots para completar a sala, duração e
abates configuráveis, chat de texto/frases rápidas, emotes, tela de resultados com pódio
e revanche no lobby.

### Zumbis

Hordas sem fim na cidade:

- ondas progressivas com mistura de **normais, corredores rápidos e tanques**;
- **CHEFÃO** a cada 5 ondas (+50 XP ao derrotar);
- aviso sonoro/visual a cada onda; sua melhor onda fica registrada na experiência (XP/conquistas).

### Sniper

Só a arma SNIPER liberada, contra inimigos que renascem. Um tiro por vez, mira com zoom.

### Battle Royale

20 vivos (você + 19 bots) espalhados pela cidade:

- loot pelo chão: **cura**, **munição** e **troca de arma**;
- zona em 6 fases, com centro que se move e dano crescente (2 → 35/s);
- último de pé vence; sua melhor colocação fica salva;
- minimapa mostra a zona e os pontos ao redor.

### Dominação

Você + 3 aliados contra 5 inimigos. Segure os pontos **A, B e C** (anéis e faróis
coloridos mostram o dono); cada ponto segurado pontua por segundo. Primeiro a **100
pontos** vence (ou o líder aos 5:00). Os aliados avançam para os pontos por conta própria
quando não há inimigo por perto.

### Equipes 4×5

Você + 3 aliados contra 5 inimigos, primeiro time a **20 abates** vence. Você renasce
em 3 s após cair; os bots mortos voltam pelo sistema normal de renascimento/reviver.

### GUERRA

Batalha campal por equipes na cidade — você + 4 aliados contra 8 inimigos:

- primeiro time a **30 abates** vence (ou o líder aos 8:00);
- **carros dirigíveis com metralhadora**: chegue perto, toque em **ENTRAR NO VEÍCULO**
  (ou tecla `E`), dirija com WASD/analógico em câmera de terceira pessoa, atropele e
  atire da cabine; os carros inimigos atiram sozinhos com a metralhadora embarcada;
- veículos têm **300 de vida**: explodem danificando a área ao redor e renascem em 20 s;
- **caças autônomos** cruzam o céu fazendo curvas, mergulham para bombardear alvos e
  mudam de rota/altitude;
- botão **✈ APOIO AÉREO**: chama 3 bombas no ponto para onde você está olhando (30 s de recarga);
- você renasce no QG em 3 s; soldados mortos dos dois times voltam em 6 s;
- os botões de veículo e ataque aéreo são **editáveis no Editor de HUD**.

### Arenas para os outros modos

Além dos mapas próprios do CS, dá para jogar **Sobrevivência, Zumbis, Sniper, Dominação
e Equipes** dentro dos mapas de CS (linha **ARENA** no menu de modos). O padrão continua
sendo a **Cidade** — nada do jogo original muda se você não escolher outra arena.

### Dificuldades

O menu de modos tem seletores de dificuldade dos inimigos e do seu time (Fácil/Normal/
Difícil), usados nos modos com bots conforme a lógica de cada modo.

## Online no Wi-Fi (LAN, mata-mata até 8 jogadores)

1. No aparelho do host (PC ou celular), rode:

   ```bash
   npm run lan
   ```

   Ele serve o jogo na rede local e imprime um endereço tipo
   `http://192.168.0.10:8080`. **Deixe esse terminal aberto** — é ele que mantém a sala.

2. Nos outros aparelhos (mesmo Wi-Fi), abra esse endereço no navegador.
3. No menu → **MATA-MATA ONLINE → 1 · MESMO WI-FI**: o host toca **CRIAR SALA NESTE WI-FI**
   e passa o código (5 caracteres; o código da sala também aparece no topo da tela durante
   a partida); os amigos digitam o código e tocam **ENTRAR NESTE WI-FI**.
4. Cada um simula o próprio jogador; o servidor repassa posição/mira/tiros,
   controla vida (tiro na cabeça = dano ×2,5), abates/mortes e o renascimento
   (3 s, em ponto longe dos demais).

No APK/Electron não há endereço web: informe o campo **IP do host:porta**
(ex.: `192.168.0.10:8080`) na mesma tela. Na LAN, todo mundo precisa estar na mesma
rede local; há bots, chat rápido/de texto e emotes. Se o host fechar o servidor, a sala cai.

## Online pela internet (Wi-Fis e cidades diferentes)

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

- o aparelho do host vira o coordenador da sala;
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

### Lag, distância e qualidade da conexão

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

### Recursos sociais do online

- Lobby com lista de jogadores e botão de início apenas para o host;
- finalidade da partida por abates ou tempo, tela de resultados com pódio,
  revanche de volta ao lobby e botão de menu;
- bots automáticos para completar ou entreter a sala enquanto amigos não chegam
  (eles saem quando jogadores de verdade entram, conforme a configuração);
- chat rápido com frases prontas **e texto livre** (Enter envia; tecla `T` no PC);
- balãozinho sobre o avatar de quem falou/emotou e feed de mensagens;
- **emotes físicos**: acenar, dançar e pular são animados no avatar dos outros jogadores;
- **convite rápido**: botão no lobby copia/compartilha a mensagem pronta com modo e código;
- **amigos salvos neste aparelho**: salve nome/código/modo (e IP, na LAN) e entre na sala
  do amigo com um toque;
- **reconexão automática**: se a conexão cair no meio da partida, o jogo tenta voltar
  para a mesma sala algumas vezes antes de encerrar;
- **parede de gelo visível para todos**: a parede criada por um jogador aparece nos
  outros aparelhos da sala (validada perto de quem criou, com tamanho e recarga limitados);
- **dominação online**: na sala em modo dom, os pontos A/B/C da cidade ficam no
  servidor/host, cada ponto segurado soma ao time e vence quem chegar a 100 pontos
  (o placar grande da tela mostra A × B e os pontos aparecem no minimapa);
- **anti-cheat básico no modo internet**: o host valida os tiros/acertos repassados
  (origem perto do autor, alcance de 180 m, dano 1–100 e limite de taxa), como o
  servidor LAN já fazia.

## Progressão, missões, conquistas e passe

O jogo salva perfil e progresso **localmente** (veja “Perfil e salvamento”):

- **Nível e XP (1–20):** abates, vitórias de rodada/partida, sobrevivência e participação
  rendem XP; o nível aparece no perfil com barra de progresso e título
  (**Recruta → Caçador → Lenda**);
- **Prestígio:** ao atingir o nível máximo, é possível voltar ao nível 1 ganhando uma
  **estrela permanente** no perfil/lobby. Os desbloqueios já ganhos permanecem liberados;
- **Missões diárias e semanais:** 3 diárias (viram à meia-noite) e 2 semanais (segunda a
  domingo), escolhidas deterministicamente pela data. Métricas incluem abates, dano,
  tiros na cabeça, utilitários, rodadas vencidas, partidas online e partidas de
  sobrevivência. Missão completa pode ser resgatada por XP na tela de missões;
- **Conquistas:** 11 troféus permanentes (Primeiro Sangue, Centenário, Milênio,
  Franco-atirador, Vitorioso, Online!, Sobrevivente, Caçador de Zumbis, Estrela em
  Ascensão, Máximo! e Renascido), cada um pagando +25 XP ao desbloquear;
- **Passe de Temporada:** trilha mensal por “nível de carreira” (nível atual + 20 por
  prestígio), com faixas de XP e três pinturas de arma exclusivas do passe
  (**Céu, Floresta e Rosa Choque**). Resgates reiniciam a cada mês.
- **Amizade online:** painel **JOGADORES** (Configurações, durante o online) lista quem
  está na sala, mostra seu código pessoal de amigo e seus amigos salvos. O pedido de
  amizade aparece no canto da tela do outro jogador com **ACEITAR/RECUSAR** e a lista
  fica salva neste aparelho (`src/friends.js`).

## Personagem, skins e acessórios

A tela **PERSONAGEM / SKINS** é um vestiário 3D: o boneco fica girando no palco
vestindo a skin selecionada, com seu efeito de partícula. Dá para arrastar para
girar e usar rolagem/pinça para aproximar ou afastar a câmera. Cartões bloqueados
também podem ser provados no boneco antes do desbloqueio.

- **10 skins de personagem** desbloqueáveis por nível (Padrão, Natalino, Gelo, Neon,
  Dourado, Magma, Sombra, Fantasma, Lenda e Galáxia), com cores próprias no avatar online;
- **pinturas de arma** para o corpo das armas de fogo (inclui Magma, Neon, Galáxia e
  as exclusivas do passe);
- **acessórios de arma** combináveis (Mira Red Dot, Carregador Rápido, Mira Laser,
  Coronha Estável, Supressor e Gatilho Leve), com efeitos reais de dispersão, recuo e recarga;
- **acessórios de personagem** em 3 slots combináveis:
  - chapéu: Gorro Verde, Capacete, Chifres e Auréola;
  - rosto: Óculos Escuros, Máscara e Viseira Neon;
  - costas: Mochila, Mochila Dourada e Asinhas;
- **efeitos de partícula por tema natural**: lava sobe na Magma, neve cai no Gelo,
  confetes no Natalino, brilhos na Dourada/Lenda, energia no Neon, fumaça na Sombra,
  névoa no Fantasma e estrelas na Galáxia — na arma em primeira pessoa e no avatar online;
- sem avaliar vantagem de jogo: skins/acessórios de personagem são visuais; acessórios
  de arma têm apenas os efeitos descritos nas cartas.

## Arsenal

Armas de fogo/utilitários atuais:

- **Pistola** — semiautomática;
- **Rifle** — automática;
- **Espingarda** — vários projéteis, curta distância;
- **Submetralhadora (SMG)** — cadência alta;
- **Sniper** — zoom e alto dano;
- **LMG** — metralhadora leve de pente grande;
- **Granada HE, Molotov, Flashbang e Smoke** — utilitários arremessáveis;
- **Parede de gelo** — tecla `Q` / botão **GELO**.

No CS, a LMG e os demais itens entram no sistema de compra/economia. Pinturas,
acessórios e o efeito de skin equipados valem para as armas de fogo.

## Controles

| Ação | PC | Celular |
|---|---|---|
| Mover | WASD / setas | analógico esquerdo |
| Correr | Shift (segure) | analógico todo para a frente |
| Olhar / mirar | mouse; botão direito no ADS/sniper | arrastar o lado direito |
| Atirar | botão esquerdo (segure nas automáticas) | botão ATIRAR |
| Pular | Espaço | PULAR |
| Agachar / deslizar | C (agachar correndo desliza) | DASH (desliza) |
| Trocar arma | teclas 1–9 / 0 ou slots | botões embaixo |
| Recarregar | R | RECARREGAR |
| Parede de gelo | Q | GELO |
| Comprar no CS | B | COMPRAR |
| Placar do CS | Tab | botão/input do HUD do CS quando disponível |
| Utilitários no CS | G HE · F Flash · X Smoke · V Molotov | botões do HUD do CS |
| Chat online | T abre o menu; Enter envia texto | botão FALAR |
| Veículo na GUERRA | E entrar/sair; WASD dirige | botão contextual de veículo |
| Ataque aéreo na GUERRA | botão na tela | botão ✈ APOIO AÉREO |
| NEXORA (IA local) | N | botão NEXORA |

Na primeira partida, um tutorial rápido aparece na tela (dispensável no botão ENTENDI).
O botão **▶ JOGAR RÁPIDO** no menu volta ao último modo usado.

## Configurações e desempenho

Em **CONFIG** (na tela inicial ou durante a partida):

- sensibilidade, volume, resolução e distância de visão;
- qualidade gráfica: **Baixo, Médio, Alto, Automático (por FPS)**, **🥔 Modo Batata** e
  **🍃 Modo Leve (1 GB de RAM / Android 8)**;
  - **Automático**: mede o FPS e sobe/desperce a resolução em faixas;
  - **Batata**: resolução mínima, visão encurtada, sem neve/partículas/efeitos de skin
    e minimapa mais lento — feito para espremer FPS em aparelhos fracos;
  - **Leve** (extensão de compatibilidade): tudo do Batata e mais — resolução 0,5,
    visão de 80 m, música desligada, sem neve nem efeitos de partícula dos avatares
    remotos e minimapa a cada 0,5 s. Para aparelhos antigos de pouca memória; em
    aparelho com ≤ 2 GB o jogo sugere ligá-lo sozinho;
- **Mostrar FPS**: contador opcional no HUD;
- **Tema de Natal**: liga/desliga neve, decoração, céu/chão de inverno e gorros.
  Ao trocar, o jogo recarrega sozinho para remontar o mundo;
- **Música**: loop ambiente sintetizado (C–G–Am–F), sem arquivos externos, com liga/desliga;
- **Mira**: cor e tamanho do ponto central;
- **Tremor da câmera**: desligável (acessibilidade, para quem sente enjoo);
- **Mão dos controles** (canhoto) e **giroscópio** opcional com sensibilidade própria;
- **Editor de HUD**: arrasta e redimensiona ATIRAR, PULAR, RECARREGAR, analógico,
  munição/slots e vida — além dos botões de **VEÍCULO** e **ATAQUE AÉREO** durante a GUERRA;
- **Verificar atualização**: consulta o `update.json` do repositório e, havendo versão
  nova, oferece baixar o APK da release;
- sair da partida.

Feedback mobile: vibração ao acertar, ao tomar dano e ao subir de nível (quando o aparelho suporta).

## Perfil e salvamento

- Login local com **nome + PIN de 4 dígitos**; o PIN é salvo com hash simples de FNV
  (conforto local, **não é segurança forte** nem substitui conta online);
- em APK, o progresso também é gravado em `BLOCKFIRE/progresso.json` na pasta Documentos
  via Capacitor Filesystem; no navegador, fica no `localStorage`;
- exportar/importar progresso está disponível na tela de login (arquivo JSON);
- o painel DEV tem exportação/importação de **projeto** mais ampla (configurações,
  progresso/skins, estatísticas, squad, HUD, nome/perfil, dificuldades/mapa e último host LAN).
  Esse arquivo inclui o perfil/hashi do PIN: não compartilhe publicamente;
- estatísticas, missões/conquistas/passe, amigos salvos, layout do HUD e último modo
  são salvos **neste aparelho**. Desinstalar o app ou limpar os dados pode apagar o progresso local.

## Versão desenvolvedor (DEV)

As releases publicam duas variantes da mesma versão:

- **normal**: abre direto, para jogadores;
- **DEV**: abre pedindo a senha do desenvolvedor. A senha correta libera o jogo;
  a incorreta fecha o app (no APK, via plugin Capacitor App; no navegador, tenta
  `window.close()`). A comparação usa SHA-256 em `src/devgate.js`, sem a senha em texto puro.

Depois de entrar na DEV, um botão **🛠 DEV** ao lado do CONFIG (atalho **F8** no PC)
abre o painel de desenvolvimento:

- **Projeto**: exportar/importar o estado salvo do jogo em JSON (baixar/copiar/abrir arquivo);
- **Jogador**: +100/+1000 XP, +1 nível, nível 10, desbloquear tudo, prestígio e zerar;
- **Skins/pinturas/acessórios**: equipar qualquer item ignorando o nível;
- **Partida**: vida cheia/infinita, munição infinita, dinheiro no CS e matar todos;
- **Mundo**: sliders de velocidade do jogador, gravidade, FOV e tempo do jogo;
  congelar inimigos, teleportar para centro/spawn, spawnar inimigo e renascer;
- o painel pausa o jogo enquanto está aberto.

Builds:

```bash
npm run build       # normal (sem portão)
npm run build:dev   # DEV (portão ligado somente na cópia www/)
```

> A senha protege contra abertura casual do APK, mas não é segurança de nível bancário:
> qualquer cliente distribuído pode, em princípio, ser inspecionado/modificado. Não trate
> builds do cliente como cofre.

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

## Estrutura do projeto

```text
index.html              página do jogo (é isso que abre no navegador)
style.css               estilos base do HUD
update.json             versão/canal consultado pelo botão de atualização
src/                    código-fonte do jogo  ← é aqui que se mexe
  main.js               loop principal, câmera, HUD, integração dos modos e online
  world.js              cidade, prédios, alvos, janelas e decoração de Natal
  player.js             física do jogador (pulo, corrida, deslize, colisão)
  controls.js           teclado, mouse e joystick virtual
  weapons.js            arsenal, utilitários, gelo, áudio sintetizado, partículas/FX
  enemies.js            inimigos com IA, socorro entre eles e dano ao jogador
  allies.js             aliados com papéis, objetivo opcional e reviver
  revive.js             regras compartilhadas de caído/socorro/cobertura
  squad.js              modo Squad (rodadas, zona, suprimentos, aliados)
  cs.js                 modo CS visual/HUD/rodadas/bomba
  cs-rules.js           regras puras do CS (economia, loja, dano, bomba, bots)
  cs-maps.js            dados dos 5 mapas do CS (Poeira, Estação, Usina, Neve, Porto)
  battle-royale.js      Battle Royale (loot, zona e vitória)
  teammodes.js          Dominação e Equipes 4×5 contra bots
  guerra.js             GUERRA (veículos, metralhadoras, caças, bombas, ataque aéreo)
  zombies.js            Zumbis (tipos, ondas e chefão)
  menu.js               menu, lobby, amigos, missões, conquistas/passe e vestiário
  login.js / save.js    perfil com PIN e progresso local/arquivo
  settings.js           configurações, qualidade/FPS/música e checagem de versão
  hud-editor.js         arrastar/redimensionar elementos do HUD
  progression.js        nível/XP, prestígio, skins, pinturas, acessórios e efeitos (FX)
  missions.js           missões diárias/semanais determinísticas por data
  achievements.js       conquistas/troféus permanentes
  seasonpass.js         Passe de Temporada mensal
  music.js              música ambiente sintetizada
  christmas.js          neve 3D do mundo + neve 2D dos menus (tema de Natal)
  devgate.js            portão de senha da build DEV
  devpanel.js           painel DEV (cheats/ferramentas de desenvolvimento)
  devproject.js         exportar/importar projeto (estado salvo) no painel DEV
  net/online.js         cliente WebSocket do mata-mata LAN
  net/wan.js            cliente WebRTC/P2P do online pela internet (host coordena)
  net/remote-players.js avatares online, acessórios, FX e animações de emote
  nexora/               IA local no jogo (painel N) + contrato do llama.cpp
  inventory.js, inventory-ui.js, loot.js
                          módulos legados, sem ligação com o loop atual do jogo
www/                    cópia gerada por `npm run build` (usada pelo APK/EXE)
server/lan-game.mjs     servidor autoritativo do mata-mata LAN (salas/bots/placar)
server/signal.js        servidor de sinalização WebRTC antigo/legado
electron/main.cjs       janela do jogo no Windows + proxy da IA local
tools/serve.mjs         servidor web local (`npm run serve`) e LAN (`npm run lan`)
tools/nexora-dev.mjs    NEXORA Dev: análise, plano, testes e relatório
scripts/copy-web.mjs    copia index.html + style.css + src/ para www/
scripts/make-dev.mjs    liga o portão DEV e o título DEV na cópia www/
.github/workflows/      builds do APK normal, APK DEV e EXE do Windows
docs/                   Nexora e compatibilidade/conversão de mapas
```

**Regra de ouro:** edite sempre `src/`, nunca `www/src/`. O `www/` é sobrescrito pelo build.

## Desenvolvimento e testes

```bash
npm run build       # gera www/ a partir de src/
npm run build:dev   # gera www/ DEV (portão ligado na cópia)
npm start           # build + abre no Electron (Windows/PC)
npm run serve       # navegador em 127.0.0.1:8080 (+ proxy Nexora)
npm run lan         # navegador + online LAN para a rede local
npm run dist:win    # gera o .exe em dist/
npm test            # suíte Node (regras puras, mapas, servidores e clientes)
npm run check       # testes + build
```

A suíte cobre, entre outros: regras/economia do CS, validação dos 5 mapas, integração de
uma partida de CS, física/corrida/deslize, servidor LAN (salas, bots, revanche, chat),
URL do cliente online, WAN/portão DEV, progresso/prestígio, missões, conquistas, passe,
efeitos de skin, música (constantes), zona do Squad, BR, Dominação/Equipes, Zumbis 2.0,
Guerra e consistência de versão.

## Requisitos e tamanhos

Medidos no build da v2.3.0:

| Build | Tamanho |
|---|---|
| APK (normal e DEV) | **~4,0 MB** (instala ocupando ~10 MB) |
| EXE do Windows (artefato do Actions) | **~106 MB** (Electron portable) |
| Navegador | 0 instalação (Three.js/PeerJS por CDN) |

| | Mínimo | Médio | Recomendado |
|---|---|---|---|
| Android | Android 8+ com WebView atualizada, 1 GB RAM (Modo Leve), OpenGL ES 2.0, ~50 MB livres | Android 9–11, 3–4 GB RAM | Android 12+, 6–8 GB RAM |
| Windows | Windows 7 (build **Legacy**), 1 GB RAM, 64-bit | Windows 10, 4–8 GB RAM | Windows 11, 8 GB+ RAM, GPU com WebGL |
| Online | Wi-Fi na mesma rede (LAN) | Wi-Fi estável | Internet estável para “Wi-Fis diferentes” |

O mínimo técnico do Android é `minSdk 22` (Android 5.1), mas na prática o jogo precisa de
WebView moderna (WebGL, módulos ES e WebRTC no online) — Android 8+ é o alvo real.
O Windows 7 só roda na build **Legacy** (Electron 22, Chromium antigo, sem as atualizações
de segurança do Chromium novo).

## Limitações conhecidas

- **Online pela internet:** não há servidor central nem matchmaking público; salas são
  encontradas pelo código compartilhado host↔convidados via PeerJS/WebRTC. Redes com
  CGNAT simétrico ou políticas muito restritas podem falhar na conexão direta.
- **Confiança no modo internet:** o host agora valida alcance, dano e taxa dos tiros, mas a
  vida/spawn de cada jogador continua cuidada pelo próprio aparelho e repassada pelo host —
  é um modo para amigos, não um ambiente competitivo anti-cheat completo.
- **NEXORA no Android:** o painel existe, mas o plugin/servidor nativo da IA local ainda
  não está incluído no APK; sem llama.cpp acessível, ele mostra indisponível.
- **Salvamento local:** progresso/skins/missões ficam no aparelho (e no arquivo de
  progresso exportável). Não há conta na nuvem nem sync entre dispositivos além de
  exportar/importar manualmente.
- **Modos por equipes/Guerra contra bots:** Dominação, Equipes 4×5 e Guerra são
  experiências contra bots. O online público continua sendo Mata-mata FFA (LAN ou internet).
- **Legado:** `server/signal.js` e os módulos de inventário/loot são código antigo não
  ligado ao fluxo atual; `docs/dust2-compatibilidade.md` é apenas análise (a conversão
  de_dust2 ainda não foi iniciada).
- **Tema de Natal:** desligar o tema troca o mundo para o dia comum, mas é um tema visual
  do mapa/cidade e personagens; mapas de CS mantêm seus materiais próprios.
- **Aparelhos antigos (extensão de compatibilidade):** o Modo Leve e a build Legacy
  buscam rodar em Android 8 / Windows 7 com 1 GB de RAM, mas isso é *melhor esforço*:
  a WebView/Chromium antigos podem travar em partidas online ou em mapas pesados.
  Não há garantia de FPS estável em 1 GB.

## Licença

Veja [LICENSE](LICENSE).
