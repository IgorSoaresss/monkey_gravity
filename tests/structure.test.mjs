/**
 * VERIFICAÇÃO DA ESTRUTURA DO PROJETO.
 * Confere referências locais, separação de HTML/CSS/JavaScript e elementos usados
 * no histórico e na lista de eventos. Não modifica arquivos nem executa a partida.
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root = new URL('../', import.meta.url);
for (const file of ['av1.html', 'jogo.html']) {
  let html = fs.readFileSync(new URL(file, root), 'utf8');
  assert(!/<style\b|\sstyle\s*=|\son\w+\s*=/i.test(html));
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    assert(/src=/.test(m[1]));
    assert(!m[2].trim());
  }
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (!m[1].startsWith('#')) assert(fs.existsSync(new URL(m[1], root)), m[1]);
  }
}
let game = fs.readFileSync(new URL('jogo.html', root), 'utf8');
for (const tag of ['table', 'th', 'tr', 'td', 'ul']) {
  if (tag === 'td')
    assert(fs.readFileSync(new URL('js/app.js', root), 'utf8').includes("createElement('td')"));
  else assert(new RegExp('<' + tag + '[ >]').test(game), tag);
}
console.log(
  '✓ Duas páginas, estrutura DOM e referências locais válidas; sem código ou CSS inline.',
);

