// Transforma a cópia normal (www/) na build de DESENVOLVEDOR:
// liga o portão de senha (src/devgate.js) e marca o título como DEV.
// Uso: npm run build:dev
import { readFileSync, writeFileSync } from 'node:fs';

function patch(file, from, to, required = true) {
  const text = readFileSync(file, 'utf8');
  if (!text.includes(from)) {
    if (required) throw new Error(`make-dev: padrão não encontrado em ${file}: ${from}`);
    console.warn(`make-dev: aviso — padrão não encontrado em ${file}: ${from}`);
    return;
  }
  writeFileSync(file, text.split(from).join(to));
}

patch('www/src/devgate.js', 'export const DEV_MODE = false;', 'export const DEV_MODE = true;');
patch('www/index.html', '<title>BLOCKFIRE', '<title>BLOCKFIRE DEV', false);
patch('www/index.html', 'BLOCKFIRE · NATAL', 'BLOCKFIRE · DEV', false);

console.log('Build DEV pronta: senha do desenvolvedor ativa na abertura.');
