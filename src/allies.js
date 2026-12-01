// Aliados individuais do squad. Cada um tem um papel (ataque, cobertura ou flanco)
// e decide sozinho onde andar e em quem atirar. Quando um aliado cai, fica caído por
// 30 segundos: o aliado vivo mais perto corre até ele, cria uma cobertura de gelo e
// reanima. Quem não for resgatado a tempo morre de vez.

const ROLES = ['ataque', 'cobertura', 'flanco'];
const LEASH = 26;          // distância máxima do jogador antes de voltar a acompanhar
const SHOOT_RANGE = 30;
const SEPARATION = 2.2;    // distância mínima entre aliados
const FOE_RANGE = 40;      // alcance para perceber um inimigo
const DOWN_TIME = 30;      // segundos caído antes de morrer
const REVIVE_TIME = 3;     // segundos de reanimação
const REVIVE_HP = 0.4;     // vida ao levantar (fração da vida máxima)
const RESCUE_RANGE = 60;   // alcance para o aliado correr até um caído

// Gira de um ângulo a outro pelo caminho mais curto
function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
}

export class Allies {
  c
