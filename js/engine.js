/**
 * MOTOR DO JOGO — regras e física independentes da interface.
 * Este módulo não acessa o DOM nem desenha no canvas. Ele recebe comandos dos
 * jogadores, atualiza o mundo e emite eventos que app.js apresenta na tela.
 * Convenções: x cresce para a direita; y cresce para baixo; dt está em segundos.
 * g = 1 significa gravidade para baixo; g = -1, gravidade para cima.
 * id = 0 identifica o astronauta azul; id = 1 identifica o vermelho.
 */

/**
 * Dimensões lógicas do cenário. O CSS redimensiona a imagem sem mudar a física.
 */
export const W = 1280,
  H = 520;
export const FLOOR = 480,
  CEILING = 32;

/**
 * Parâmetros da física: velocidades em pixels/segundo e acelerações em pixels/segundo².
 * coyote: tolerância para pular logo após sair de uma borda, em segundos.
 * buffer: tempo durante o qual um salto pressionado antes do pouso fica aguardando.
 * Object.freeze impede mudanças acidentais neste conjunto de valores.
 */
export const PHYSICS = Object.freeze({
  speed: 260,
  acceleration: 2400,
  drag: 3100,
  gravity: 1500,
  jump: 560,
  fall: 760,
  coyote: 0.1,
  buffer: 0.12,
});

/**
 * Colisão AABB: dois retângulos se cruzam quando seus intervalos se sobrepõem nos dois eixos.
 */
export const overlap = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/**
 * Aproxima a velocidade atual da desejada, respeitando a aceleração ou a frenagem por passo.
 */
const approach = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));

/**
 * Retângulo sólido usado tanto no desenho quanto na resolução das colisões.
 */
export class Plataforma {
  constructor(x, y, w, h) {
    Object.assign(this, { x, y, w, h });
  }
}

/**
 * Estado de um astronauta: posição, tamanho da caixa de colisão, velocidade,
 * gravidade, direção do rosto e informações usadas pelo salto e pela animação.
 */
export class Jogador {
  constructor(id, nome) {
    Object.assign(this, { id, nome, w: 30, h: 46 });
    this.reset();
  }

  /**
   * Reposiciona o astronauta no início da tentativa, com as gravidades opostas originais.
   */
  reset() {
    Object.assign(this, {
      x: 120,
      y: this.id ? CEILING : FLOOR - this.h,
      vx: 0,
      vy: 0,
      g: this.id ? -1 : 1,
      grounded: true,
      facing: 1,
      walk: 0,
      coyote: PHYSICS.coyote,
      buffer: 0,
    });
  }
}

/**
 * Placa acionada pelo contato de um astronauta apoiado na superfície correta.
 * surface é a coordenada do apoio; core diferencia as placas douradas do núcleo.
 */
export class PlacaPressao {
  constructor(id, x, face, core = false, surface = face === 1 ? FLOOR : CEILING) {
    Object.assign(this, {
      id,
      x,
      face,
      core,
      surface,
      y: face === 1 ? surface - 8 : surface,
      w: 64,
      h: 8,
      active: false,
      owner: null,
    });
  }

  /**
   * owner guarda quem está pressionando a placa; active resume a presença desse jogador.
   */
  update(players) {
    this.owner = players.find(
      (p) =>
        p.g === this.face &&
        p.grounded &&
        p.x + p.w > this.x + 5 &&
        p.x < this.x + this.w - 5 &&
        Math.abs((this.face === 1 ? p.y + p.h : p.y) - this.surface) < 2,
    );
    this.active = !!this.owner;
  }
}

/**
 * Passagem controlada por placa, circuito ou sincronização.
 * open retira a porta da lista de sólidos; latched mantém a passagem aberta após a travessia.
 */
export class Porta {
  constructor(id, x, face, plate) {
    Object.assign(this, {
      id,
      x,
      face,
      plate,
      y: face === 1 ? FLOOR - 100 : CEILING,
      w: 26,
      h: 100,
      open: false,
      latched: false,
    });
  }

