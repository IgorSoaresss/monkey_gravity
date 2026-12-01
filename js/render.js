/**
 * RENDERIZAÇÃO PIXEL ART NO CANVAS.
 * Este módulo lê o estado do jogo para desenhar. Não atualiza a física, não
 * concede pontos e não decide colisões: essas responsabilidades são do motor.
 * Ordem visual: espaço → suportes/cabos → plataformas → mecanismos → astronautas.
 */

import { frames } from './sprite-frames.js';
import { W, H, FLOOR, CEILING, Fase, Jogador } from './engine.js';

/**
 * Paleta de identificação dos mecanismos e astronautas.
 */
const BLUE = '#02c9ff',
  RED = '#ff263c';

/**
 * Carrega as imagens pelos caminhos relativos ao módulo, permitindo servir o projeto em qualquer pasta.
 */
const load = (src) => {
  if (typeof Image === 'undefined') return null;
  const i = new Image();
  i.src = src;
  return i;
};
const space = load(new URL('../assets/menu-clean.png', import.meta.url)),
  sheet = load(new URL('../assets/astronauts.png', import.meta.url));

/**
 * Primitiva de pixel art: arredonda coordenadas e tamanhos para manter os retângulos nítidos.
 */
const box = (c, x, y, w, h, color) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/**
 * Desenha um polígono preenchido, opcionalmente com contorno.
 */
function shape(c, pts, fill, stroke, width = 2) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}

/**
 * Polígono de oito lados com cantos cortados, base das molduras da estação.
 */
function oct(c, x, y, w, h, fill, stroke = '#071022', cut = 8, width = 2) {
  shape(
    c,
    [
      [x + cut, y],
      [x + w - cut, y],
      [x + w, y + cut],
      [x + w, y + h - cut],
      [x + w - cut, y + h],
      [x + cut, y + h],
      [x, y + h - cut],
      [x, y + cut],
    ],
    fill,
    stroke,
    width,
  );
}

/**
 * Pequena luz com base escura e destaque claro, reutilizada em plataformas e equipamentos.
 */
function lamp(c, x, y, w, col = BLUE) {
  box(c, x - 3, y - 3, w + 6, 9, '#001025');
  box(c, x - 1, y - 1, w + 2, 6, col);
  box(c, x + 2, y, w - 4, 2, '#c8fbff');
}

/**
 * Cache das peças metálicas: cada variação é desenhada uma vez em um canvas auxiliar.
 */
const tiles = new Map();

/**
 * Cria uma peça de 64×32 pixels; seed seleciona a variação de painel e dos detalhes.
 */
function tile(seed) {
  if (tiles.has(seed)) return tiles.get(seed);
  const t = document.createElement('canvas');
  t.width = 64;
  t.height = 32;
  const c = t.getContext('2d');
  box(c, 0, 0, 64, 32, '#020a16');
  oct(c, 1, 1, 62, 29, ['#425e8a', '#506d9c', '#3a547c'][seed % 3], '#020b1e', 3);
  box(c, 4, 2, 56, 2, '#c1d5e7');
  box(c, 4, 5, 56, 2, '#7895bf');
  box(c, 4, 25, 56, 3, '#193557');
  box(c, 5, 28, 54, 2, '#071a31');
  for (const x of [7, 54]) {
    box(c, x, 8, 4, 5, '#152b46');
    box(c, x, 8, 2, 2, '#a2c9e5');
    box(c, x + 1, 12, 2, 1, '#071120');
  }
  if (seed % 4 === 0) {
    box(c, 20, 11, 25, 3, '#1f3454');
    box(c, 20, 16, 25, 3, '#1f3454');
  } else if (seed % 4 === 1) {
    box(c, 24, 10, 15, 11, '#294367');
    box(c, 25, 11, 12, 2, '#5e7fa8');
    box(c, 37, 13, 2, 7, '#122944');
  } else {
    box(c, 17, 14, 4, 3, '#2b4469');
    box(c, 40, 19, 9, 2, '#2b4469');
  }
  tiles.set(seed, t);
  return t;
}

/**
 * Reveste o retângulo da plataforma com as peças do cache e recorta os detalhes nos seus limites.
 */
export function metal(c, s) {
  c.save();
  c.beginPath();
  c.rect(s.x, s.y, s.w, s.h);
  c.clip();
  for (let y = s.y; y < s.y + s.h; y += 32)
    for (let x = s.x; x < s.x + s.w; x += 64) {
      const seed = Math.abs(Math.floor(x / 64) + Math.floor(y / 32) * 7) % 12;
      c.drawImage(tile(seed), x, y);
      if (seed % 5 === 0 && s.w > 70) lamp(c, x + 22, y + 19, 22);
    }
  box(c, s.x, s.y, s.w, 2, '#b9cfe4');
  box(c, s.x, s.y + s.h - 3, s.w, 3, '#041023');
  c.restore();
}

