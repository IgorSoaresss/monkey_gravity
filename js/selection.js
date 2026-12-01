/**
 * SELETOR DE FASES REUTILIZÁVEL.
 * O mesmo componente atende menu e partida. Apenas mostra as opções e devolve
 * o índice escolhido aos callbacks; não movimenta jogadores nem muda regras.
 */

import { levelData } from './engine.js';
import { preview, monkey, assetsReady } from './render.js';

/**
 * root recebe o componente; save fornece o progresso; onLaunch e onBack definem as ações da página hospedeira.
 */
export function selectionUI(root, save, onLaunch, onBack, initial = 0) {
  root.replaceChildren();
  const board = document.createElement('section');
  board.className = 'selection-board';
  const logo = document.createElement('img');
  logo.src = 'assets/logo.png';
  logo.alt = 'Monkey Gravity';
  logo.className = 'selection-logo';
  const title = document.createElement('h1');
  title.textContent = 'SELEÇÃO DE FASES';
  const grid = document.createElement('div');
  grid.className = 'sector-grid';
  grid.setAttribute('aria-label', 'Setores da estação');

  /**
   * Valida a seleção inicial. O primeiro setor está livre; os demais dependem da conclusão do anterior.
   */
  let selected =
    initial >= 0 && initial < 5 && (initial === 0 || save.done.includes(initial)) ? initial : 0;
  const cards = [];
  const banner = document.createElement('section');
  banner.className = 'sector-description';
  const label = document.createElement('h2'),
    description = document.createElement('p');
  banner.append(label, description);

  /**
   * Atualiza rótulo, destaque, aria-pressed e descrição quando muda a seleção, sem iniciar a fase.
   */
  function refresh() {
    cards.forEach((b, i) => {
      const chosen = selected === i,
        done = save.done.includes(i + 1);
      b.classList.toggle('selected', chosen);
      b.setAttribute('aria-pressed', String(chosen));
      b.querySelector('.sector-state').textContent = chosen
        ? 'SELECIONADO'
        : done
          ? '✓ CONCLUÍDO'
          : b.disabled
            ? '▣ BLOQUEADO'
            : 'LIBERADO';
    });
    label.textContent = 'SETOR 0' + (selected + 1) + ' — ' + levelData[selected].name;
    description.textContent = levelData[selected].subtitle;
  }

  /**
   * Monta os cinco cartões. i é um índice 0–4; save.done guarda números 1–5.
   * Por isso save.done.includes(i) consulta a conclusão do setor anterior ao cartão i.
   * A miniatura é desenhada a partir do próprio mapa por preview(), com a proporção preservada.
   */
  levelData.forEach((d, i) => {
    const b = document.createElement('button');
    b.className = 'sector-card';
    b.disabled = i > 0 && !save.done.includes(i);
    b.classList.toggle('completed', save.done.includes(i + 1));
    const num = document.createElement('span');
    num.className = 'sector-number';
    num.textContent = '0' + (i + 1);
    const name = document.createElement('h2');
    name.textContent = d.name;
    const picture = document.createElement('div');
    picture.className = 'sector-picture';
    const art = document.createElement('canvas');
    art.width = 240;
    art.height = 212;
    art.setAttribute('aria-hidden', 'true');
    const draw = () => preview(art.getContext('2d'), i);
    draw();
    assetsReady.then(draw);
    picture.append(art);
    if (b.disabled) {
      const lock = document.createElement('span');
      lock.className = 'sector-lock';
      lock.textContent = '▣';
      lock.setAttribute('aria-label', 'Bloqueado');
      picture.append(lock);
    }
    const state = document.createElement('span');
    state.className = 'sector-state';
    b.append(num, name, picture, state);
    b.onclick = () => {
      selected = i;
      refresh();
    };
    b.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.code)) return;
      e.preventDefault();
      const available = cards.map((b, j) => (b.disabled ? -1 : j)).filter((j) => j >= 0);
      const n =
        e.code === 'Home'
          ? available[0]
          : e.code === 'End'
            ? available.at(-1)
            : available[
                (available.indexOf(selected) +
                  (e.code === 'ArrowRight' ? 1 : -1) +
                  available.length) %
                  available.length
              ];
      selected = n;
      refresh();
      cards[n].focus();
    };
    cards.push(b);
    grid.append(b);
  });

  /**
   * A fase só começa na confirmação INICIAR FASE; clicar num cartão apenas o seleciona.
   */
  const actions = document.createElement('div');
  actions.className = 'selection-actions';
  const back = document.createElement('button');
  back.textContent = '← VOLTAR';
  back.onclick = onBack;
  const launch = document.createElement('button');
  launch.className = 'primary';
  launch.textContent = 'INICIAR FASE';
  launch.onclick = () => onLaunch(selected);
  actions.append(back, launch);

  /**
   * Astronautas decorativos reutilizam os mesmos sprites, incluindo a rotação do personagem vermelho.
   */
  for (const id of [0, 1]) {
    const art = document.createElement('canvas');
    art.className = 'selection-crew ' + (id ? 'crew-red' : 'crew-blue');
    art.width = 150;
    art.height = 170;
    const draw = () => {
      const c = art.getContext('2d');
      c.clearRect(0, 0, 150, 170);
      c.save();
      c.scale(2, 2);
      monkey(
        c,
        { x: 25, y: 28, id, g: id ? -1 : 1, facing: 1, w: 30, h: 46, grounded: true },
        true,
      );
      c.restore();
    };
    draw();
    assetsReady.then(draw);
    board.append(art);
  }

  /**
   * Finaliza o componente e dá foco ao cartão selecionado sem deslocar a página.
   */
  board.append(logo, title, grid, banner, actions);
  root.append(board);
  refresh();
  requestAnimationFrame(() => {
    root.scrollTop = 0;
    cards[selected].focus({ preventScroll: true });
  });
}
