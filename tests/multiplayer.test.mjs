import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { createGameServer } from '../server/index.js';
import { Room } from '../server/room.js';
import { solve } from './pilot.mjs';

test('duas conexões recebem o mesmo estado e cada uma controla sua própria vaga', async (t) => {
  const server = createGameServer();
  t.after(() => server.close());
  server.http.listen(0, '127.0.0.1');
  await once(server.http, 'listening');
  const url = 'ws://127.0.0.1:' + server.http.address().port + '/ws';

  async function client() {
    const socket = new WebSocket(url);
    const messages = [];
    socket.on('message', (data) => messages.push(JSON.parse(data.toString())));
    await once(socket, 'open');
    return {
      send: (message) => socket.send(JSON.stringify(message)),
      close: async () => {
        const closed = once(socket, 'close');
        socket.close();
        await closed;
      },
      async receive(match) {
        for (let i = 0; i < 160; i++) {
          const index = messages.findIndex(match);
          if (index >= 0) return messages.splice(0, index + 1).pop();
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        assert.fail('Mensagem esperada não chegou');
      },
    };
  }

  const blue = await client();
  blue.send({ type: 'create', name: 'Azul' });
  const created = await blue.receive((message) => message.type === 'joined');
  assert.equal(created.id, 0);
  const waiting = await blue.receive((message) => message.type === 'state');
  assert.equal(waiting.ready, false);
  assert.equal(waiting.game.fase, undefined);

  const red = await client();
  red.send({ type: 'join', code: created.code, name: 'Vermelho' });
  const joined = await red.receive((message) => message.type === 'joined');
  assert.equal(joined.id, 1);
  const ready = await blue.receive((message) => message.ready);
  await red.receive((message) => message.ready);
  const extra = await client();
  extra.send({ type: 'join', code: created.code, name: 'Terceiro' });
  assert.equal((await extra.receive((message) => message.type === 'error')).code, 'full');
  await extra.close();

  blue.send({ type: 'start', index: 4, revision: ready.revision });
  blue.send({ type: 'start', index: 0, revision: ready.revision });
  const playing = await blue.receive((message) => message.status === 'playing');
  assert.equal(playing.game.fase.index, 0);

  red.send({ type: 'input', id: 0, axis: 1, jumpHeld: false, revision: playing.revision });
  const moved = await blue.receive((message) => message.game?.players[1].x > 125);
  const copy = await red.receive((message) => message.game?.players[1].x === moved.game.players[1].x);
  assert.deepEqual(copy, moved);
  assert.equal(moved.game.players[0].x, 120);

  await red.close();
  const suspended = await blue.receive((message) => message.ready === false);
  assert.equal(suspended.members[1].connected, false);
  const resumed = await client();
  resumed.send({ type: 'resume', code: created.code, token: joined.token });
  assert.equal((await resumed.receive((message) => message.type === 'joined')).id, 1);
  const recovered = await resumed.receive((message) => message.ready);
  assert.deepEqual(recovered.game.players, suspended.game.players);
  blue.send({ type: 'pause', revision: recovered.revision });
  await resumed.receive((message) => message.status === 'paused');
});

test('servidor completa os cinco setores com comandos da dupla e mantém a progressão', () => {
  const room = new Room('ABCDEF');
  room.attach(0, {}, 'Azul');
  room.attach(1, {}, 'Vermelho');
  const send = (id, type, fields) => room.command(id, { revision: room.revision, type, ...fields });
  const pilot = {
    get players() { return room.game.players; },
    get fase() { return room.game.fase; },
    get state() { return room.game.state; },
    start(index) {
      send(0, index === 0 ? 'start' : 'next', { index });
      assert.equal(this.fase.index, index);
    },
    step(commands) {
      for (const [id, input] of commands.entries()) {
        send(id, 'input', { axis: 0, jumpHeld: true, ...input });
      }
      room.step();
    },
  };

  for (let index = 0; index < 5; index++) {
    solve(pilot, index);
    assert.equal(room.unlocked, Math.min(index + 1, 4));
  }
  assert(room.game.score.total.every((points) => points >= 500));
  send(1, 'newMission');
  assert.deepEqual(room.game.score.total, [0, 0]);
  assert.equal(room.unlocked, 0);
  assert.equal(room.game.fase.index, 0);
});

test('servidor reinicia após 750 ms de simulação e descarta comandos da tentativa anterior', () => {
  const room = new Room('ABCDEF');
  room.attach(0, {}, 'Azul');
  room.attach(1, {}, 'Vermelho');
  room.start(4);
  const oldRevision = room.revision;
  room.game.players[0].x = 490;
  room.game.score.award(0, 'teste', 10);
  room.step();
  assert.equal(room.game.state, 'failed');
  assert.deepEqual(room.game.score.temp, [0, 0]);
  for (let i = 0; i < 44; i++) room.step();
  assert.equal(room.game.state, 'failed');
  room.step();
  room.command(0, { type: 'input', axis: 1, jumpHeld: false, revision: oldRevision });
  room.step();
  assert.equal(room.game.state, 'playing');
  assert.equal(room.game.players[0].x, 120);
});