  /**
   * Combina a trava permanente, o sinal externo e a placa associada.
   * A porta só volta a fechar quando nenhum astronauta ocupa seu vão.
   */
  update(plates, players, signal = false) {
    if (this.open && players.some((p) => p.g === this.face && p.x > this.x + this.w + 2))
      this.latched = true;
    const wanted = this.latched || signal || plates.find((p) => p.id === this.plate)?.active;
    if (wanted) this.open = true;
    else if (!players.some((p) => overlap(p, this))) this.open = false;
  }
}

/**
 * Terminal de interação. O mesmo objeto atende três modos:
 * invert troca a gravidade da dupla; connect e power registram a ativação de um circuito.
 */
export class TerminalGravidade {
  constructor(id, x, face, mode = 'invert', surface = face === 1 ? FLOOR : CEILING) {
    Object.assign(this, {
      id,
      x,
      face,
      mode,
      surface,
      y: face === 1 ? surface - 44 : surface,
      w: 44,
      h: 44,
      active: false,
    });
  }

  /**
   * Para interagir, o jogador precisa estar apoiado, orientado e perto do terminal nos dois eixos.
   */
  near(p) {
    return (
      p.grounded &&
      p.g === this.face &&
      Math.abs(p.x + p.w / 2 - (this.x + this.w / 2)) < 60 &&
      Math.abs((this.face === 1 ? p.y + p.h : p.y) - this.surface) < 3
    );
  }
}

/**
 * Área de perigo que encerra a tentativa ao tocar a caixa de colisão de um jogador.
 */
export class CampoEletrico {
  constructor(x, face, w = 72) {
    Object.assign(this, { x, w, face, y: face === 1 ? FLOOR - 12 : CEILING, h: 12 });
  }
}

/**
 * Porta de saída vinculada à identidade do jogador e a uma orientação de gravidade.
 */
export class Saida {
  constructor(id, face) {
    Object.assign(this, { id, face, x: 1150, y: face === 1 ? FLOOR - 94 : CEILING, w: 84, h: 94 });
  }

  /**
   * Estar perto da saída não basta: é preciso ser o astronauta correspondente e estar apoiado.
   */
  contains(p) {
    return p.id === this.id && p.g === this.face && p.grounded && overlap(p, this);
  }
}

/**
 * Separa pontos consolidados (total) dos pontos da tentativa atual (temp).
 * seen evita repetir uma recompensa na tentativa; completed evita acumular pontos
 * ao rejogar uma fase já concluída na mesma missão.
 */
export class SistemaPontuacao {
  constructor() {
    this.total = [0, 0];
    this.temp = [0, 0];
    this.seen = new Set();
    this.completed = new Set();
  }
  start(id) {
    this.id = id;
    this.temp = [0, 0];
    this.seen.clear();
  }

  /**
   * Retorna false quando a ação ou a fase já foi premiada; caso contrário, registra os pontos provisórios.
   */
  award(player, id, value) {
    if (this.completed.has(this.id) || this.seen.has(id)) return false;
    this.seen.add(id);
    this.temp[player] += value;
    return true;
  }

  /**
   * Consolida a tentativa com o bônus de conclusão e limpa os pontos provisórios.
   */
  finish() {
    const delta = this.completed.has(this.id) ? [0, 0] : this.temp.map((n) => n + 100);
    this.total = this.total.map((n, i) => n + delta[i]);
    this.completed.add(this.id);
    this.temp = [0, 0];
    return delta;
  }
}
// World coordinates are shared by rendering, collision and level thumbnails.

/**
 * DADOS DOS CINCO MAPAS — os números também são usados pelo renderizador.
 * blocks: [x, y, largura, altura] de cada plataforma sólida.
 * plates: [x, face, placaDoNucleo?, superfície?].
 * gates: [x, face, índiceDaPlacaOuNomeDoSinal].
 * terminals: [x, face, modo, superfície?].
 * hazards: [x, face, largura]. exits: [gravidadeDoAzul, gravidadeDoVermelho].
 * struts: [x, yInicial, yFinal] dos suportes decorativos, sem colisão.
 * sync e core habilitam regras específicas; decor escolhe o mecanismo desenhado.
 * Os índices dos mapas vão de 0 a 4; a interface apresenta as fases de 1 a 5.
 */
