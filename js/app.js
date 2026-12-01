/**
 * CONTROLADOR DA PARTIDA — conexão entre HTML, motor, desenho e áudio.
 * Ponto de entrada de jogo.html. A física está em engine.js; este arquivo apenas
 * envia comandos, apresenta eventos e gerencia a navegação dos painéis.
 * Organização: estado → áudio → componentes → eventos do motor → navegação → teclado → loop.
 */

import { Jogo, levelData, SistemaPontuacao } from './engine.js';
import { render } from './render.js';
import {
  readSave,
  writeSave,
  validName,
  helpHTML,
  settingsUI,
  phaseCards,
  keyLabel,
} from './shared.js';
import { selectionUI } from './selection.js';
import { monkey, assetsReady } from './render.js';

/**
 * Referências do DOM e dados recebidos do menu pela URL.
 * held contém teclas mantidas; pressed contém comandos iniciados desde o último passo.
 * last e acc controlam o tempo acumulado do loop; failedUntil usa milissegundos de performance.now().
 */
const $ = (s) => document.querySelector(s),
  params = new URLSearchParams(location.search),
  names = [params.get('jogador1'), params.get('jogador2')],
  save = readSave(),
  overlay = $('#overlay'),
  modal = $('#modal'),
  canvas = $('#game'),
  ctx = canvas.getContext('2d');
let audio,
  notesTimer = 0,
  failedUntil = 0,
  captureTime = 0;
const held = new Set(),
  pressed = new Set();
let last = performance.now(),
  acc = 0;

/**
 * Áudio de efeitos: cria o AudioContext sob demanda e gera um tom curto com o volume configurado.
 */
function tone(freq = 440, duration = 0.09) {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(save.settings.effects * 0.035, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + duration);
  } catch {}
}

/**
 * Trilha sintetizada: toca notas espaçadas apenas durante a simulação ativa e com música habilitada.
 */
function music(time) {
  if (!audio || !save.settings.music || game.state !== 'playing' || time - notesTimer < 0.6) return;
  notesTimer = time;
  try {
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.type = 'sine';
    o.frequency.value = [130.81, 164.81, 196, 261.63][Math.floor(time / 0.6) % 4];
    g.gain.setValueAtTime(save.settings.music * 0.018, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.5);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + 0.5);
  } catch {}
}

/**
 * Registra um acontecimento e conserva os oito itens mais recentes, sem alterar os pontos.
 */
function log(text) {
  $('#empty-events').hidden = true;
  const li = document.createElement('li');
  li.textContent = text;
  $('#events').append(li);
  while ($('#events').children.length > 8) $('#events').firstElementChild.remove();
}

/**
 * Prepara um pop-up comum, limpa o seletor em tela completa e solta os comandos do teclado.
 */
function panel(title) {
  overlay.classList.remove('is-selection');
  modal.className = 'panel modal';
  modal.replaceChildren();
  modal.scrollTop = 0;
  const h = document.createElement('h1');
  h.textContent = title;
  modal.append(h);
  overlay.hidden = false;
  requestAnimationFrame(() => modal.querySelector('button,input')?.focus({ preventScroll: true }));
  held.clear();
  pressed.clear();
}

/**
 * Adiciona texto ao painel usando textContent, inclusive quando há nomes digitados pelos jogadores.
 */
function paragraph(text, cls) {
  let p = document.createElement('p');
  p.textContent = text;
  if (cls) p.className = cls;
  modal.append(p);
}
/**
 * Monta as ações do painel e encaminha o foco para o primeiro botão sem rolar a página.
 */
function buttons(items) {
  let box = document.createElement('div');
  box.className = 'buttons';
  for (const [text, fn] of items) {
    let b = document.createElement('button');
    b.textContent = text;
    b.addEventListener('click', () => {
      tone();
      fn();
    });
    box.append(b);
  }
  modal.append(box);
  box.firstElementChild?.classList.add('primary');
  setTimeout(() => box.firstElementChild?.focus({ preventScroll: true }), 0);
}

