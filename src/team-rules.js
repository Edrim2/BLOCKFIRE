// Regras de equipe do online (puras, compartilhadas pelo servidor e pelo cliente).
//
// O host escolhe o modo da sala: 'ffa' (padrão), 'tdm' (equipes) ou
// 'dom' (dominação). Em equipes/dominação cada jogador recebe um time
// (A ou B), nasce do lado do seu time, não pode se acertar (sem fogo amigo)
// e o abate soma para o time. Na dominação existem pontos fixos no mapa CS.

export const TEAM_MODES = ['ffa', 'tdm', 'dom'];
export const TEAM_NAMES = { A: 'Time Azul', B: 'Time Vermelho' };
export const TEAM_COLORS = { A: 0x37b6ff, B: 0xff5252 };

export const ONLINE_MODES = {
  ffa: { name: 'MATA-MATA (todos contra todos)' },
  tdm: { name: 'EQUIPES (A × B)' },
  dom: { name: 'DOMINAÇÃO (A × B pelos pontos)' }
};

// Normaliza o modo vindo da sala (qualquer valor estranho vira ffa).
export function sanitizeTeamMode(raw) {
  return TEAM_MODES.includes(raw) ? raw : 'ffa';
}

// Time do novo jogador: o lado com menos gente (empate -> A). No ffa não há time.
export function assignTeam(mode, players) {
  if (sanitizeTeamMode(mode) === 'ffa') return null;
  let a = 0;
  let b = 0;
  for (const p of players || []) {
    if (p.team === 'A') a++;
    else if (p.team === 'B') b++;
  }
  return a <= b ? 'A' : 'B';
}

// Um tiro pode acertar o alvo? Nunca no companheiro de time.
export function canDamage(attackerTeam, targetTeam, mode) {
  if (sanitizeTeamMode(mode) === 'ffa') return true;
  if (!attackerTeam || !targetTeam) return true;
  return attackerTeam !== targetTeam;
}

// Mesmo time (usado para pintar avatares e ignorar fogo amigo).
export function sameTeam(teamA, teamB) {
  return !!teamA && !!teamB && teamA === teamB;
}

// Placar por time a partir do placar individual.
export function teamScores(scoreboard) {
  const out = { A: { kills: 0, deaths: 0 }, B: { kills: 0, deaths: 0 } };
  for (const p of scoreboard || []) {
    const team = p.team === 'A' || p.team === 'B' ? p.team : null;
    if (!team) continue;
    out[team].kills += Number(p.kills) || 0;
    out[team].deaths += Number(p.deaths) || 0;
  }
  return out;
}

// Pontos de nascimento por time (no servidor LAN usa os SPAWNS lá; aqui
// ficam os lados padrão do mapa: A ao sul, B ao norte da cidade).
export const TEAM_SPAWN_SIDES = {
  A: { x: 0, z: 150 },
  B: { x: 0, z: -150 }
};