export const levelData = [
  {
    name: 'DESPERTAR',
    subtitle: 'Uma estação. Duas gravidades.',
    hint: 'Acionem o inversor inicial. Azul mantém a placa superior; Vermelho abre a segunda passagem.',
    exits: [-1, 1],
    terminals: [
      [175, 1, 'invert'],
      [175, -1, 'invert'],
    ],
    plates: [
      [400, -1],
      [810, 1],
    ],
    gates: [
      [660, 1, 0],
      [1010, -1, 1],
    ],
    blocks: [
      [300, 155, 470, 28],
      [745, 155, 28, 75],
      [745, 210, 250, 28],
      [970, 155, 245, 28],
      [275, 300, 280, 28],
      [555, 275, 140, 50],
      [695, 300, 195, 28],
      [865, 300, 28, 65],
      [865, 345, 350, 28],
      [480, 460, 290, 20],
    ],
    struts: [
      [340, 32, 155],
      [615, 183, 275],
      [615, 325, 460],
      [1040, 32, 155],
    ],
    decor: 'hub',
  },
  {
    name: 'CONEXÃO',
    subtitle: 'Conectem os circuitos da estação.',
    hint: 'Ativem os dois terminais: um na plataforma inferior e outro na superior. Cada circuito abre uma porta.',
    terminals: [
      [570, 1, 'connect', 400],
      [360, -1, 'connect', 112],
    ],
    gates: [
      [1060, 1, 'circuit1'],
      [1060, -1, 'circuit0'],
    ],
    blocks: [
      [255, 84, 220, 28],
      [455, 120, 360, 28],
      [795, 150, 180, 28],
      [955, 120, 260, 28],
      [255, 320, 160, 28],
      [395, 285, 190, 28],
      [585, 285, 135, 45],
      [720, 285, 145, 28],
      [845, 320, 370, 28],
      [460, 400, 300, 28],
    ],
    struts: [
      [270, 32, 84],
      [595, 148, 285],
      [595, 330, 400],
      [325, 348, 480],
      [880, 32, 150],
      [1040, 32, 120],
    ],
    decor: 'relay',
  },
  {
    name: 'INVERSÃO',
    subtitle: 'O teto também é um caminho.',
    hint: 'No terminal inicial, invertam a gravidade dos dois. Saltem os campos elétricos antes das saídas.',
    exits: [-1, 1],
    terminals: [
      [180, 1, 'invert'],
      [180, -1, 'invert'],
    ],
    hazards: [
      [760, 1, 76],
      [870, -1, 76],
    ],
    blocks: [
      [250, 118, 135, 26],
      [430, 142, 250, 28],
      [820, 200, 190, 28],
      [1010, 145, 205, 28],
      [350, 265, 155, 28],
      [550, 305, 170, 28],
      [820, 265, 140, 28],
      [1035, 325, 180, 28],
      [265, 380, 125, 28],
      [400, 415, 120, 26],
      [550, 420, 175, 28],
      [930, 400, 100, 28],
    ],
    struts: [
      [275, 32, 118],
      [455, 32, 142],
      [600, 170, 305],
      [875, 32, 122],
      [875, 293, 480],
      [1110, 173, 325],
    ],
    decor: 'inverter',
  },
  {
    name: 'SINCRONIA',
    subtitle: 'Só se abre com os dois.',
    hint: 'Pisem juntos nas duas placas do setor esquerdo até liberar a porta central. Depois, saltem os campos elétricos.',
    plates: [
      [360, 1],
      [360, -1],
    ],
    sync: true,
    gates: [
      [630, 1, 'sync'],
      [630, -1, 'sync'],
    ],
    hazards: [
      [970, 1, 76],
      [850, -1, 76],
    ],
    blocks: [
      [230, 150, 160, 28],
      [365, 260, 145, 28],
      [535, 175, 215, 28],
      [535, 350, 215, 28],
      [805, 150, 150, 28],
      [805, 260, 150, 28],
      [835, 365, 110, 28],
      [1030, 320, 185, 28],
      [1010, 145, 205, 28],
    ],
    struts: [
      [275, 32, 150],
      [275, 178, 480],
      [850, 32, 150],
      [850, 178, 260],
      [850, 288, 365],
      [1110, 32, 145],
      [1110, 173, 320],
    ],
    decor: 'sync',
  },
  {
    name: 'NÚCLEO',
    subtitle: 'Restaurem o coração da estação.',
    hint: 'Ativem os dois terminais. Depois, ocupem juntos as placas douradas para restaurar o núcleo e liberar as saídas.',
    core: true,
    terminals: [
      [300, 1, 'power', 455],
      [300, -1, 'power'],
    ],
    plates: [
      [1000, 1, true],
      [1000, -1, true],
    ],
    hazards: [
      [475, 1, 80],
      [850, 1, 72],
      [850, -1, 72],
    ],
    blocks: [
      [225, 150, 220, 28],
      [255, 300, 235, 28],
      [500, 285, 70, 28],
      [710, 285, 70, 28],
      [810, 150, 110, 28],
      [965, 150, 250, 28],
      [810, 300, 110, 28],
      [965, 300, 250, 28],
      [210, 455, 150, 25],
    ],
    struts: [
      [280, 32, 150],
      [280, 178, 300],
      [280, 328, 455],
      [1060, 32, 150],
      [1060, 178, 300],
      [1060, 328, 480],
    ],
    decor: 'core',
  },
];