/**
 * Sincroniza o estado do motor com placar, gravidade, status e barra de saída.
 * O placar visível soma pontos consolidados e provisórios da tentativa atual.
 */
function scores() {
  for (const id of ['restart', 'pause', 'select']) $('#' + id).disabled = game.state === 'settings';
  game.keyLabels = save.settings.keys.map((k) => keyLabel(k.act));
  const status = $('#simulation');
  status.dataset.state = game.state;
  status.textContent =
    {
      playing: '● SIMULAÇÃO ATIVA',
      paused: 'Ⅱ SIMULAÇÃO PAUSADA',
      settings: 'Ⅱ CONFIGURAÇÕES',
      failed: '↻ REINICIANDO',
      complete: '✓ FASE CONCLUÍDA',
      select: '▣ SELEÇÃO',
      help: '? INSTRUÇÕES',
    }[game.state] ?? game.state;
  $('#exit-fill').style.width = Math.min(100, ((game.fase?.exitTime ?? 0) / 0.5) * 100) + '%';
  const percent = Math.min(100, Math.floor(((game.fase?.exitTime ?? 0) / 0.5) * 100));
  $('#exit-label').textContent = 'SAÍDA ' + percent + '%';
  document.querySelector('.exit-progress').setAttribute('aria-valuenow', String(percent));
  if (game.state === 'complete') $('#exit-label').textContent = '✓ SAÍDAS SINCRONIZADAS';
  game.players.forEach((p, i) => {
    $('#points' + (i + 1)).textContent = game.score.total[i] + game.score.temp[i];
    $('#gravity' + (i + 1)).textContent = p.g === 1 ? '↓' : '↑';
    $('#gravity' + (i + 1)).title = p.g === 1 ? 'Gravidade para baixo' : 'Gravidade para cima';
    $('#p' + (i + 1)).classList.toggle('gravidade-cima', p.g === -1);
    $('#p' + (i + 1)).classList.toggle('gravidade-baixo', p.g === 1);
  });
  $('#team').textContent =
    game.score.total.reduce((a, b) => a + b, 0) + game.score.temp.reduce((a, b) => a + b, 0);
  $('#score-state').textContent = game.score.temp.some(Boolean)
    ? 'INCLUI PROVISÓRIOS'
    : 'CONSOLIDADOS';
}

/**
 * Acrescenta uma linha ao histórico. Excluir essa linha é uma ação visual e não altera o motor.
 */
function history(index, delta) {
  const tr = document.createElement('tr');
  for (const txt of [
    `${index + 1} ${levelData[index].name}`,
    delta[0],
    delta[1],
    delta[0] + delta[1],
  ]) {
    let td = document.createElement('td');
    td.textContent = txt;
    tr.append(td);
  }
  const td = document.createElement('td'),
    b = document.createElement('button');
  b.textContent = 'Excluir';
  b.addEventListener('click', () => {
    tr.remove();
    $('#empty').hidden = !!$('#history').children.length;
  });
  td.append(b);
  tr.append(td);
  $('#history').append(tr);
  $('#empty').hidden = true;
}

/**
 * EVENTOS DO MOTOR.
 * O callback recebe start, terminal, sync, plate, door, invert, fail, core e complete.
 * Aqui ficam mensagens, efeitos sonoros, persistência do progresso e pop-ups de resultado.
 */