/**
 * Suporte decorativo entre duas alturas. Seu desenho não cria uma plataforma sólida.
 */
function strut(c, x, y1, y2) {
  box(c, x - 10, y1, 20, y2 - y1, '#020c1a');
  box(c, x - 7, y1, 14, y2 - y1, '#27466c');
  box(c, x - 3, y1, 5, y2 - y1, '#7798bb');
  box(c, x + 4, y1, 3, y2 - y1, '#0b2847');
  for (let y = y1 + 25; y < y2 - 8; y += 68) {
    oct(c, x - 15, y, 30, 15, '#325d87', '#02162e', 3);
    box(c, x - 8, y + 3, 4, 8, '#5a8cb4');
    box(c, x + 6, y + 3, 3, 7, BLUE);
  }
}

/**
 * Traça o mesmo caminho em camadas para representar cabo, cor do circuito e brilho central.
 */
function wire(c, pts, col, active = true) {
  for (const [w, color] of [
    [9, '#020819'],
    [5, active ? col : '#243a55'],
    [1, active ? '#e3faff' : '#45637e'],
  ]) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineJoin = 'miter';
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  for (const [x, y] of [pts[0], pts.at(-1)]) {
    box(c, x - 6, y - 7, 12, 14, '#061122');
    box(c, x - 3, y - 4, 6, 8, active ? col : '#425775');
  }
}

/**
 * Centraliza as legendas do cenário usando a fonte local do jogo.
 */
function text(c, str, x, y, color = '#e9f5ff', size = 12, align = 'center') {
  c.fillStyle = color;
  c.font = size + 'px Orbital, monospace';
  c.textAlign = align;
  c.fillText(str, x, y);
  c.textAlign = 'left';
}

/**
 * Desenha um astronauta a partir da folha de sprites.
 * save/restore isolam a translação, a rotação por gravidade invertida e o espelhamento do rosto.
 * O quadro depende de repouso, caminhada, salto, queda ou celebração.
 * reduced interrompe a alternância decorativa da caminhada; o movimento físico continua no motor.
 */
export function monkey(c, p, reduced = false, celebrate = false) {
  c.save();
  const pw = p.w ?? 30,
    ph = p.h ?? 46;
  c.translate(Math.round(p.x + pw / 2), Math.round(p.y + ph / 2));
  if (p.g < 0) c.rotate(Math.PI);
  if (p.facing < 0) c.scale(-1, 1);

  /**
   * Escolhe o quadro de animação sem alterar posição, velocidade ou caixa de colisão.
   */
  let frame = celebrate
    ? 5
    : !p.grounded && p.vy !== undefined
      ? p.vy * p.g < 0
        ? 3
        : 4
      : !reduced && Math.abs(p.vx) > 8
        ? (Math.floor((p.walk ?? 0) / 13) % 2) + 1
        : 0;

  /**
   * Recorta o quadro da imagem e usa uma escala uniforme para preservar as proporções do personagem.
   */
  if (sheet?.complete && sheet.naturalWidth) {
    const row = p.id ? 1 : 0,
      [sx, sy, sw, sh] = frames[row][frame],
      idle = frames[row][0],
      scale = 54 / idle[3],
      foot = idle[1] + idle[3];
    c.imageSmoothingEnabled = false;
    c.drawImage(
      sheet,
      sx,
      sy,
      sw,
      sh,
      (sx - frame * 256 - 155) * scale,
      (sy - foot) * scale + ph / 2,
      sw * scale,
      sh * scale,
    );
  } else {
    box(c, -15, -21, 30, 30, '#f4f5e9');
    box(c, -12, -17, 24, 23, '#804517');
    box(c, -9, -14, 18, 18, '#f9c77e');
    box(c, -7, -9, 3, 5, '#160c09');
    box(c, 5, -9, 3, 5, '#160c09');
    box(c, -10, 10, 20, 14, '#eff7ff');
    box(c, -9, 21, 7, 4, p.id ? RED : BLUE);
    box(c, 2, 21, 7, 4, p.id ? RED : BLUE);
  }
  c.restore();
}

/**
 * Mecanismo central: compartilha a base visual e especializa a porta de Sincronia ou o núcleo final.
 */
