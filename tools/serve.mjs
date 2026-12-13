#!/usr/bin/env node
/**
 * Servidor de desenvolvimento do BLOCKFIRE.
 *
 * Serve index.html, style.css, src/ e assets/ e faz proxy de /nexora/* para
 * o llama.cpp em 127.0.0.1:9931. Assim o painel da NEXORA funciona no
 * navegador sem CORS, usando a mesma origem.
 *
 * Uso:
 *   node tools/serve.mjs [porta] [raiz]        → só neste aparelho (127.0.0.1)
 *   node tools/serve.mjs --lan [porta] [raiz]  → Wi-Fi: jogo + online p/ a rede
 *   npm run serve
 *   npm run lan
 *
 * Com --lan, o servidor escuta em todas as interfaces e imprime os endereços
 * da rede local (ex.: http://192.168.0.10:8080). É esse processo que mantém
 * as salas do modo online (WebSocket em /ws) enquanto estiver ligado.
 */

import http from 'node:http';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startLanGame } from '../server/lan-game.mjs';

const argv = process.argv.slice(2);
const LAN_MODE = argv.includes('--lan');
const positional = argv.filter(a => !a.startsWith('--'));
const HOST = process.env.BLOCKFIRE_HOST || (LAN_MODE ? '0.0.0.0' : '127.0.0.1');
const LLAMA_HOST = '127.0.0.1';
const LLAMA_PORT = 9931;

const PORT = Number(positional[0] || process.env.PORT || 8080);
const ROOT = path.resolve(
  positional[1] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
);

function lanAddresses() {
  const out = [];
  for (const nets of Object.values(os.networkInterfaces())) {
    for (const net of nets || []) {
      if (net.family === 'IPv4' && !net.internal) out.push(net.address);
    }
  }
  return out;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm'
};

const ROOT_FILES = new Set(['index.html', 'style.css', 'favicon.ico']);
const ROOT_DIRS = ['src', 'assets'];

function allowed(relative) {
  const value = relative.split(path.sep).join('/');

  if (ROOT_FILES.has(value)) return true;

  return ROOT_DIRS.some(dir =>
    value === dir || value.startsWith(`${dir}/`)
  );
}

function proxyNexora(req, res) {
  const target = req.url.replace(/^\/nexora/, '') || '/';

  const upstream = http.request({
    host: LLAMA_HOST,
    port: LLAMA_PORT,
    path: target,
    method: req.method,
    headers: { ...req.headers, host: `${LLAMA_HOST}:${LLAMA_PORT}` },
    timeout: 60000
  }, response => {
    res.writeHead(response.statusCode || 502, response.headers);
    response.pipe(res);
  });

  upstream.on('timeout', () => upstream.destroy(new Error('timeout')));
  upstream.on('error', error => {
    if (res.headersSent) {
      res.destroy();
      return;
    }

    res.writeHead(502, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify({
      error: 'IA local indisponível em 127.0.0.1:9931',
      detail: error.message
    }));
  });

  req.pipe(upstream);
}

const server = http.createServer(async (req, res) => {
  let url;

  try {
    url = new URL(req.url, `http://${HOST}:${PORT}`);
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }

  let pathname;

  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }

  if (pathname === '/nexora' || pathname.startsWith('/nexora/')) {
    proxyNexora(req, res);
    return;
  }

  const relative = pathname === '/'
    ? 'index.html'
    : pathname.replace(/^\/+/, '');

  if (!allowed(relative)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const absolute = path.resolve(ROOT, relative);

  if (absolute !== path.join(ROOT, relative)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  try {
    let body = await fs.readFile(absolute);

    if (relative === 'index.html') {
      let html = body.toString('utf8');

      if (!html.includes('NEXORA_AI_BASE_URL')) {
        html = html.replace(
          '</head>',
          "  <script>window.NEXORA_AI_BASE_URL = '/nexora';</script>\n</head>"
        );
      }

      body = Buffer.from(html);
    }

    res.writeHead(200, {
      'Content-Type': MIME[path.extname(absolute).toLowerCase()] ||
        'application/octet-stream',
      'Cache-Control': 'no-store'
    });

    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (error) {
    if (error?.code === 'ENOENT') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Erro ao ler o arquivo');
  }
});

// Modo online (Wi-Fi): salas e placar do mata-mata neste mesmo servidor
startLanGame(server);

server.listen(PORT, HOST, () => {
  process.stdout.write(`BLOCKFIRE: http://127.0.0.1:${PORT}\n`);
  process.stdout.write(
    `NEXORA: http://127.0.0.1:${PORT}/nexora -> http://${LLAMA_HOST}:${LLAMA_PORT}\n`
  );
  if (LAN_MODE) {
    for (const ip of lanAddresses()) {
      process.stdout.write(`NA REDE WI-FI: http://${ip}:${PORT}\n`);
    }
    process.stdout.write('ONLINE: abra esse endereco nos outros aparelhos e crie uma sala no menu MATA-MATA ONLINE.\n');
  } else {
    process.stdout.write('Para jogar online no Wi-Fi: npm run lan\n');
  }
});
