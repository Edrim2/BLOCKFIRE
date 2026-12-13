// Mapas do modo CS. Cada mapa é só dado: blocos, sites, nascimentos e coberturas.
// O cs.js transforma isso em InstancedMesh + colisores.
// Formato do bloco: [x, z, larguraX, altura, profundidadeZ, material, colide?]

export const MATERIALS = {
  concreto: 0xb9b6ad,
  gesso: 0xe6e2d6,
  tijolo: 0xa9563f,
  madeira: 0xa38a5c,
  metal: 0x8f98a3,
  areia: 0xd9c9a3,
  neve: 0xeef4fa,
  pinheiro: 0x1e5c33,
  vermelho: 0xc1272d,
  azul: 0x2f6fd0
};

const P = 'concreto';
const G = 'gesso';
const T = 'tijolo';
const M = 'madeira';
const ME = 'metal';
const A = 'areia';

// ---------- Mapa 1: POEIRA (inspirado no Dust) ----------
const poeira = {
  id: 'poeira',
  name: 'POEIRA',
  desc: 'A oeste, B leste, mid com portas',
  ground: [140, 184],
  tSpawn: { x: 0, z: -70 },
  ctSpawn: { x: 0, z: 70 },
  sites: { A: { x: -30, z: -44 }, B: { x: 30, z: 44 } },
  blocks: [
    // Perímetro
    [-70, 0, 2, 5, 184, G], [70, 0, 2, 5, 184, G],
    [0, -92, 140, 5, 2, G], [0, 92, 140, 5, 2, G],

    // Muro central com duas portas (mid)
    [-30, 0, 80, 3.4, 2, T], [30, 0, 80, 3.4, 2, T],
    [0, -10, 2, 3.4, 6, T], [0, 10, 2, 3.4, 6, T],

    // Corredores longos
    [-14, -30, 2, 3.4, 70, G], [14, 30, 2, 3.4, 70, G],

    // Site A (caixa fora do centro para o plantio ficar livre)
    [-35, -44, 7, 2.4, 7, M], [-20, -36, 3, 1.2, 3, M],
    [-40, -50, 2, 3.4, 12, T], [-48, -42, 6, 1.2, 6, M],
    [-36, -58, 10, 1.1, 0.6, ME],
    // A: corredor de rotação para mid
    [-24, -22, 0.6, 1.1, 10, ME],

    // Site B
    [35, 44, 7, 2.4, 7, M], [20, 52, 3, 1.2, 3, M],
    [40, 50, 2, 3.4, 12, T], [48, 42, 6, 1.2, 6, M],
    [36, 58, 10, 1.1, 0.6, ME],
    [24, 22, 0.6, 1.1, 10, ME],

    // Mid: caixas
    [-6, -20, 3, 2.2, 3, M], [6, 20, 3, 2.2, 3, M],
    [-30, 10, 4, 1.2, 2, ME], [30, -10, 4, 1.2, 2, ME],
    [-8, 34, 3, 1.4, 3, M], [8, -34, 3, 1.4, 3, M],

    // Entradas dos sites
    [-44, -30, 6, 2.6, 2, T], [44, 30, 6, 2.6, 2, T],
    [-44, 30, 6, 2.6, 2, T], [44, -30, 6, 2.6, 2, T]
  ],
  cover: [[-30, -44], [30, 44], [-6, -20], [6, 20], [0, -10], [0, 10]],
  smoke: [[-30, -32], [30, 32], [0, 0]],
  vision: [[0, -30], [0, 30]]
};

