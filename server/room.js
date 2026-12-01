import { randomBytes } from 'node:crypto';
import { Jogo, levelData } from '../js/engine.js';

export const STEP = 1 / 60;
const FAILURE_STEPS = 45; // Os mesmos 750 ms de reinício automático da AV1.
const emptyInput = () => ({ axis: 0, jumpHeld: false, jump: false, act: false });

export class Room {
  constructor(code) {
    this.code = code;
    this.slots = [null, null];
    this.inputs = [emptyInput(), emptyInput()];
    this.revision = 0;
    this.newGame();
  }

  newGame() {
    this.unlocked = 0;
    this.failureSteps = 0;
    this.game = new Jogo(this.slots.map((slot, i) => slot?.name ?? (i ? 'Vermelho' : 'Azul')), (event, data) => {
      if (event === 'fail') {
        this.failureSteps = FAILURE_STEPS;
        this.resetInputs();
      }
      if (event === 'complete') {
        this.unlocked = Math.max(this.unlocked, Math.min(data.index + 1, levelData.length - 1));
        this.resetInputs();
      }
    });
    this.resetInputs();
  }

  get ready() {
    return this.slots.every((slot) => slot?.socket);
  }

  attach(id, socket, name) {
    const slot = this.slots[id] ?? { token: randomBytes(24).toString('hex'), name };
    slot.socket = socket;
    this.slots[id] = slot;
    this.game.players[id].nome = slot.name;
    this.resetInputs();
    return slot.token;
  }

  detach(id, socket, leaving, now) {
    const slot = this.slots[id];
    if (slot?.socket !== socket) return;
    if (leaving) this.slots[id] = null;
    else {
      slot.socket = null;
      slot.expires = now + 120_000;
    }
    this.resetInputs();
  }

  resetInputs() {
    this.revision++;
    this.inputs = [emptyInput(), emptyInput()];
  }

  start(index) {
    this.resetInputs();
    this.game.start(index);
  }

  command(id, message) {
    if (!this.ready || message.revision !== this.revision) return;
    const { game } = this;
    const index = game.fase?.index;
    switch (message.type) {
      case 'input': {
        if (game.state !== 'playing' || ![-1, 0, 1].includes(message.axis) ||
          typeof message.jumpHeld !== 'boolean') return;
        const input = this.inputs[id];
        input.axis = message.axis;
        input.jumpHeld = message.jumpHeld;
        input.jump ||= message.jump === true;
        input.act ||= message.act === true;
        if (message.clear === true) this.inputs[id] = emptyInput();
        break;
      }
      case 'start':
        if (game.state !== 'failed' && Number.isInteger(message.index) &&
          message.index >= 0 && message.index <= this.unlocked) this.start(message.index);
        break;
      case 'restart':
        if (game.state === 'playing' || game.state === 'paused') this.start(index);
        break;
      case 'pause':
        if (game.state === 'playing' || game.state === 'paused') {
          game.state = game.state === 'playing' ? 'paused' : 'playing';
          this.resetInputs();
        }
        break;
      case 'next':
        if (game.state === 'complete' && index < levelData.length - 1) this.start(index + 1);
        break;
      case 'newMission':
        if (game.state === 'complete' && index === levelData.length - 1) {
          this.newGame();
          this.start(0);
        }
        break;
    }
  }

  step() {
    if (!this.ready) return;
    if (this.game.state === 'failed') {
      if (--this.failureSteps === 0) this.start(this.game.fase.index);
      return;
    }
    if (this.game.state !== 'playing') return;
    this.game.step(this.inputs, STEP);
    for (const input of this.inputs) {
      input.jump = false;
      input.act = false;
    }
  }

  snapshot() {
    const { game } = this;
    const fase = game.fase && {
      ...game.fase,
      plates: game.fase.plates.map(({ owner, ...plate }) => plate),
      terminals: game.fase.terminals.map((terminal) => ({
        ...terminal,
        nearby: game.players.find((player) => terminal.near(player))?.id,
      })),
      exitOccupied: game.fase.exits.map((exit, i) => exit.contains(game.players[i])),
    };
    return JSON.stringify({
      type: 'state',
      code: this.code,
      revision: this.revision,
      status: game.state,
      unlocked: this.unlocked,
      ready: this.ready,
      members: this.slots.map((slot) => slot && { name: slot.name, connected: !!slot.socket }),
      game: { fase, players: game.players, score: { total: game.score.total, temp: game.score.temp } },
    });
  }
}