const game = new Jogo(
  names.map((n) => n?.trim() ?? ''),
  (event, d) => {
    if (event === 'start') {
      log(`Setor ${d.index + 1}: ${levelData[d.index].name}.`);
      $('#stage').textContent = `FASE ${d.index + 1} — ${levelData[d.index].name}`;
      $('#hint').textContent = levelData[d.index].hint;
      return;
    }
    if (event === 'terminal') {
      log(`${d.player.nome} conectou um terminal.`);
      tone(720, 0.15);
    }
    if (event === 'sync') {
      log('Placas sincronizadas! A passagem central está aberta.');
      tone(560, 0.2);
    }
    if (event === 'plate') {
      log(`${d.player.nome} ativou ${d.core ? 'uma placa de manutenção' : 'uma placa'}.`);
      tone(330);
    }
    if (event === 'door') {
      log('Uma passagem foi aberta.');
      tone(520);
    }
    if (event === 'invert') {
      log(`${d.player.nome} inverteu a gravidade da dupla.`);
      tone(220, 0.2);
    }
    /**
     * O relógio marca o prazo do reinício; o loop continua desenhando o aviso enquanto a física fica parada.
     */
    if (event === 'fail') {
      log('Campo elétrico! A dupla reiniciará a tentativa.');
      tone(100, 0.25);
      $('#fail-alert').hidden = false;
      failedUntil = performance.now() + 750;
    }
    if (event === 'core') {
      log('Núcleo restaurado! As saídas estão liberadas.');
      tone(880, 0.3);
      $('#hint').textContent = 'NÚCLEO RESTAURADO · Cheguem juntos às saídas.';
    }
    /**
     * Concluiu: salva o setor liberado e escolhe entre o resultado da fase e o encerramento da missão.
     */
    if (event === 'complete') {
      history(d.index, d.delta);
      if (!save.done.includes(d.index + 1)) save.done.push(d.index + 1);
      if (!writeSave(save)) log('O navegador não permitiu salvar o progresso.');
      log(`Fase concluída! Equipe +${d.delta[0] + d.delta[1]} pontos.`);
      tone(660, 0.3);
      if (d.index === 4) {
        panel('MISSÃO CONCLUÍDA!');
        victoryArt();
        paragraph('✓ ESTAÇÃO RESTAURADA', 'success');
        paragraph(
          'RESULTADO DA EQUIPE · ' + game.score.total.reduce((a, b) => a + b, 0) + ' PONTOS',
        );
        paragraph('Juntos, vocês encontraram o caminho de volta. A estação foi restaurada.');
        paragraph('5/5 FASES CONCLUÍDAS', 'success');
        buttons([
          [
            'JOGAR NOVAMENTE',
            () => {
              game.score = new SistemaPontuacao();
              $('#history').replaceChildren();
              $('#empty').hidden = false;
              start(0);
            },
          ],
          ['VOLTAR À SELEÇÃO', selection],
          ['MENU INICIAL', () => (location.href = 'av1.html')],
        ]);
      } else {
        panel('FASE CONCLUÍDA!');
        victoryArt();
        paragraph('Vocês conseguiram juntos!');
        paragraph(names[0] + ': ' + d.delta[0] + ' · ' + names[1] + ': ' + d.delta[1] + ' pontos');
        paragraph(
          `Próxima fase desbloqueada · +${d.delta[0] + d.delta[1]} pontos da equipe`,
          'success',
        );
        buttons([
          ['PRÓXIMA FASE', () => start(d.index + 1)],
          ['JOGAR NOVAMENTE', () => start(d.index)],
          ['SELEÇÃO DE FASES', selection],
        ]);
      }
    }
    scores();
  },
);

/**
 * Fecha os painéis, atualiza as teclas exibidas e inicia uma nova tentativa no motor.
 */
function start(index) {
  updateControls();
  overlay.classList.remove('is-selection');
  $('#fail-alert').hidden = true;
  overlay.hidden = true;
  game.keyLabels = save.settings.keys.map((k) => keyLabel(k.act));
  document.documentElement.dataset.reduced = String(save.settings.reduced);
  held.clear();
  pressed.clear();
  game.start(index);
  scores();
  tone(440);
  canvas.focus();
}

/**
 * Interrompe a simulação e reutiliza o seletor de setores que também aparece no menu.
 */