// ---------- Mapa 2: ESTAÇÃO (inspirado no Train) ----------
const estacao = {
  id: 'estacao',
  name: 'ESTAÇÃO',
  desc: 'Vagões no centro, A norte, B sul',
  ground: [150, 180],
  tSpawn: { x: -55, z: -72 },
  ctSpawn: { x: 55, z: 72 },
  sites: { A: { x: -42, z: 34 }, B: { x: 42, z: -34 } },
  blocks: [
    [-72, 0, 2, 5, 180, G], [72, 0, 2, 5, 180, G],
    [0, -90, 150, 5, 2, G], [0, 90, 150, 5, 2, G],

    // Vagões (blocos compridos de metal no centro)
    [0, 0, 12, 2.6, 26, ME],
    [-20, 8, 10, 2.6, 20, ME],
    [20, -8, 10, 2.6, 20, ME],

    // Paredes de separação com portas
    [-40, -20, 2, 3.4, 40, T],
    [40, 20, 2, 3.4, 40, T],
    [-4, -50, 40, 3.4, 2, T],
    [4, 50, 40, 3.4, 2, T],

    // Site A (norte-oeste)
    [-49, 34, 8, 2.2, 8, M], [-52, 42, 2, 3.4, 12, T],
    [-32, 44, 4, 1.2, 4, M], [-42, 52, 12, 1.1, 0.6, ME],
    [-58, 26, 6, 1.2, 6, M],

    // Site B (sul-leste)
    [49, -34, 8, 2.2, 8, M], [52, -42, 2, 3.4, 12, T],
    [32, -44, 4, 1.2, 4, M], [42, -52, 12, 1.1, 0.6, ME],
    [58, -26, 6, 1.2, 6, M],

    // Corredores laterais
    [-60, -10, 2, 3.4, 60, G], [60, 10, 2, 3.4, 60, G],
    [-30, -60, 0.6, 1.1, 14, ME], [30, 60, 0.6, 1.1, 14, ME],

    // Coberturas do meio
    [-10, -25, 4, 1.2, 4, M], [10, 25, 4, 1.2, 4, M],
    [0, 38, 5, 2.4, 2, ME], [0, -38, 5, 2.4, 2, ME]
  ],
  cover: [[0, 0], [-20, 8], [20, -8], [-42, 34], [42, -34]],
  smoke: [[0, 20], [0, -20], [-30, 0]],
  vision: [[0, 0], [-40, 0]]
};

// ---------- Mapa 3: USINA (inspirado na Nuke) ----------
const usina = {
  id: 'usina',
  name: 'USINA',
  desc: 'Mapa curto e vertical, sites próximos',
  ground: [130, 160],
  tSpawn: { x: 0, z: -68 },
  ctSpawn: { x: 0, z: 68 },
  sites: { A: { x: -40, z: -18 }, B: { x: 40, z: 18 } },
  blocks: [
    [-64, 0, 2, 5, 160, G], [64, 0, 2, 5, 160, G],
    [0, -80, 130, 5, 2, G], [0, 80, 130, 5, 2, G],

    // Bloco central maciço
    [0, 0, 26, 4.2, 26, P],
    [-26, -26, 10, 3.4, 10, P],
    [26, 26, 10, 3.4, 10, P],

    // Site A
    [-46, -18, 7, 2.4, 7, M], [-50, -10, 2, 3.4, 10, T],
    [-30, -6, 4, 1.2, 4, M], [-40, -30, 12, 1.1, 0.6, ME],

    // Site B
    [46, 18, 7, 2.4, 7, M], [50, 10, 2, 3.4, 10, T],
    [30, 6, 4, 1.2, 4, M], [40, 30, 12, 1.1, 0.6, ME],

    // Passagens
    [-34, 4, 0.6, 1.1, 16, ME],
    [34, -4, 0.6, 1.1, 16, ME],
    [-10, -42, 14, 2.6, 2, T],
    [10, 42, 14, 2.6, 2, T],

    // Coberturas
    [-18, 14, 4, 1.2, 4, M], [18, -14, 4, 1.2, 4, M],
    [-8, 34, 5, 2.2, 2, ME], [8, -34, 5, 2.2, 2, ME]
  ],
  cover: [[0, 0], [-40, -18], [40, 18], [-18, 14], [18, -14]],
  smoke: [[0, 20], [0, -20]],
  vision: [[0, 0]]
};

