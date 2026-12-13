#!/usr/bin/env node
/**
 * NEXORA Dev Intelligence — integração local para o BLOCKFIRE.
 *
 * Faz análise real do repositório, plano heurístico, execução de testes
 * autorizados e relatório. A IA local é opcional (`--ai`) e usa o mesmo
 * contrato do llama.cpp em 127.0.0.1:9931.
 *
 * Garantias:
 * - nenhum comando roda sem `--authorize`;
 * - nenhum comando fora da allowlist;
 * - nada é enviado ao GitHub;
 * - não existe resposta de IA simulada.
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { generate, getStatus } from '../src/nexora/local-ai.js';

const EXCLUDED_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'www', 'build', 'coverage',
  'release', '.gradle', '.idea', '.vscode', '.nexora'
]);

const LANGUAGE_BY_EXTENSION = {
  js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  jsx: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript',
  kt: 'Kotlin', java: 'Java', html: 'HTML', htm: 'HTML',
  css: 'CSS', scss: 'SCSS', json: 'JSON', md: 'Markdown',
  yml: 'YAML', yaml: 'YAML', sh: 'Shell', bat: 'Batch',
  ps1: 'PowerShell', xml: 'XML', gradle: 'Gradle', py: 'Python'
};

const TEXT_EXTENSIONS = new Set([
  ...Object.keys(LANGUAGE_BY_EXTENSION), 'txt', 'env', 'ini', 'cfg', 'conf',
  'properties', 'gitignore', 'editorconfig'
]);

const TEXT_BASENAMES = new Set([
  'readme', 'license', 'licence', 'changelog', 'dockerfile', 'makefile'
]);

const SECRET_PATTERNS = [
  { kind: 'github-token', pattern: /\b(gh[pousr]_[A-Za-z0-9]{20,})\b/g },
  { kind: 'github-token', pattern: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g },
  { kind: 'openai-key', pattern: /\bsk-[A-Za-z0-9_-]{16,}\b/g },
  { kind: 'anthropic-key', pattern: /\bsk-ant-[A-Za-z0-9_-]{16,}\b/g },
  { kind: 'aws-access-key', pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { kind: 'google-api-key', pattern: /\bAIza[0-9A-Za-z_-]{30,}\b/g },
  { kind: 'slack-token', pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { kind: 'private-key', pattern: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g },
  { kind: 'jwt', pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  {
    kind: 'assignment-secret',
    pattern: /\b(?:api[_-]?key|secret|password|passwd|token|access[_-]?key|client[_-]?secret)\b\s*[:=]\s*["']?([A-Za-z0-9_\-.=+/]{8,})["']?/gi
  }
];

const REDACTED = '[REDIGIDO]';

export function redactSecrets(text) {
  let output = String(text ?? '');
  for (const { pattern } of SECRET_PATTERNS) {
    const re = new RegExp(pattern.source, pattern.flags);
    output = output.replace(re, match => {
      const assignment = /^(\b(?:api[_-]?key|secret|password|passwd|token|access[_-]?key|client[_-]?secret)\b\s*[:=]\s*["']?)/i.exec(match);
      return assignment ? `${assignment[1]}${REDACTED}` : REDACTED;
    });
  }
  return output;
}

function isTextFile(relativePath) {
  const base = path.basename(relativePath).toLowerCase();
  const ext = base.includes('.') ? base.slice(base.lastIndexOf('.') + 1) : '';
  return TEXT_EXTENSIONS.has(ext) || TEXT_BASENAMES.has(base);
}

export function scanTextForSecrets(text, file = '') {
  const findings = [];
  const lines = String(text ?? '').split(/\r?\n/);

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    for (const { kind, pattern } of SECRET_PATTERNS) {
      const re = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
      let match;
      while ((match = re.exec(line)) !== null) {
        findings.push({
          kind,
          path: file,
          line: index + 1,
          excerpt: redactSecrets(line).trim().slice(0, 160)
        });
        if (match.index === re.lastIndex) re.lastIndex++;
      }
    }
  }

  return findings;
}

async function walkFiles(root) {
  const output = [];

  async function visit(relativeDir) {
    const absolute = path.join(root, relativeDir);
    let entries;
    try {
      entries = await fs.readdir(absolute, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory() && EXCLUDED_DIRS.has(entry.name)) continue;

      const relative = path.join(relativeDir, entry.name);
      if (entry.isDirectory()) {
        await visit(relative);
      } else if (entry.isFile()) {
        output.push(relative.split(path.sep).join('/'));
      }
    }
  }

  await visit('');
  return output.sort();
}

function detectCommands(scripts, kind) {
  const testPattern = /^(test|check)(:\S+)?$/i;
  const buildPattern = /^(build|dist)(:\S+)?$/i;
  const pattern = kind === 'test' ? testPattern : buildPattern;

  return [...new Set(
    Object.keys(scripts)
      .filter(name => pattern.test(name))
      .map(name => (name === 'test' ? 'npm test' : `npm run ${name}`))
  )];
}

export async function analyzeRepository(root = process.cwd()) {
  const absoluteRoot = path.resolve(root);
  const files = await walkFiles(absoluteRoot);

  const languages = new Map();
  let totalBytes = 0;
  let todoCount = 0;
  let readme = null;
  let packageJson = null;
  const secretFindings = [];

  for (const relative of files) {
    const absolute = path.join(absoluteRoot, relative);
    let stat;
    try {
      stat = await fs.stat(absolute);
    } catch {
      continue;
    }

    totalBytes += stat.size;
    const base = path.basename(relative).toLowerCase();
    const ext = base.includes('.') ? base.slice(base.lastIndexOf('.') + 1) : '';
    const language = LANGUAGE_BY_EXTENSION[ext];

    if (language) {
      const bucket = languages.get(language) ?? { files: 0, bytes: 0 };
      bucket.files += 1;
      bucket.bytes += stat.size;
      languages.set(language, bucket);
    }

    if (relative === 'package.json') {
      try {
        packageJson = JSON.parse(await fs.readFile(absolute, 'utf8'));
      } catch {
        packageJson = null;
      }
    }

    if (readme === null && /^readme(\.(md|txt|markdown))?$/i.test(base)) {
      readme = (await fs.readFile(absolute, 'utf8')).slice(0, 8000);
    }

    if (stat.size <= 512 * 1024 && isTextFile(relative)) {
      const content = await fs.readFile(absolute, 'utf8');
      const todos = content.match(/\b(TODO|FIXME|XXX|HACK|NEXORA-TODO)\b/g);
      if (todos) todoCount += todos.length;
      secretFindings.push(...scanTextForSecrets(content, relative));
    }
  }

  let hasGit = false;
  try {
    await fs.access(path.join(absoluteRoot, '.git'));
    hasGit = true;
  } catch {
    // sem git é informação, não erro
  }

  const scripts = packageJson?.scripts ?? {};
  const entryCandidates = [
    'index.html', 'src/main.js', 'src/main.ts', 'src/main.tsx',
    'electron/main.cjs', 'electron/main.js', 'server/signal.js'
  ];

  return {
    root: absoluteRoot,
    generatedAt: Date.now(),
    totalFiles: files.length,
    totalBytes,
    hasGit,
    languages: [...languages.entries()]
      .map(([language, stats]) => ({ language, ...stats }))
      .sort((a, b) => b.files - a.files),
    scripts,
    testCommands: detectCommands(scripts, 'test'),
    buildCommands: detectCommands(scripts, 'build'),
    entryPoints: entryCandidates.filter(file => files.includes(file)),
    todoCount,
    secretFindings,
    excluded: [...EXCLUDED_DIRS].sort(),
    readme
  };
}

export function createPlan(goal, analysis) {
  const text = String(goal ?? '').trim();
  if (!text) throw new Error('Informe um objetivo para o plano.');

  const steps = [
    {
      id: 'step-1',
      kind: 'analyze',
      title: 'Analisar o repositório',
      detail: `${analysis.totalFiles} arquivo(s), ${analysis.languages.length} linguagem(ns).`
    },
    {
      id: 'step-2',
      kind: 'read',
      title: 'Ler os pontos de entrada',
      detail: analysis.entryPoints.length
        ? analysis.entryPoints.join(', ')
        : 'Nenhum ponto de entrada conhecido foi encontrado.'
    },
    {
      id: 'step-3',
      kind: 'edit',
      title: 'Propor a alteração',
      detail: text
    }
  ];

  if (analysis.testCommands.length > 0) {
    steps.push({
      id: 'step-4',
      kind: 'test',
      title: 'Executar testes autorizados',
      detail: analysis.testCommands.join(' · ')
    });
    steps.push({
      id: 'step-5',
      kind: 'fix',
      title: 'Corrigir falhas e repetir',
      detail: 'Somente se o usuário autorizar e houver uma correção segura.'
    });
  } else {
    steps.push({
      id: 'step-4',
      kind: 'ask',
      title: 'Definir testes',
      detail: 'O projeto não declara um comando de teste no package.json.'
    });
  }

  steps.push({
    id: 'step-6',
    kind: 'report',
    title: 'Gerar relatório final',
    detail: 'Sem push e sem alteração remota.'
  });

  const risks = [];
  if (analysis.secretFindings.length > 0) {
    risks.push(`${analysis.secretFindings.length} possível(is) segredo(s) detectado(s); revise antes de commitar.`);
  }
  if (analysis.testCommands.length === 0) {
    risks.push('Sem comando de teste declarado: qualquer alteração precisa de validação manual.');
  }
  if (analysis.todoCount > 0) {
    risks.push(`${analysis.todoCount} marcação(ões) TODO/FIXME/HACK no repositório.`);
  }

  return {
    goal: text,
    summary: `Plano para: ${text}. Baseado na análise real de ${analysis.totalFiles} arquivo(s).`,
    steps,
    risks,
    aiGenerated: false,
    createdAt: Date.now()
  };
}

export function tokenize(command) {
  const tokens = [];
  let current = '';
  let quote = null;
  let has = false;

  for (const char of String(command ?? '')) {
    if (quote) {
      if (char === quote) quote = null;
      else current += char;
      has = true;
    } else if (char === '"' || char === "'") {
      quote = char;
      has = true;
    } else if (/\s/.test(char)) {
      if (has) {
        tokens.push(current);
        current = '';
        has = false;
      }
    } else {
      current += char;
      has = true;
    }
  }

  if (has) tokens.push(current);
  return tokens;
}

const ALLOWED_COMMANDS = [
  /^npm test(?:\s|$)/,
  /^npm run (?:test(?::[a-z0-9-]+)?|build(?::[a-z0-9-]+)?|check)(?:\s|$)/i,
  /^node --test(?:\s|$)/
];

export function isCommandAllowed(command) {
  const value = String(command ?? '').trim();
  return ALLOWED_COMMANDS.some(pattern => pattern.test(value));
}

function safeEnv() {
  const env = {};
  for (const key of [
    'PATH', 'HOME', 'LANG', 'LC_ALL', 'SYSTEMROOT', 'TEMP', 'TMP',
    'USERPROFILE', 'APPDATA', 'NODE_PATH', 'JAVA_HOME',
    'ANDROID_HOME', 'ANDROID_SDK_ROOT'
  ]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  return env;
}

export async function runCommand(command, {
  cwd = process.cwd(),
  authorized = false,
  timeoutMs = 120000
} = {}) {
  const startedAt = Date.now();
  const absoluteCwd = path.resolve(cwd);

  if (!authorized) {
    return {
      command,
      cwd: absoluteCwd,
      status: 'not-authorized',
      exitCode: null,
      stdout: '',
      stderr: 'Comando NÃO executado: --authorize não foi informado.',
      durationMs: 0
    };
  }

  if (!isCommandAllowed(command)) {
    return {
      command,
      cwd: absoluteCwd,
      status: 'blocked',
      exitCode: null,
      stdout: '',
      stderr: 'Comando fora da allowlist do NEXORA Dev.',
      durationMs: 0
    };
  }

  const argv = tokenize(command);
  if (argv.length === 0) {
    return {
      command,
      cwd: absoluteCwd,
      status: 'blocked',
      exitCode: null,
      stdout: '',
      stderr: 'Comando vazio.',
      durationMs: 0
    };
  }

  if (argv[0] === 'npm' && process.platform === 'win32') argv[0] = 'npm.cmd';

  return await new Promise(resolve => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const child = spawn(argv[0], argv.slice(1), {
      cwd: absoluteCwd,
      shell: false,
      env: safeEnv(),
      stdio: ['ignore', 'pipe', 'pipe']
    });

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout.on('data', chunk => {
      if (stdout.length < 20000) stdout += String(chunk);
    });
    child.stderr.on('data', chunk => {
      if (stderr.length < 20000) stderr += String(chunk);
    });

    const finish = result => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    child.on('error', error => finish({
      command,
      cwd: absoluteCwd,
      status: 'failed',
      exitCode: null,
      stdout,
      stderr: `${stderr}\n${error.message}`.trim(),
      durationMs: Date.now() - startedAt
    }));

    child.on('close', code => finish({
      command,
      cwd: absoluteCwd,
      status: timedOut ? 'failed' : code === 0 ? 'ok' : 'failed',
      exitCode: code,
      stdout,
      stderr,
      durationMs: Date.now() - startedAt,
      timedOut
    }));
  });
}

export async function runTests(commands, options = {}) {
  const results = [];
  for (const command of commands) {
    results.push(await runCommand(command, options));
    if (results[results.length - 1].status !== 'ok') break;
  }
  return results;
}

function parseAiPlan(text, fallback) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return null;

  try {
    const parsed = JSON.parse(text.slice(start, end + 1));
    if (!Array.isArray(parsed.steps)) return null;

    const steps = parsed.steps
      .filter(step => step && typeof step.title === 'string' && step.title.trim())
      .map((step, index) => ({
        id: `ai-step-${index + 1}`,
        kind: typeof step.kind === 'string' ? step.kind.slice(0, 20) : 'edit',
        title: step.title.slice(0, 200),
        detail: typeof step.detail === 'string' ? step.detail.slice(0, 500) : undefined
      }));

    if (steps.length === 0) return null;

    return {
      ...fallback,
      summary: typeof parsed.summary === 'string' ? parsed.summary.slice(0, 500) : fallback.summary,
      steps,
      risks: Array.isArray(parsed.risks)
        ? parsed.risks.filter(risk => typeof risk === 'string').slice(0, 10)
        : fallback.risks,
      aiGenerated: true
    };
  } catch {
    return null;
  }
}

export async function runDevBrain({
  goal,
  root = process.cwd(),
  authorizeTests = false,
  mode = 'propose',
  useAI = false,
  extraCommands = []
} = {}) {
  const startedAt = Date.now();
  const notes = [];
  const needsHuman = [];
  const analysis = await analyzeRepository(root);
  let plan = createPlan(goal, analysis);
  let aiAssisted = false;

  if (useAI) {
    const status = await getStatus();
    if (!status.available) {
      notes.push(`IA local indisponível: ${status.message}`);
      needsHuman.push('Iniciar o llama.cpp em 127.0.0.1:9931 para usar --ai.');
    } else {
      try {
        const prompt = [
          'Refine este plano de desenvolvimento. Responda APENAS com JSON:',
          '{"summary":"...","steps":[{"kind":"analyze|read|edit|test|fix|report|ask","title":"...","detail":"..."}],"risks":["..."]}',
          `Objetivo: ${goal}`,
          `Repositório: ${analysis.totalFiles} arquivos; linguagens: ${analysis.languages.map(item => item.language).join(', ')}`,
          `Scripts: ${JSON.stringify(analysis.scripts)}`,
          `Plano base: ${JSON.stringify(plan.steps.map(step => ({ kind: step.kind, title: step.title })))}`
        ].join('\n');
        const result = await generate({
          prompt,
          systemPrompt: 'Você é a NEXORA Dev. Responda somente JSON, sem markdown.',
          maxTokens: 512,
          temperature: 0.2
        });
        const refined = parseAiPlan(result.text, plan);
        if (refined) {
          plan = refined;
          aiAssisted = true;
          notes.push(`Plano refinado pela IA local (${result.model || 'modelo local'}).`);
        } else {
          notes.push('A IA local respondeu, mas o JSON do plano era inválido; plano heurístico mantido.');
        }
      } catch (error) {
        notes.push(`Falha da IA local: ${error instanceof Error ? error.message : String(error)}`);
        needsHuman.push('Revisar o servidor local antes de repetir com --ai.');
      }
    }
  }

  const commands = [
    ...analysis.testCommands,
    ...extraCommands
  ];

  if (mode !== 'propose' && mode !== 'dry-run') {
    notes.push('Esta integração não aplica patches automaticamente. Use --mode=propose e revise o diff.');
    needsHuman.push('Aplicar a alteração manualmente ou usar o agente completo da NEXORA.');
  }

  if (commands.length === 0) {
    notes.push('Nenhum comando de teste detectado.');
    needsHuman.push('Definir um comando de teste antes de alterar o jogo.');
  } else if (!authorizeTests) {
    notes.push('Testes detectados, mas NÃO executados: --authorize não foi informado.');
    needsHuman.push('Autorizar a execução de testes para validar o projeto.');
  }

  const tests = authorizeTests && commands.length > 0
    ? await runTests(commands, { cwd: analysis.root, authorized: true })
    : [];

  const failed = tests.some(result => result.status !== 'ok');
  const status = failed
    ? 'failed'
    : !authorizeTests || mode === 'propose' || mode === 'dry-run'
      ? 'partial'
      : 'done';

  return {
    goal,
    status,
    mode,
    aiAssisted,
    startedAt,
    finishedAt: Date.now(),
    durationMs: Date.now() - startedAt,
    analysis: {
      root: analysis.root,
      totalFiles: analysis.totalFiles,
      totalBytes: analysis.totalBytes,
      languages: analysis.languages,
      testCommands: analysis.testCommands,
      buildCommands: analysis.buildCommands,
      entryPoints: analysis.entryPoints,
      todoCount: analysis.todoCount,
      secretFindings: analysis.secretFindings
    },
    plan,
    tests,
    notes,
    needsHuman: [...new Set(needsHuman)],
    githubPushed: false
  };
}

export async function localAiStatus() {
  return await getStatus();
}

function parseFlags(args) {
  const flags = {};
  for (const arg of args) {
    if (!arg.startsWith('--')) continue;
    const body = arg.slice(2);
    const equal = body.indexOf('=');
    if (equal === -1) flags[body] = true;
    else flags[body.slice(0, equal)] = body.slice(equal + 1);
  }
  return flags;
}

function positional(args) {
  return args.filter(arg => !arg.startsWith('--'));
}

function print(value) {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

async function main(argv) {
  const [command, ...rest] = argv;
  const flags = parseFlags(rest);
  const args = positional(rest);

  if (command === 'status') {
    const status = await localAiStatus();
    print(status);
    return status.available ? 0 : 1;
  }

  if (command === 'analyze') {
    print(await analyzeRepository(args[0] ?? '.'));
    return 0;
  }

  if (command === 'plan') {
    const goal = args[0];
    if (!goal) throw new Error('Uso: nexora-dev plan "objetivo" [dir] [--ai]');
    const analysis = await analyzeRepository(args[1] ?? '.');
    print(createPlan(goal, analysis));
    return 0;
  }

  if (command === 'test') {
    const analysis = await analyzeRepository(args[0] ?? '.');
    if (analysis.testCommands.length === 0) {
      print({ status: 'no-tests', analysis: { testCommands: [] } });
      return 2;
    }
    const tests = await runTests(analysis.testCommands, {
      cwd: analysis.root,
      authorized: Boolean(flags.authorize)
    });
    const ok = tests.every(result => result.status === 'ok');
    print({ status: ok ? 'ok' : flags.authorize ? 'failed' : 'not-authorized', tests });
    return ok ? 0 : 1;
  }

  if (command === 'run') {
    const goal = args[0];
    if (!goal) throw new Error('Uso: nexora-dev run "objetivo" [dir] [--authorize] [--ai] [--mode=propose]');
    const report = await runDevBrain({
      goal,
      root: args[1] ?? '.',
      authorizeTests: Boolean(flags.authorize),
      mode: typeof flags.mode === 'string' ? flags.mode : 'propose',
      useAI: Boolean(flags.ai)
    });
    print(report);
    return report.status === 'failed' ? 1 : 0;
  }

  process.stderr.write(
    'Comandos: status | analyze [dir] | plan "objetivo" [dir] [--ai] | ' +
    'test [dir] [--authorize] | run "objetivo" [dir] [--authorize] [--ai] [--mode=propose]\n'
  );
  return 2;
}

const invokedDirectly = process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (invokedDirectly) {
  main(process.argv.slice(2))
    .then(code => { process.exitCode = code; })
    .catch(error => {
      process.stderr.write(`${redactSecrets(error instanceof Error ? error.message : String(error))}\n`);
      process.exitCode = 1;
    });
}