function selection() {
  game.state = 'select';
  held.clear();
  pressed.clear();
  overlay.hidden = false;
  overlay.classList.add('is-selection');
  modal.className = 'selection-host';
  selectionUI(
    modal,
    save,
    start,
    () => {
      if (game.fase) {
        game.state = 'paused';
        pause();
      } else location.href = 'av1.html';
    },
    game.fase?.index ?? 0,
  );
}

/**
 * Abre as configurações sem movimentar a equipe; back define o painel de retorno.
 */
function settings(back) {
  game.state = 'settings';
  panel('');
  settingsUI(modal, save, back);
}

/**
 * Cria o painel de pausa somente nos estados em que a operação é permitida.
 */
function pause() {
  if (game.state !== 'playing' && game.state !== 'paused' && game.state !== 'settings') return;
  game.state = 'paused';
  panel('PAUSA');
  paragraph('O espaço pode esperar. Sua equipe também.', 'modal-caption');
  buttons([
    ['RETOMAR MISSÃO', resume],
    ['REINICIAR', () => start(game.fase.index)],
    ['CONFIGURAÇÕES', () => settings(pause)],
    ['SELEÇÃO DE FASES', selection],
    ['MENU INICIAL', () => (location.href = 'av1.html')],
  ]);
}

/**
 * Retoma a simulação com as teclas atualizadas e sem reaproveitar comandos pressionados no painel.
 */
function resume() {
  updateControls();
  game.state = 'playing';
  overlay.hidden = true;
  held.clear();
  pressed.clear();
}

/**
 * Ações dos botões da página: pausa, reinício, seleção e limpeza dos registros.
 */
$('#pause').addEventListener('click', () => (game.state === 'paused' ? resume() : pause()));
$('#restart').addEventListener('click', () => {
  if (game.fase) start(game.fase.index);
});
$('#select').addEventListener('click', selection);
$('#clear-history').addEventListener('click', () => {
  $('#history').replaceChildren();
  $('#empty').hidden = false;
});
$('#clear-events').addEventListener('click', () => {
  $('#events').replaceChildren();
  $('#empty-events').hidden = false;
});

/**
 * ENTRADA DO TECLADO.
 * Atalhos de painel são tratados antes dos comandos dos astronautas.
 * keydown registra o início e a manutenção da tecla; keyup encerra a manutenção.
 */
window.addEventListener('keydown', (e) => {
  if (game.state === 'settings') return;
  if (
    ['INPUT', 'BUTTON'].includes(document.activeElement?.tagName) &&
    e.code !== 'Escape' &&
    game.state !== 'playing'
  )
    return;
  if (e.code === 'Escape') {
    e.preventDefault();
    if (game.state === 'playing') pause();
    else if (game.state === 'paused') resume();
    else if (game.state === 'select' && game.fase) {
      game.state = 'paused';
      pause();
    }
    return;
  }
  if (game.state !== 'playing') return;
  const known = save.settings.keys.some((k) => Object.values(k).includes(e.code));
  if (known || e.code === 'KeyR') e.preventDefault();
  if (e.code === 'KeyR' && !e.repeat) {
    start(game.fase.index);
    return;
  }
  if (!held.has(e.code)) pressed.add(e.code);
  held.add(e.code);
});
window.addEventListener('keyup', (e) => held.delete(e.code));
/**
 * Perder o foco ou ocultar a aba pausa a partida e limpa teclas para evitar movimento preso.
 */
window.addEventListener('blur', () => {
  held.clear();
  pressed.clear();
  if (game.state === 'playing') pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') pause();
});

/**
 * LOOP PRINCIPAL.
 * requestAnimationFrame controla o desenho; o acumulador avança a simulação em 1/60 s.
 * Um quadro lento pode executar vários passos físicos antes de desenhar novamente.
 * O limite de tempo evita acumular uma pausa longa da aba como movimento atrasado.
 */
