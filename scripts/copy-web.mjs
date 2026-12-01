import { cp, mkdir, readFile, rm } from 'node:fs/promises';

// Trava de segurança: se o index.html da raiz não for uma página HTML,
// o build para aqui em vez de sobrescrever o jogo com código de servidor.
const html = await readFile('index.html', 'utf8');

if (!html.trimStart().toLowerCase().startsWith('<!doctype html')) {
  throw new Error(
    'index.html da raiz não é uma página HTML. Build cancelado para não quebrar o jogo.'
  );
}

await mkdir('www', { recursive: true });

// Limpa a cópia antiga para não sobrar arquivo que já foi removido do src/
await rm('www/src', { recursive: true, force: true });

await cp('index.html', 'www/index.html');
await cp('style.css', 'www/style.css');
await cp('src', 'www/src', { recursive: true });

console.log('BLOCKFIRE preparado para Android e PC!');