// ---------- Mapa 4: NEVE (praça de inverno) ----------
const neve = {
  id: 'neve',
  name: 'NEVE',
  desc: 'Praça com pista de gelo, pinheiros e trenó no A',
  ground: [150, 180],
  tSpawn: { x: 0, z: -72 },
  ctSpawn: { x: 0, z: 72 },
  sites: { A: { x: -38, z: -40 }, B: { x: 38, z: 40 } },
  blocks: [
    // Perímetro
    [-72, 0, 2, 5, 180, G], [72, 0, 2, 5, 180, G],
    [0, -90, 150, 5, 2, G], [0, 90, 150, 5, 2, G],

    // Pista de gelo na praça (só visual, sem colisão)
    [0, 0, 18, 0.3, 18, 'neve', false],

    // Pinheiros altos de cobertura (colunas verdes altas)
    [-14, -14, 2, 6, 2, 'pinheiro'], [14, 14, 2, 6, 2, 'pinheiro'],
    [-14, 16, 2, 5, 2, 'pinheiro'], [14, -16, 2, 5, 2, 'pinheiro'],
    [-58, -58, 2, 6, 2, 'pinheiro'], [58, 58, 2, 6, 2, 'pinheiro'],
    [-58, 58, 2, 6, 2, 'pinheiro'], [58, -58, 2, 6, 2, 'pinheiro'],

    // Bonecos de neve como cobertura baixa
    [0, -8, 2, 1.4, 2, 'neve'], [0, 8, 2, 1.4, 2, 'neve'],
    [-8, 0, 2, 1.4, 2, 'neve'], [8, 0, 2, 1.4, 2, 'neve'],

    // Muros com passagens
    [-30, -20, 2, 3.4, 44, T], [30, 20, 2, 3.4, 44, T],
    [-50, 30, 36, 3.4, 2, T], [50, -30, 36, 3.4, 2, T],

    // Site A: trenó vermelho e presentes (centro do site livre)
    [-38, -48, 3, 1.2, 9, 'vermelho'],
    [-28, -32, 2.4, 1.2, 2.4, M], [-48, -32, 2.4, 1.2, 2.4, M],
    [-46, -46, 2, 6, 2, 'pinheiro'],

    // Site B: trenó vermelho e presentes
    [38, 48, 3, 1.2, 9, 'vermelho'],
    [28, 32, 2.4, 1.2, 2.4, M], [48, 32, 2.4, 1.2, 2.4, M],
    [46, 46, 2, 6, 2, 'pinheiro'],

    // Coberturas do meio
    [-24, 6, 4, 1.2, 2, ME], [24, -6, 4, 1.2, 2, ME],
    [-6, -34, 3, 1.4, 3, 'neve'], [6, 34, 3, 1.4, 3, 'neve']
  ],
  cover: [[0, 0], [-38, -40], [38, 40], [-14, -14], [14, 14], [0, -8], [0, 8]],
  smoke: [[0, 18], [0, -18], [-24, 0]],
  vision: [[0, -24], [0, 24]]
};

// ---------- Mapa 5: PORTO (contêineres e guindaste) ----------
const porto = {
  id: 'porto',
  name: 'PORTO',
  desc: 'Corredores de contêineres, pilar central alto',
  ground: [150, 180],
  tSpawn: { x: -58, z: -72 },
  ctSpawn: { x: 58, z: 72 },
  sites: { A: { x: -42, z: 36 }, B: { x: 42, z: -36 } },
  blocks: [
    // Perímetro
    [-72, 0, 2, 5, 180, G], [72, 0, 2, 5, 180, G],
    [0, -90, 150, 5, 2, G], [0, 90, 150, 5, 2, G],

    // Fileiras de contêineres (corredores entre elas)
    [0, -10, 26, 2.6, 5, 'azul'], [0, 14, 26, 2.6, 5, 'vermelho'],
    [-24, 26, 5, 2.6, 22, 'azul'], [24, -26, 5, 2.6, 22, 'vermelho'],
    [0, 38, 20, 2.6, 5, 'azul'], [0, -38, 20, 2.6, 5, 'vermelho'],
    [-30, -14, 12, 2.6, 4, 'vermelho'], [30, 18, 12, 2.6, 4, 'azul'],

    // Pilar alto no centro (marco do mapa)
    [0, 0, 3, 7, 3, ME],

    // Paredes com passagens entre as fileiras
    [-36, 2, 8, 3.4, 2, T], [36, -2, 8, 3.4, 2, T],
    [-12, -26, 2, 3.4, 16, T], [12, 30, 2, 3.4, 16, T],

    // Site A (oeste-norte): contêineres ao redor, centro livre
    [-52, 36, 4, 2.6, 10, 'vermelho'],
    [-32, 44, 6, 1.2, 4, M],
    [-42, 26, 5, 1.2, 3, 'azul'],

    // Site B (leste-sul)
    [52, -36, 4, 2.6, 10, 'azul'],
    [32, -44, 6, 1.2, 4, M],
    [42, -26, 5, 1.2, 3, 'vermelho'],

    // Coberturas baixas
    [-16, -22, 4, 1.2, 3, ME], [16, 24, 4, 1.2, 3, ME],
    [-44, -6, 3, 1.4, 3, M], [44, 6, 3, 1.4, 3, M]
  ],
  cover: [[0, 0], [-42, 36], [42, -36], [0, -10], [0, 14]],
  smoke: [[-20, 0], [20, 0], [0, 26]],
  vision: [[0, 0], [-30, 20]]
};

export const MAPS = [poeira, estacao, usina, neve, porto];

export const getMap = (id) => MAPS.find((m) => m.id === id) || MAPS[0];