function frame(now) {
  let elapsed = Math.min((now - last) / 1000, 0.1);
  last = now;
  acc += elapsed;
  while (acc >= 1 / 60) {
    if (game.state === 'failed' && now >= failedUntil) start(game.fase.index);
    const cmds = save.settings.keys.map((k) => ({
      axis: (held.has(k.right) ? 1 : 0) - (held.has(k.left) ? 1 : 0),
      jump: pressed.has(k.jump),
      jumpHeld: held.has(k.jump),
      act: pressed.has(k.act),
    }));
    game.step(cmds, 1 / 60);
    pressed.clear();
    acc -= 1 / 60;
  }
  render(ctx, game, now / 1000, save.settings.reduced);
  scores();
  music(now / 1000);
  requestAnimationFrame(frame);
}

/**
 * Mostra no rodapé as teclas realmente salvas para cada jogador, incluindo as alterações de mapeamento.
 */
function updateControls() {
  save.settings.keys.forEach((keys, i) => {
    const el = $('#keys' + (i + 1));
    el.replaceChildren();
    for (const action of ['jump', 'left', 'right', 'act']) {
      const key = document.createElement('kbd');
      key.textContent = keyLabel(keys[action]);
      key.title = { jump: 'Pular', left: 'Esquerda', right: 'Direita', act: 'Interagir' }[action];
      el.append(key);
    }
  });
}

/**
 * A confirmação de saída pausa a partida antes de oferecer continuar ou voltar ao menu.
 */
$('#exit').addEventListener('click', () => {
  if (game.state === 'settings') return;
  game.state = 'paused';
  panel('SAIR DA MISSÃO?');
  paragraph('O progresso dos setores concluídos está salvo.');
  buttons([
    ['CONTINUAR JOGANDO', resume],
    ['VOLTAR AO MENU', () => (location.href = 'av1.html')],
  ]);
});

/**
 * Mantém a navegação por Tab dentro do pop-up aberto, incluindo o retorno com Shift+Tab.
 */
window.addEventListener(
  'keydown',
  (e) => {
    if (e.code !== 'Tab' || overlay.hidden) return;
    const items = [
      ...modal.querySelectorAll('button:not(:disabled),input,[tabindex=\"0\"]'),
    ].filter((el) => el.getClientRects().length);
    if (!items.length) return;
    if (e.shiftKey && document.activeElement === items[0]) {
      e.preventDefault();
      items.at(-1).focus();
    } else if (!e.shiftKey && document.activeElement === items.at(-1)) {
      e.preventDefault();
      items[0].focus();
    }
  },
  true,
);

/**
 * Inicialização: valida nomes e setor solicitado antes de iniciar o loop da partida.
 */
if (names.every(validName)) {
  names.forEach((n, i) => {
    $('#name' + (i + 1)).textContent = n.trim();
    $('#th' + (i + 1)).textContent = n.trim();
  });
  const initial = Number(params.get('fase'));
  if (
    Number.isInteger(initial) &&
    initial >= 0 &&
    initial < 5 &&
    (initial === 0 || save.done.includes(initial))
  )
    start(initial);
  else selection();
  requestAnimationFrame(frame);
} else {
  panel('NOMES NECESSÁRIOS');
  paragraph('Informe os nomes dos dois jogadores na página inicial.');
  buttons([['PREPARAR MISSÃO', () => (location.href = 'av1.html')]]);
  $('#select').disabled = $('#restart').disabled = $('#pause').disabled = true;
}

/**
 * Desenha as poses de comemoração com a mesma folha de sprites usada durante o jogo.
 */
function victoryArt() {
  const art = document.createElement('canvas');
  art.width = 300;
  art.height = 110;
  art.className = 'victory-art';
  const draw = () => {
    const c = art.getContext('2d');
    c.clearRect(0, 0, 300, 110);
    c.save();
    c.scale(1.5, 1.5);
    for (let i = 0; i < 2; i++)
      monkey(
        c,
        { x: 45 + i * 75, y: 28, w: 30, h: 46, g: 1, id: i, facing: 1, grounded: true },
        true,
        true,
      );
    c.restore();
  };
  draw();
  assetsReady.then(draw);
  modal.append(art);
}