/**
 * Cria uma instância jogável a partir de levelData.
 * Cada início monta novos objetos de mecanismos e zera os seus temporizadores.
 * As quatro bordas e as plataformas descritas no mapa compõem os sólidos fixos.
 */
export class Fase {
  constructor(index) {
    if (!Number.isInteger(index) || !levelData[index]) throw new RangeError('Fase inválida');
    this.index = index;
    const d = levelData[index];
    Object.assign(this, d);
    this.platforms = [
      new Plataforma(0, 0, W, CEILING),
      new Plataforma(0, FLOOR, W, H - FLOOR),
      new Plataforma(0, 0, 24, H),
      new Plataforma(W - 24, 0, 24, H),
      ...(d.blocks ?? []).map((b) => new Plataforma(...b)),
    ];
    this.plates = (d.plates ?? []).map((p, i) => new PlacaPressao('plate' + i, ...p));
    this.gates = (d.gates ?? []).map(
      (g, i) => new Porta('gate' + i, g[0], g[1], typeof g[2] === 'number' ? 'plate' + g[2] : g[2]),
    );
    this.terminals = (d.terminals ?? []).map((t, i) => new TerminalGravidade('term' + i, ...t));
    this.hazards = (d.hazards ?? []).map((h) => new CampoEletrico(...h));
    this.exits = (d.exits ?? [1, -1]).map((face, id) => new Saida(id, face));
    this.restored = !d.core;
    this.coreTime = 0;
    this.exitTime = 0;
    this.cooldown = 0;
    this.syncTime = 0;
    this.synchronized = false;
  }
}

/**
 * Verifica o apoio dos pés, ou da parte superior da caixa sob gravidade invertida.
 * Uma pequena tolerância numérica evita oscilações no contato com a superfície.
 */
function supported(p, solids) {
  const edge = p.g === 1 ? p.y + p.h : p.y;
  return solids.some(
    (s) =>
      p.x + p.w > s.x + 0.01 &&
      p.x < s.x + s.w - 0.01 &&
      Math.abs(edge - (p.g === 1 ? s.y : s.y + s.h)) < 0.08,
  );
}

/**
 * ATUALIZAÇÃO DE UM JOGADOR.
 * axis: -1 para esquerda, 0 parado, 1 para direita.
 * jump: comando de salto que começou agora; jumpHeld: tecla de salto ainda segurada.
 * solids: plataformas e portas fechadas. Esta função não concede pontos nem troca de fase.
 */