function reactor(c, f, time, reduced) {
  const x = 640,
    y = f.core ? 255 : 255,
    w = f.core ? 200 : 116,
    h = f.core ? 220 : 104;
  const col = f.core ? (f.restored ? '#12e6ff' : '#13bcea') : BLUE;
  if (f.sync) {
    oct(c, 548, 175, 184, 214, '#142946', '#020a18', 14, 5);
    oct(c, 558, 185, 164, 194, '#5877a2', '#9abdd9', 10);
    for (const a of [-1, 1]) {
      const dx = f.synchronized ? a * 52 : 0;
      oct(c, 566 + (a > 0 ? 76 : 0) + dx, 197, 72, 170, '#263f65', '#051326', 8);
      box(c, 578 + (a > 0 ? 76 : 0) + dx, 210, 45, 140, '#355581');
    }
    for (let y = 205; y < 360; y += 22) {
      shape(
        c,
        [
          [551, y],
          [558, y + 7],
          [558, y + 18],
          [551, y + 11],
        ],
        '#e4ac3b',
      );
      shape(
        c,
        [
          [722, y],
          [729, y + 7],
          [729, y + 18],
          [722, y + 11],
        ],
        '#e4ac3b',
      );
    }
    text(
      c,
      f.synchronized ? 'ABERTA' : 'SINCRONIA',
      640,
      281,
      f.synchronized ? '#4aff9a' : '#acd0f5',
      12,
    );
    lamp(c, 578, 184, 35, RED);
    lamp(c, 668, 184, 35, BLUE);
    return;
  }
  if (f.core) {
    oct(c, 574, 55, 132, 65, '#496d99', '#020b20', 10, 4);
    oct(c, 585, 64, 110, 46, '#03152d', '#8eb6d9', 7);
    text(c, 'NÚCLEO', 640, 82, '#f2f7ff', 11);
    text(c, f.restored ? 'RESTAURADO' : 'PENDENTE', 640, 99, f.restored ? '#47ff93' : '#a4c4e7', 9);
    strut(c, 640, 120, 160);
  }
  oct(c, x - w / 2 - 11, y - h / 2 + 7, w + 22, h - 14, '#112e50', '#020a18', 24, 5);
  oct(c, x - w / 2, y - h / 2, w, h, '#4b6c9c', '#88afd2', 24, 3);
  oct(c, x - w / 2 + 12, y - h / 2 + 12, w - 24, h - 24, '#193d63', '#07162e', 20, 4);
  if (f.core) {
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        c.save();
        c.translate(x + dx * 62, y + dy * 63);
        c.rotate((dx * dy * Math.PI) / 4);
        oct(c, -35, -13, 70, 26, '#244970', '#06172c', 4);
        lamp(c, -24, -2, 48, dx === dy ? BLUE : RED);
        c.restore();
      }
  }
  const r = f.core ? 46 : 22;
  oct(c, x - r - 10, y - r - 10, r * 2 + 20, r * 2 + 20, '#3b6692', '#091428', 15, 3);
  oct(c, x - r, y - r, r * 2, r * 2, '#025b9b', '#7deaff', 12, 3);
  oct(c, x - r + 9, y - r + 9, r * 2 - 18, r * 2 - 18, col, '#d1ffff', 8, 3);
  if (f.core && !reduced) {
    c.globalAlpha = 0.15 + Math.sin(time * 2) * 0.05;
    oct(c, x - r - 17, y - r - 17, r * 2 + 34, r * 2 + 34, '#00d4ff', null, 20);
    c.globalAlpha = 1;
  }
  for (const dx of [-1, 1]) {
    box(c, x + dx * (w / 2 - 4) - 5, y - 11, 10, 22, '#12294b');
    box(c, x + dx * (w / 2 - 4) - 2, y - 6, 4, 12, BLUE);
  }
}

/**
 * Mostra a saída com sua cor, símbolo e disponibilidade, consultando o estado de restauração da fase.
 */
