import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const env = { ...process.env, PORT: process.env.PORT || '8090' };
const children = [
  spawn(process.execPath, [resolve(root, 'server/index.js')], { cwd: root, env, stdio: 'inherit' }),
  spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js')], { cwd: root, env, stdio: 'inherit' }),
];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null && !child.killed) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(code), 250).unref();
}

for (const child of children) {
  child.on('error', (error) => {
    console.error('Falha ao iniciar um processo do jogo:', error.message);
    stop(1);
  });
  child.on('exit', (code, signal) => {
    if (!stopping) {
      if (code !== 0) console.error('Um processo do jogo foi encerrado.', signal || '');
      stop(code ?? 1);
    }
  });
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
