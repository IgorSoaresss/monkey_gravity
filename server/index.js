import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extname, resolve, sep } from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import { Room, STEP } from './room.js';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

async function serve(req, res) {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = resolve(DIST, pathname === '/' ? 'index.html' : '.' + pathname);
    if (!file.startsWith(DIST + sep)) {
      res.writeHead(404).end();
      return;
    }
    const content = await readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
      'Content-Length': content.length,
      'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    }).end(req.method === 'HEAD' ? undefined : content);
  } catch {
    res.writeHead(404).end();
  }
}

export function createGameServer() {
  const http = createServer(serve);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const rooms = new Map();
  const send = (socket, payload) => {
    if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 64 * 1024) {
      socket.send(payload);
    }
  };
  const publish = (room) => {
    const state = room.snapshot();
    for (const slot of room.slots) send(slot?.socket, state);
  };

  http.on('upgrade', (req, socket, head) => {
    const origin = req.headers.origin;
    if (req.url !== '/ws' || (origin && origin !== 'http://' + req.headers.host &&
      origin !== 'https://' + req.headers.host)) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (connection) => wss.emit('connection', connection));
  });

  wss.on('connection', (socket) => {
    let room;
    let id;
    const reject = (code, message) => send(socket, JSON.stringify({ type: 'error', code, message }));
    const detach = (leaving) => {
      if (!room) return;
      room.detach(id, socket, leaving, performance.now());
      if (room.slots.every((slot) => !slot)) rooms.delete(room.code);
      else publish(room);
      room = undefined;
      id = undefined;
    };

    socket.alive = true;
    socket.on('pong', () => { socket.alive = true; });
    socket.on('error', () => socket.terminate());
    socket.on('close', () => detach(false));
    socket.on('message', (raw, binary) => {
      if (binary) return;
      let message;
      try { message = JSON.parse(raw.toString()); }
      catch { return; }
      if (!message || typeof message !== 'object') return;
      if (message.type === 'leave') {
        detach(true);
        return;
      }
      if (room) {
        room.command(id, message);
        return;
      }
      const name = typeof message.name === 'string' ? message.name.trim() : '';
      if (message.type === 'create') {
        if (!name || name.length > 20) return reject('name', 'Informe um nome de até 20 caracteres.');
        let code;
        do {
          code = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
        } while (rooms.has(code));
        room = new Room(code);
        rooms.set(code, room);
        id = 0;
      } else if (message.type === 'join' || message.type === 'resume') {
        const found = typeof message.code === 'string' && CODE_PATTERN.test(message.code) && rooms.get(message.code);
        if (!found) return reject('missing', 'Sala encerrada ou código incorreto.');
        if (message.type === 'resume') {
          id = found.slots.findIndex((slot) => slot && slot.token === message.token);
          if (id < 0) return reject('expired', 'Sua reserva expirou. Entre novamente com o código.');
          if (found.slots[id].socket) return reject('busy', 'Aguardando a conexão anterior encerrar.');
        } else {
          if (!name || name.length > 20) return reject('name', 'Informe um nome de até 20 caracteres.');
          id = found.slots.indexOf(null);
          if (id < 0) return reject('full', 'A sala está cheia ou com uma vaga reservada.');
        }
        room = found;
      } else return;
      const token = room.attach(id, socket, name);
      send(socket, JSON.stringify({ type: 'joined', code: room.code, id, token }));
      publish(room);
    });
  });

  const stepMs = STEP * 1000;
  let clock = performance.now();
  let frame = 0;
  const loop = setInterval(() => {
    const now = performance.now();
    clock = Math.max(clock, now - 100);
    let broadcast = false;
    while (now - clock >= stepMs) {
      clock += stepMs;
      for (const room of rooms.values()) room.step();
      if (++frame % 2 === 0) broadcast = true;
    }
    if (broadcast) {
      for (const room of rooms.values()) {
        room.slots = room.slots.map((slot) => slot && !slot.socket && slot.expires <= now ? null : slot);
        if (room.slots.every((slot) => !slot)) rooms.delete(room.code);
        else publish(room);
      }
    }
  }, 8);

  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.alive) socket.terminate();
      else {
        socket.alive = false;
        socket.ping();
      }
    }
  }, 4000);

  function close() {
    clearInterval(loop);
    clearInterval(heartbeat);
    for (const socket of wss.clients) socket.terminate();
    wss.close();
    return new Promise((done) => http.close(done));
  }

  return { http, close };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const port = Number(process.env.PORT ?? 8090);
  const host = process.env.HOST || '0.0.0.0';
  const { http, close } = createGameServer();
  http.on('error', (error) => {
    console.error('Falha ao iniciar a AV2:', error.message);
    process.exitCode = 1;
    void close();
  });
  http.listen(port, host, () => {
    const actualPort = http.address().port;
    const localUrl = 'http://localhost:' + actualPort;
    console.log('Monkey Gravity AV2 · ' + localUrl);
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      const browser = spawn('cmd.exe', ['/d', '/c', 'start "" ' + localUrl], {
        stdio: 'ignore',
        windowsHide: true,
        windowsVerbatimArguments: true,
      });
      browser.on('error', () => console.log('Abra ' + localUrl + ' no navegador.'));
    }
    if (host === '0.0.0.0') {
      for (const addresses of Object.values(networkInterfaces())) {
        for (const address of addresses) {
          if (address.family === 'IPv4' && !address.internal) {
            console.log('Rede local · http://' + address.address + ':' + actualPort);
          }
        }
      }
    }
  });
}