export function move(p, axis, jump, solids, dt, jumpHeld = true) {
  dt = Math.max(0, Math.min(dt, 1 / 30));
  if (!dt) return;
  axis = Math.max(-1, Math.min(1, Number(axis) || 0));

  /**
   * 1. Guarda o salto por uma janela curta e identifica o apoio atual.
   * O salto acontece quando existe comando guardado e ainda há tolerância de apoio.
   */
  p.buffer = jump ? PHYSICS.buffer : Math.max(0, p.buffer - dt);
  p.grounded = supported(p, solids) && p.vy * p.g >= 0;
  p.coyote = p.grounded ? PHYSICS.coyote : Math.max(0, p.coyote - dt);
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -p.g * PHYSICS.jump;
    p.grounded = false;
    p.coyote = 0;
    p.buffer = 0;
  }

  /**
   * 2. Aplica aceleração/frenagem horizontal e a gravidade vertical.
   * Soltar o salto limita a subida, produzindo a diferença entre salto curto e longo.
   */
  p.vx = approach(p.vx, axis * PHYSICS.speed, (axis ? PHYSICS.acceleration : PHYSICS.drag) * dt);
  if (axis) p.facing = Math.sign(axis);
  if (!jumpHeld && p.vy * p.g < -220) p.vy = -p.g * 220;
  p.vy = Math.max(-PHYSICS.fall, Math.min(PHYSICS.fall, p.vy + p.g * PHYSICS.gravity * dt));

  /**
   * 3. Resolve primeiro o eixo X. O teste usa a posição anterior e a prevista
   * para limitar o deslocamento na borda do sólido antes que a caixa o atravesse.
   */
  const oldX = p.x,
    dx = p.vx * dt;
  let nextX = oldX + dx;
  for (const s of solids)
    if (p.y < s.y + s.h - 0.01 && p.y + p.h > s.y + 0.01) {
      if (dx > 0 && oldX + p.w <= s.x + 0.05 && nextX + p.w > s.x)
        nextX = Math.min(nextX, s.x - p.w);
      if (dx < 0 && oldX >= s.x + s.w - 0.05 && nextX < s.x + s.w)
        nextX = Math.max(nextX, s.x + s.w);
    }
  p.x = nextX;
  if (Math.abs(nextX - oldX - dx) > 0.01) p.vx = 0;

  /**
   * 4. Repete a resolução no eixo Y e, ao final, recalcula o apoio e a distância de caminhada.
   */
  const oldY = p.y,
    dy = p.vy * dt;
  let nextY = oldY + dy;
  for (const s of solids)
    if (p.x < s.x + s.w - 0.01 && p.x + p.w > s.x + 0.01) {
      if (dy > 0 && oldY + p.h <= s.y + 0.05 && nextY + p.h > s.y)
        nextY = Math.min(nextY, s.y - p.h);
      if (dy < 0 && oldY >= s.y + s.h - 0.05 && nextY < s.y + s.h)
        nextY = Math.max(nextY, s.y + s.h);
    }
  p.y = nextY;
  if (Math.abs(nextY - oldY - dy) > 0.01) p.vy = 0;
  p.grounded = supported(p, solids) && p.vy * p.g >= 0;
  p.walk += Math.abs(p.x - oldX);
}

/**
 * COORDENADOR DA SIMULAÇÃO.
 * players, fase e score formam o estado da partida. emit(evento, dados) comunica
 * acontecimentos à interface sem acoplar o motor aos elementos HTML.
 */
export class Jogo {
  constructor(names, emit = () => {}) {
    this.players = names.map((n, id) => new Jogador(id, n));
    this.score = new SistemaPontuacao();
    this.emit = emit;
    this.state = 'select';
    this.tick = 0;
  }

  /**
   * Inicia ou reinicia uma fase, preservando os pontos já consolidados da missão.
   */
  start(index) {
    this.fase = new Fase(index);
    this.players.forEach((p) => p.reset());
    this.score.start(index);
    this.state = 'playing';
    this.emit('start', { index });
  }

  /**
   * Inverte os dois astronautas ao mesmo tempo e inicia a recarga do terminal.
   * Velocidade vertical e comandos guardados são limpos para tornar a inversão previsível.
   */
  invert(p, t) {
    if (this.fase.cooldown > 0 || !t.near(p)) return false;
    for (const q of this.players) {
      q.g *= -1;
      q.vy = 0;
      q.grounded = false;
      q.coyote = 0;
      q.buffer = 0;
    }
    this.fase.cooldown = 0.85;
    this.score.award(p.id, t.id, 10);
    this.emit('invert', { player: p });
    return true;
  }

