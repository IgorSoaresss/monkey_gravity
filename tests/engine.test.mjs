/**
 * TESTES AUTOMATIZADOS DA FÍSICA E DAS REGRAS.
 * Execute npm test. Cada caso isola uma regra; os cinco últimos percorrem as fases.
 * Alguns testes unitários posicionam objetos para preparar o cenário específico.
 * As soluções completas usam o piloto de comandos de pilot.mjs, sem teletransporte.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Jogo,
  Jogador,
  Plataforma,
  move,
  PHYSICS,
  FLOOR,
  CEILING,
  SistemaPontuacao,
  TerminalGravidade,
} from '../js/engine.js';
import { solve, wait } from './pilot.mjs';
const floor = [new Plataforma(0, FLOOR, 1280, 40)],
  ceiling = [new Plataforma(0, 0, 1280, CEILING)];
test('salto e pouso estáveis no piso e no teto', () => {
  for (const id of [0, 1]) {
    const p = new Jogador(id, 'Tripulante'),
      solids = id ? ceiling : floor;
    const y = p.y;
    move(p, 0, true, solids, 1 / 120);
    assert(p.vy * p.g < 0);
    for (let i = 0; i < 150; i++) move(p, 0, false, solids, 1 / 120);
    assert.equal(p.y, y);
    assert(p.grounded);
    assert.equal(p.vy, 0);
  }
});
test('tolerância de borda permite pular logo após sair da plataforma', () => {
  const p = new Jogador(0, 'Azul');
  p.x = 85;
  p.y = 200 - p.h;
  const solids = [new Plataforma(0, 200, 100, 24)];
  let n = 0;
  while (p.x < 102 && n++ < 80) move(p, 1, false, solids, 1 / 120);
  assert(!p.grounded);
  assert(p.coyote > 0);
  move(p, 1, true, solids, 1 / 120);
  assert(p.vy < 0);
  assert.equal(p.coyote, 0);
});
test('buffer registra salto pressionado imediatamente antes do pouso', () => {
  const p = new Jogador(0, 'Azul');
  p.y = 425;
  p.vy = 250;
  p.grounded = false;
  p.coyote = 0;
  move(p, 0, true, floor, 1 / 120);
  for (let i = 0; i < 9; i++) move(p, 0, false, floor, 1 / 120);
  assert(p.vy < 0, 'o salto deve ocorrer depois de tocar o chão');
});
test('soltar a tecla produz um salto mais curto', () => {
  const mins = [];
  for (const hold of [true, false]) {
    const p = new Jogador(0, 'Azul');
    let min = p.y;
    for (let i = 0; i < 100; i++) {
      move(p, 0, i === 0, floor, 1 / 120, hold || i < 8);
      min = Math.min(min, p.y);
    }
    mins.push(min);
  }
  assert(mins[1] - mins[0] > 30);
});
test('limites de colisão impedem atravessar paredes e plataformas finas', () => {
  const p = new Jogador(0, 'Azul');
  p.x = 80;
  p.vx = PHYSICS.speed;
  const wall = new Plataforma(120, 300, 4, 180);
  for (let i = 0; i < 120; i++) move(p, 1, false, [...floor, wall], 1 / 30);
  assert.equal(p.x, 120 - p.w);
  assert.equal(p.y, FLOOR - p.h);
});
test('passo físico produz o mesmo resultado a 30, 60 e 120 atualizações por segundo', () => {
  const positions = [];
  for (const fps of [30, 60, 120]) {
    const g = new Jogo(['A', 'B']);
    g.start(1);
    for (let i = 0; i < fps / 2; i++) g.step([{ axis: 1 }, {}], 1 / fps);
    positions.push(g.players[0].x);
  }
  assert(Math.max(...positions) - Math.min(...positions) < 0.01);
});
test('terminal exige proximidade vertical e horizontal', () => {
  const t = new TerminalGravidade('t', 300, 1),
    p = new Jogador(0, 'Azul');
  p.x = 300;
  assert(t.near(p));
  p.y = 150;
  assert(!t.near(p));
  p.y = FLOOR - p.h;
  p.x = 700;
  assert(!t.near(p));
});
test('inversão muda a dupla uma única vez durante a recarga', () => {
  const g = new Jogo(['A', 'B']);
  g.start(2);
  g.players[0].x = 180;
  const t = g.fase.terminals[0];
  assert(g.invert(g.players[0], t));
  assert.deepEqual(
    g.players.map((p) => p.g),
    [-1, 1],
  );
  assert(!g.invert(g.players[0], t));
  assert.equal(g.score.temp[0], 10);
  assert(g.players.every((p) => !p.grounded && p.buffer === 0 && p.coyote === 0));
});
test('pontuação provisória é descartada no reinício e não pode ser duplicada', () => {
  const s = new SistemaPontuacao();
  s.start(0);
  assert(s.award(0, 'plate', 10));
  assert(!s.award(0, 'plate', 10));
  s.start(0);
  assert.deepEqual(s.temp, [0, 0]);
  s.award(1, 'plate', 10);
  assert.deepEqual(s.finish(), [100, 110]);
  s.start(0);
  s.award(0, 'plate', 10);
  assert.deepEqual(s.finish(), [0, 0]);
});
test('Sincronia requer as duas placas e mantém a passagem aberta depois', () => {
  const g = new Jogo(['A', 'B']);
  g.start(3);
  g.players[0].x = 375;
  wait(g, 40);
  assert(!g.fase.synchronized);
  g.players[1].x = 375;
  wait(g, 30);
  assert(g.fase.synchronized);
  assert(g.fase.gates.every((g) => g.open));
  g.players[0].x = 700;
  g.players[1].x = 700;
  wait(g, 2);
  assert(g.fase.gates.every((g) => g.latched));
});
test('núcleo requer os dois terminais e as duas placas antes de liberar as saídas', () => {
  const g = new Jogo(['A', 'B']);
  g.start(4);
  g.players.forEach((p) => (p.x = 1015));
  wait(g, 90);
  assert(!g.fase.restored);
  g.fase.terminals.forEach((t) => (t.active = true));
  wait(g, 45);
  assert(g.fase.restored);
  assert.deepEqual(g.score.temp, [30, 30]);
});
test('saída exige ambos os jogadores e reinicia o progresso se um sair', () => {
  const g = new Jogo(['A', 'B']);
  g.start(1);
  g.players.forEach((p) => (p.x = 1175));
  wait(g, 15);
  assert(g.fase.exitTime > 0 && g.state === 'playing');
  g.players[0].x = 1100;
  wait(g, 1);
  assert.equal(g.fase.exitTime, 0);
  g.players[0].x = 1175;
  wait(g, 35);
  assert.equal(g.state, 'complete');
  assert.deepEqual(g.score.total, [100, 100]);
});
test('falha elétrica reinicia os pontos provisórios e start restaura os mecanismos', () => {
  const g = new Jogo(['A', 'B']);
  g.start(4);
  g.score.award(0, 'test', 10);
  g.fase.terminals[0].active = true;
  g.players[0].x = 490;
  g.step([{}, {}], 1 / 60);
  assert.equal(g.state, 'failed');
  assert.deepEqual(g.score.temp, [0, 0]);
  g.start(4);
  assert(g.fase.terminals.every((t) => !t.active));
  assert(!g.fase.restored);
  assert.equal(g.fase.exitTime, 0);
  assert.equal(g.players[0].x, 120);
});
for (let i = 0; i < 5; i++)
  test('fase ' + (i + 1) + ' tem percurso completo pelo motor físico, sem teletransporte', () => {
    const g = new Jogo(['Astro', 'Cometa']);
    solve(g, i);
    assert.equal(g.state, 'complete');
    assert(g.score.total.every((n) => n >= 100));
  });
