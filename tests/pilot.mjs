/**
 * PILOTO DE TESTES — planejamento de percursos com o motor real.
 * Este arquivo não participa da partida do usuário. É usado pelos testes.
 * travel busca uma sequência de comandos em estados físicos previstos e depois
 * reproduz a sequência por Jogo.step. solve combina os percursos e as interações
 * necessárias para concluir cada setor.
 */

import { move, overlap, FLOOR, CEILING } from '../js/engine.js';

/**
 * Fila de prioridade: mantém primeiro o estado de menor custo estimado na busca de caminho.
 */
class Heap {
  constructor() {
    this.a = [];
  }
  push(n) {
    let i = this.a.length;
    this.a.push(n);
    while (i) {
      let p = (i - 1) >> 1;
      if (this.a[p].priority <= n.priority) break;
      this.a[i] = this.a[p];
      i = p;
    }
    this.a[i] = n;
  }
  pop() {
    const root = this.a[0],
      last = this.a.pop();
    if (this.a.length) {
      let i = 0;
      while (i * 2 + 1 < this.a.length) {
        let j = i * 2 + 1;
        if (j + 1 < this.a.length && this.a[j + 1].priority < this.a[j].priority) j++;
        if (this.a[j].priority >= last.priority) break;
        this.a[i] = this.a[j];
        i = j;
      }
      this.a[i] = last;
    }
    return root;
  }
}

/**
 * Avança a simulação sem novos comandos; útil para pouso, sincronização e conclusão.
 */
export function wait(g, n = 60) {
  for (let i = 0; i < n; i++) g.step([{}, {}], 1 / 60);
}

/**
 * Planeja chegar perto de x e apoiar na superfície indicada, respeitando sólidos e campos elétricos.
 */
export function travel(g, id, x, surface = g.players[id].g === 1 ? FLOOR : CEILING) {
  const initial = { ...g.players[id] },
    goalY = initial.g === 1 ? surface - initial.h : surface;
  const solids = [...g.fase.platforms, ...g.fase.gates.filter((d) => !d.open)],
    hazards = g.fase.hazards;

  /**
   * A heurística estima a distância restante; a chave agrupa estados físicos próximos para evitar repetições.
   */
  const heuristic = (p) => Math.abs(p.x - x) / 24 + Math.abs(p.y - goalY) / 30;
  const key = (p) =>
    [
      Math.round(p.x / 5),
      Math.round(p.y / 5),
      Math.round(p.vx / 65),
      Math.round(p.vy / 85),
      p.grounded ? 1 : 0,
      p.coyote > 0 ? 1 : 0,
      p.buffer > 0 ? 1 : 0,
    ].join(',');
  const q = new Heap(),
    seen = new Map();
  const start = { p: initial, cost: 0, priority: heuristic(initial), prev: null, cmd: null };
  q.push(start);
  let found = null,
    count = 0;

  /**
   * Expande candidatos de movimento e salto, descartando os que colidem com perigos ou saem dos limites.
   */
  while (q.a.length && count++ < 70000) {
    const node = q.pop(),
      p = node.p;
    if (p.grounded && Math.abs(p.x - x) < 12 && Math.abs(p.y - goalY) < 2) {
      found = node;
      break;
    }
    if (node.cost > 160) continue;
    const dir = Math.sign(x - p.x) || 1;
    for (const axis of [dir, 0, -dir])
      for (const jump of p.grounded || p.coyote > 0 ? [false, true] : [false]) {
        const a = { ...p };
        let valid = true;
        for (let i = 0; i < 12; i++) {
          move(a, axis, jump && i === 0, solids, 1 / 120, true);
          if (
            hazards.some((h) => overlap(a, h)) ||
            a.x < 24 ||
            a.x > 1227 ||
            a.y < -10 ||
            a.y > 500
          ) {
            valid = false;
            break;
          }
        }
        if (!valid) continue;
        const cost = node.cost + 1,
          k = key(a);
        if (seen.has(k) && seen.get(k) <= cost) continue;
        seen.set(k, cost);
        q.push({
          p: a,
          cost,
          priority: cost + heuristic(a) * 1.6,
          prev: node,
          cmd: { axis, jump, jumpHeld: true },
        });
      }
  }
  if (!found)
    throw Error(
      'Rota física não encontrada: fase ' +
        (g.fase.index + 1) +
        ' jogador ' +
        id +
        ' posição ' +
        initial.x +
        ',' +
        initial.y +
        ' alvo ' +
        x +
        ',' +
        goalY +
        ' (' +
        count +
        ' nós)',
    );

  /**
   * Reconstrói o caminho e executa seus comandos no jogo real, sem atribuir posições aos jogadores.
   */
  const path = [];
  while (found.prev) {
    path.push(found.cmd);
    found = found.prev;
  }
  path.reverse();
  for (const cmd of path)
    for (let i = 0; i < 6; i++) {
      const commands = [{}, {}];
      commands[id] = { ...cmd, jump: cmd.jump && i === 0 };
      g.step(commands, 1 / 60);
      if (g.state === 'failed')
        throw Error('Piloto tocou campo elétrico na fase ' + (g.fase.index + 1));
    }
  wait(g, 10);
  return path.length;
}

/**
 * Envia uma única interação para o jogador escolhido.
 */
export function act(g, id) {
  const cmd = [{}, {}];
  cmd[id] = { act: true };
  g.step(cmd, 1 / 60);
}

/**
 * Roteiro de mecanismos e percursos de cada fase, usado para verificar que todas continuam concluíveis.
 */
export function solve(g, index) {
  g.start(index);
  if (index === 0) {
    travel(g, 0, 175);
    act(g, 0);
    wait(g, 80);
    travel(g, 0, 415);
    wait(g, 2);
    travel(g, 1, 825);
    wait(g, 2);
    travel(g, 0, 1175);
    travel(g, 1, 1175);
  }
  if (index === 1) {
    travel(g, 0, 575, 400);
    act(g, 0);
    travel(g, 1, 365, 112);
    act(g, 1);
    travel(g, 0, 1175);
    travel(g, 1, 1220, CEILING);
    travel(g, 1, 1175);
  }
  if (index === 2) {
    travel(g, 0, 180);
    act(g, 0);
    wait(g, 80);
    travel(g, 0, 1175);
    travel(g, 1, 1175);
  }
  if (index === 3) {
    travel(g, 0, 375);
    travel(g, 1, 375);
    wait(g, 30);
    travel(g, 0, 1175);
    travel(g, 1, 1175);
  }
  if (index === 4) {
    travel(g, 0, 305, 455);
    act(g, 0);
    travel(g, 1, 305);
    act(g, 1);
    travel(g, 0, 1015);
    travel(g, 1, 1015);
    wait(g, 45);
    if (!g.fase.restored) throw Error('Núcleo não restaurado');
    travel(g, 0, 1175);
    travel(g, 1, 1175);
  }
  wait(g, 45);
  if (g.state !== 'complete')
    throw Error(
      'Fase ' +
        (index + 1) +
        ' sem conclusão: ' +
        JSON.stringify(g.players.map((p) => ({ x: p.x, y: p.y, g: p.g }))),
    );
}