function portal(c, e, enabled) {
  const col = e.id ? RED : BLUE,
    x = e.x,
    y = e.y;
  oct(c, x - 5, y - 5, e.w + 10, e.h + 8, '#203f65', '#020a1b', 13, 4);
  oct(c, x, y, e.w, e.h, '#456899', '#9cbadb', 11, 3);
  oct(c, x + 8, y + 7, e.w - 16, e.h - 9, enabled ? '#082a4a' : '#112238', '#07101d', 8, 3);
  lamp(c, x + 22, y + 3, e.w - 44, enabled ? col : '#536d88');
  for (const xx of [x + 6, x + e.w - 10]) {
    box(c, xx, y + 20, 4, e.h - 30, enabled ? col : '#4a607a');
    box(c, xx + 1, y + 25, 2, e.h - 42, enabled ? '#c5faff' : '#718096');
  }
  text(c, e.id ? '▼' : '▲', x + e.w / 2, y + 34, enabled ? col : '#7b91aa', 19);
  oct(
    c,
    x + e.w / 2 - 15,
    y + 47,
    30,
    30,
    enabled ? col : '#263d57',
    enabled ? '#b8ffff' : '#71859e',
    9,
    2,
  );
  oct(c, x + e.w / 2 - 8, y + 54, 16, 16, enabled ? '#8ef3ff' : '#1c314a', null, 5);
}

/**
 * Desenha o monitor e a indicação contextual de tecla, recarga ou ativação.
 */
function terminal(c, t, f, keyLabels, players) {
  const col = t.face === 1 ? BLUE : RED;
  c.save();
  c.translate(t.x + t.w / 2, t.y + t.h / 2);
  if (t.face < 0) c.scale(1, -1);
  oct(c, -23, -22, 46, 39, '#3a5e87', '#020b1b', 5, 3);
  box(c, -18, -18, 36, 28, '#02142a');
  box(c, -15, -15, 30, 22, t.active ? '#164c53' : '#0b365b');
  box(c, -14, -14, 28, 2, t.active ? '#59ff9a' : col);
  if (t.active) {
    text(c, '✓', 0, 6, '#a4ffcb', 22);
  } else if (t.mode === 'invert') {
    text(c, '↻', 0, 6, '#fff5ed', 25);
  } else {
    box(c, -10, -7, 6, 6, t.active ? '#5dff94' : col);
    box(c, 0, -7, 10, 2, t.active ? '#5dff94' : col);
    box(c, 0, -2, 10, 2, t.active ? '#5dff94' : col);
    box(c, -10, 3, 20, 2, t.active ? '#5dff94' : col);
  }
  box(c, -4, 17, 8, 4, '#7290b1');
  box(c, -23, 21, 46, 3, '#1f3f60');
  c.restore();
  const p = players.find((p) => t.near ? t.near(p) : t.nearby === p.id);
  if (p) {
    const label = t.active
      ? '✓ ATIVADO'
      : f.cooldown && t.mode === 'invert'
        ? 'RECARGA'
        : (keyLabels?.[p.id] ?? (p.id ? 'ENTER' : 'E'));
    text(
      c,
      label,
      t.x + 22,
      t.face === 1 ? t.y - 10 : t.y + t.h + 17,
      t.active ? '#5dff94' : '#e9faff',
      9,
    );
  }
}

/**
 * QUADRO COMPLETO: desenha o mundo de 1280×520 sem alterar os dados recebidos. time está em segundos.
 */
