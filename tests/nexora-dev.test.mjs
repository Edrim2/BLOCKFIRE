import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  analyzeRepository,
  createPlan,
  isCommandAllowed,
  redactSecrets,
  runCommand,
  scanTextForSecrets
} from '../tools/nexora-dev.mjs';

const FAKE_GITHUB_TOKEN = 'ghp_' + 'abcdefghijklmnopqrstuvwxyz0123456789';

test('NEXORA Dev: scanner acha segredo e nunca devolve o valor', () => {
  const text = `const token = "${FAKE_GITHUB_TOKEN}";`;
  const findings = scanTextForSecrets(text, 'src/config.js');

  assert.equal(findings.length >= 1, true);
  assert.equal(findings[0].kind, 'github-token');
  assert.match(findings[0].excerpt, /\[REDIGIDO\]/);
  assert.equal(findings[0].excerpt.includes(FAKE_GITHUB_TOKEN), false);

  const redacted = redactSecrets(text);
  assert.equal(redacted.includes(FAKE_GITHUB_TOKEN), false);
  assert.match(redacted, /\[REDIGIDO\]/);
});

test('NEXORA Dev: análise real de um projeto temporário', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'nexora-dev-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));

  await fs.mkdir(path.join(root, 'src'), { recursive: true });
  await fs.writeFile(path.join(root, 'package.json'), JSON.stringify({
    name: 'fixture',
    scripts: {
      test: 'node --test tests/*.test.mjs',
      build: 'node scripts/copy-web.mjs',
      check: 'npm test && npm run build'
    }
  }, null, 2));
  await fs.writeFile(path.join(root, 'README.md'), '# Fixture\n');
  await fs.writeFile(path.join(root, 'src', 'main.js'), '// TODO: melhorar\n');
  await fs.writeFile(path.join(root, '.env'), `GITHUB_TOKEN=${FAKE_GITHUB_TOKEN}\n`);

  const analysis = await analyzeRepository(root);

  assert.equal(analysis.totalFiles, 4);
  assert.equal(analysis.hasGit, false);
  assert.equal(analysis.languages.some(item => item.language === 'JavaScript'), true);
  assert.deepEqual(analysis.testCommands, ['npm test', 'npm run check']);
  assert.deepEqual(analysis.buildCommands, ['npm run build']);
  assert.equal(analysis.entryPoints.includes('src/main.js'), true);
  assert.equal(analysis.todoCount, 1);
  assert.equal(analysis.secretFindings.length >= 1, true);
  assert.equal(analysis.secretFindings.some(item => item.excerpt.includes(FAKE_GITHUB_TOKEN)), false);

  const plan = createPlan('adicionar um mapa', analysis);
  assert.equal(plan.aiGenerated, false);
  assert.equal(plan.steps.some(step => step.kind === 'test'), true);
  assert.equal(plan.steps.at(-1).kind, 'report');
});

test('NEXORA Dev: allowlist bloqueia comandos perigosos', () => {
  assert.equal(isCommandAllowed('npm test'), true);
  assert.equal(isCommandAllowed('npm run build'), true);
  assert.equal(isCommandAllowed('npm run check'), true);
  assert.equal(isCommandAllowed('node --test tests/x.test.mjs'), true);
  assert.equal(isCommandAllowed('rm -rf /'), false);
  assert.equal(isCommandAllowed('curl https://example.com'), false);
  assert.equal(isCommandAllowed('npm install'), false);
});

test('NEXORA Dev: sem --authorize nada é executado', async () => {
  const result = await runCommand('npm test', { authorized: false });
  assert.equal(result.status, 'not-authorized');
  assert.match(result.stderr, /--authorize/);
});

test('NEXORA Dev: comando fora da allowlist é bloqueado mesmo autorizado', async () => {
  const result = await runCommand('rm -rf /', { authorized: true });
  assert.equal(result.status, 'blocked');
  assert.match(result.stderr, /allowlist/);
});
