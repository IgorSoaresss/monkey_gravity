/**
 * SERVIDOR LOCAL DE ARQUIVOS da AV1, executado por npm run start:av1.
 * Usa apenas módulos nativos do Node.js. A simulação roda no navegador, não aqui.
 * PORT permite escolher outra porta; o endereço padrão permanece localhost:8080.
 */

const http = require('http'),
  fs = require('fs'),
  path = require('path');
const root = __dirname,
  port = Number(process.env.PORT) || 8080;
/**
 * Cada requisição resolve um arquivo dentro da pasta do projeto.
 */
http
  .createServer((req, res) => {
    let f = path.resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    /**
     * Impede servir um caminho que saia da pasta do projeto.
     */
    if (!f.startsWith(root + path.sep) && f !== root) {
      res.writeHead(403).end();
      return;
    }
    if (f === root || f.endsWith(path.sep)) f = path.join(f, 'av1.html');
    /**
     * Entrega o arquivo com o tipo correto para HTML, módulos JavaScript, CSS, imagens e fonte.
     */
    fs.readFile(f, (e, b) => {
      if (e) {
        res.writeHead(404).end();
        return;
      }
      res.setHeader(
        'Content-Type',
        {
          '.html': 'text/html; charset=utf-8',
          '.js': 'text/javascript; charset=utf-8',
          '.css': 'text/css; charset=utf-8',
          '.png': 'image/png',
          '.woff2': 'font/woff2',
        }[path.extname(f)] || 'application/octet-stream',
      );
      res.end(b);
    });
  })
  .listen(port, '127.0.0.1', () => console.log('Monkey Gravity: http://localhost:' + port));