export function render(c, game, time = 0, reduced = true) {
  c.imageSmoothingEnabled = false;
  box(c, 0, 0, W, H, '#00112b');
  if (space?.complete && space.naturalWidth) c.drawImage(space, 0, -248, 2980, 1678);
  else for (let i = 0; i < 60; i++) box(c, (i * 173) % W, (i * 97) % H, 1, 1, '#69b6f4');
  const f = game.fase;
  if (!f) return;

  /**
   * Camada de fundo: suportes e cabos ficam atrás das áreas sólidas.
   */
  for (const [x, y1, y2] of f.struts ?? []) strut(c, x, y1, y2);
  if (['hub', 'relay', 'core'].includes(f.decor)) strut(c, 640, 32, 480);
  for (const t of f.terminals)
    if (t.mode !== 'invert')
      wire(
        c,
        [
          [t.x + 22, t.face === 1 ? t.y + t.h : t.y],
          [t.x + 22, t.face === 1 ? 465 : 48],
          [t.face === 1 ? 580 : 700, t.face === 1 ? 465 : 48],
          [t.face === 1 ? 580 : 700, 255],
        ],
        t.face === 1 ? BLUE : RED,
        t.active,
      );
  for (const p of f.plates) {
    const gate = f.gates.find((g) => g.plate === p.id);
    wire(
      c,
      [
        [p.x + 32, p.face === 1 ? FLOOR - 3 : CEILING + 3],
        [p.x + 32, p.face === 1 ? FLOOR - 18 : CEILING + 18],
        [gate ? gate.x + 13 : 640, p.face === 1 ? FLOOR - 18 : CEILING + 18],
        [gate ? gate.x + 13 : 640, gate ? gate.y + 40 : 255],
      ],
      p.core ? '#e6b63e' : p.face === 1 ? BLUE : RED,
      p.active || f.synchronized || (f.restored && p.core),
    );
  }

  /**
   * Camada estrutural: as mesmas plataformas usadas na física são desenhadas aqui.
   */
  for (const s of f.platforms) metal(c, s);
  reactor(c, f, time, reduced);

  /**
   * Portas: abertas e travadas mantêm sinais distintos; fechadas exibem o painel bloqueador.
   */
  for (const g of f.gates) {
    const col = g.face === 1 ? RED : BLUE;
    metal(c, { x: g.x - 7, y: g.y - 4, w: g.w + 14, h: 8 });
    box(c, g.x - 6, g.y, 5, g.h, '#5c83aa');
    box(c, g.x + g.w + 1, g.y, 5, g.h, '#5c83aa');
    if (!g.open) {
      metal(c, g);
      box(c, g.x + 6, g.y + 12, g.w - 12, g.h - 24, '#03152b');
      box(c, g.x + 10, g.y + 18, 6, g.h - 36, col);
      for (let y = g.y + 18; y < g.y + g.h - 10; y += 19) box(c, g.x + 9, y, 8, 2, '#c5eeff');
    } else {
      box(c, g.x, g.y, g.w, 7, col);
      text(c, g.latched ? '✓' : '↑', g.x + g.w / 2, g.y + 23, '#5effb3', 13);
    }
  }
  for (const p of f.plates) {
    const col = p.core ? '#f9c84b' : p.face === 1 ? BLUE : RED;
    oct(c, p.x - 5, p.y - 2, p.w + 10, 12, '#294766', '#061125', 3);
    box(c, p.x, p.y + (p.active ? 3 : 0), p.w, p.active ? 4 : 6, p.active ? '#a8ffd1' : col);
    for (let i = 0; i < 3; i++)
      box(c, p.x + 8 + i * 19, p.y + 1, 8, 2, p.active ? '#ffffe3' : '#d3eeff');
  }
  for (const t of f.terminals) terminal(c, t, f, game.keyLabels, game.players);

  /**
   * A redução de animações remove a oscilação do desenho elétrico, mantendo o campo e sua colisão.
   */
  for (const h of f.hazards) {
    const col = h.face === 1 ? BLUE : RED;
    wire(
      c,
      [
        [h.x - 1, h.y + 6],
        [h.x - 1, h.y + 6],
      ],
      col,
    );
    box(c, h.x - 7, h.y - 4, 7, 20, '#4a719a');
    box(c, h.x + h.w, h.y - 4, 7, 20, '#4a719a');
    c.beginPath();
    for (let x = 0; x <= h.w; x += 4) {
      const y = h.y + 6 + (x % 8 ? 3 : -3) + (reduced ? 0 : Math.sin(time * 18 + x) * 1.5);
      if (!x) c.moveTo(h.x + x, y);
      else c.lineTo(h.x + x, y);
    }
    c.strokeStyle = col;
    c.lineWidth = 5;
    c.stroke();
    c.strokeStyle = '#e3ffff';
    c.lineWidth = 1;
    c.stroke();
  }
  for (const e of f.exits) portal(c, e, f.restored);
  for (const p of game.players) monkey(c, p, reduced);
  for (let x = 26; x < W - 26; x += 180) {
    lamp(c, x + 32, 15, 28);
    lamp(c, x + 92, FLOOR + 18, 28);
  }
}

/**
 * Miniatura: instancia um mapa de demonstração e aplica escala uniforme com recorte, sem deformar o cenário.
 */
export function preview(c, index) {
  const f = new Fase(index),
    players = [new Jogador(0, 'Azul'), new Jogador(1, 'Vermelho')];
  c.save();
  const scale = Math.max(c.canvas.width / W, c.canvas.height / H);
  c.translate((c.canvas.width - W * scale) / 2, (c.canvas.height - H * scale) / 2);
  c.scale(scale, scale);
  render(c, { fase: f, players }, 0, true);
  c.restore();
}

/**
 * Menu, seleção e celebração aguardam esta promessa para redesenhar quando os recursos estiverem prontos.
 */
export const assetsReady = Promise.all(
  [space, sheet].filter(Boolean).map((i) =>
    i.complete
      ? Promise.resolve()
      : new Promise((resolve) => {
          i.addEventListener('load', resolve, { once: true });
          i.addEventListener('error', resolve, { once: true });
        }),
  ),
);

