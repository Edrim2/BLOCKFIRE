import { cp, mkdir } from 'node:fs/promises';

await mkdir('www', { recursive: true });

await cp('index.html', 'www/index.html');
await cp('style.css', 'www/style.css');
await cp('src', 'www/src', { recursive: true });

console.log('BLOCKFIRE preparado para Android e PC!');