  /**
   * Recebe um comando para cada jogador e avança apenas quando a partida está ativa.
   * O intervalo é limitado e dividido em subpassos de até 1/120 s para estabilizar colisões.
   * first garante que salto e interação sejam consumidos uma vez por chamada externa.
   */
  step(commands, dt) {
    if (this.state !== 'playing' || !Number.isFinite(dt) || dt <= 0) return;
    const n = Math.max(1, Math.ceil(Math.min(dt, 0.1) / (1 / 120))),
      slice = Math.min(dt, 0.1) / n;
    for (let i = 0; i < n && this.state === 'playing'; i++) this.update(commands, slice, i === 0);
  }

  /**
   * Ordem de um subpasso: interação → movimento → placas → portas → perigos → núcleo → saídas.
   */
  update(commands, dt, first) {
    this.tick++;
    const f = this.fase;
    f.cooldown = Math.max(0, f.cooldown - dt);

    /**
     * Interações são avaliadas antes do movimento, usando o apoio e a proximidade do instante atual.
     */
    if (first)
      for (const p of this.players)
        if (commands[p.id]?.act) {
          const t = f.terminals.find((t) => t.near(p));
          if (t) {
            if (t.mode === 'invert') {
              if (this.invert(p, t)) break;
            } else if (!t.active) {
              t.active = true;
              this.score.award(p.id, t.id, 10);
              this.emit('terminal', { player: p, terminal: t });
            }
          }
        }

    /**
     * Somente portas fechadas entram nos sólidos; uma porta aberta deixa de bloquear a passagem.
     */
    const solids = [...f.platforms, ...f.gates.filter((g) => !g.open)];
    for (const p of this.players) {
      const cmd = commands[p.id] ?? {};
      move(p, cmd.axis ?? 0, first && !!cmd.jump, solids, dt, cmd.jumpHeld ?? true);
    }

    /**
     * Atualiza as placas e emite o evento somente na transição de inativa para ativa.
     */
    for (const plate of f.plates) {
      const old = plate.active;
      plate.update(this.players);
      if (plate.active && !old) {
        if (!plate.core) this.score.award(plate.owner.id, plate.id, 10);
        this.emit('plate', { player: plate.owner, core: plate.core });
      }
    }

    /**
     * Sincronia precisa das duas placas ativas durante o tempo mínimo; depois, a liberação permanece.
     */
    if (f.sync && !f.synchronized) {
      f.syncTime = f.plates.every((p) => p.active) ? f.syncTime + dt : 0;
      if (f.syncTime >= 0.35) {
        f.synchronized = true;
        this.emit('sync', {});
      }
    }

    /**
     * Traduz o sinal de cada porta: placa, circuito inferior/superior ou sincronização da dupla.
     */
    f.gates.forEach((g) => {
      const old = g.open;
      const signal =
        g.plate === 'sync'
          ? f.synchronized
          : g.plate === 'circuit0'
            ? f.terminals[0]?.active
            : g.plate === 'circuit1'
              ? f.terminals[1]?.active
              : false;
      g.update(f.plates, this.players, signal);
      if (!old && g.open) this.emit('door', {});
    });

    /**
     * Falha: interrompe a simulação e descarta os pontos provisórios. app.js cuida do reinício automático.
     */
    if (
      this.players.some((p) => f.hazards.some((h) => overlap(p, h)) || p.y < -80 || p.y > H + 80)
    ) {
      this.state = 'failed';
      this.score.start(f.index);
      this.emit('fail', {});
      return;
    }

    /**
     * O núcleo só conta o tempo das placas quando os dois terminais já estão ativados.
     */
    if (f.core && !f.restored) {
      const powered = f.terminals.every((t) => t.active);
      f.coreTime =
        powered && f.plates.length === 2 && f.plates.every((p) => p.active) ? f.coreTime + dt : 0;
      if (f.coreTime >= 0.6) {
        f.restored = true;
        this.players.forEach((p) => this.score.award(p.id, 'core' + p.id, 30));
        this.emit('core', {});
      }
    }

    /**
     * As saídas precisam permanecer ocupadas juntas; afastar um jogador zera o progresso.
     */
    f.exitTime =
      f.restored && f.exits.every((e, i) => e.contains(this.players[i])) ? f.exitTime + dt : 0;

    /**
     * Ao concluir, consolida os pontos e avisa a interface para mostrar o resultado.
     */
    if (f.exitTime >= 0.5) {
      this.state = 'complete';
      const delta = this.score.finish();
      this.emit('complete', { index: f.index, delta });
    }
  }
}
