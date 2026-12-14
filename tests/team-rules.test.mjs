// Regras de equipe do online: modo da sala, times, fogo amigo e placar.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignTeam,
  canDamage,
  sameTeam,
  sanitizeTeamMode,
  teamScores
} from '../src/team-rules.js';

test('modo da sala: só ffa/tdm/dom valem; qualquer outra coisa vira ffa', () => {
  assert.equal(sanitizeTeamMode('tdm'), 'tdm');
  assert.equal(sanitizeTeamMode('dom'), 'dom');
  assert.equal(sanitizeTeamMode('ffa'), 'ffa');
  assert.equal(sanitizeTeamMode('xyz'), 'ffa');
  assert.equal(sanitizeTeamMode(undefined), 'ffa');
});

test('no ffa ninguém tem time; em equipes vai para o lado com menos gente', () => {
  assert.equal(assignTeam('ffa', []), null);
  assert.equal(assignTeam('tdm', []), 'A');
  assert.equal(assignTeam('tdm', [{ team: 'A' }]), 'B');
  assert.equal(assignTeam('tdm', [{ team: 'A' }, { team: 'B' }]), 'A');
  assert.equal(assignTeam('dom', [{ team: 'A' }, { team: 'A' }, { team: 'B' }]), 'B');
});

test('sem fogo amigo em equipes; no ffa todos podem se acertar', () => {
  assert.equal(canDamage('A', 'B', 'tdm'), true);
  assert.equal(canDamage('A', 'A', 'tdm'), false);
  assert.equal(canDamage('B', 'B', 'dom'), false);
  assert.equal(canDamage('A', 'A', 'ffa'), true);
  assert.equal(canDamage(null, 'A', 'tdm'), true); // jogador antigo sem time
  assert.equal(sameTeam('A', 'A'), true);
  assert.equal(sameTeam('A', 'B'), false);
  assert.equal(sameTeam(null, null), false);
});

test('placar por time soma abates e mortes de cada lado', () => {
  const t = teamScores([
    { team: 'A', kills: 3, deaths: 1 },
    { team: 'A', kills: 2, deaths: 2 },
    { team: 'B', kills: 5, deaths: 4 },
    { team: null, kills: 9, deaths: 0 }
  ]);
  assert.deepEqual(t.A, { kills: 5, deaths: 3 });
  assert.deepEqual(t.B, { kills: 5, deaths: 4 });
});
