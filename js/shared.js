/**
 * COMPONENTES E PREFERÊNCIAS COMPARTILHADOS.
 * Reutilizado pelo menu e pela partida: salvamento local, validação de nomes,
 * legendas de teclas, manual de controles e editor de configurações.
 */

import { levelData } from './engine.js';

/**
 * Valores iniciais: volumes entre 0 e 1, preferência de movimento reduzido e códigos físicos das teclas.
 */
export const defaults = {
  music: 0.7,
  effects: 0.8,
  reduced: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  keys: [
    { left: 'KeyA', right: 'KeyD', jump: 'KeyW', act: 'KeyE' },
    { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', act: 'Enter' },
  ],
};
const actions = ['left', 'right', 'jump', 'act'];

/**
 * Lista de códigos aceitos no remapeamento. R permanece reservado para reiniciar a fase.
 */
const allowed = (k) =>
  /^(Key[A-Z]|Digit[0-9]|ArrowLeft|ArrowRight|ArrowUp|ArrowDown|Enter|ShiftLeft|ShiftRight)$/.test(
    k,
  ) && k !== 'KeyR';

/**
 * Lê o localStorage e reconstrói apenas valores válidos.
 * Confere limites dos volumes, setores 1–5, formato das teclas e ausência de conflitos.
 * Dados ausentes ou inválidos retornam os padrões, sem impedir o início do jogo.
 */
export function readSave() {
  const fallback = { done: [], settings: structuredClone(defaults) };
  try {
    const s = JSON.parse(localStorage.getItem('monkey-gravity-save'));
    if (!s || typeof s !== 'object') return fallback;
    const settings = structuredClone(defaults),
      v = s.settings ?? {};
    for (const k of ['music', 'effects'])
      if (Number.isFinite(v[k])) settings[k] = Math.max(0, Math.min(1, v[k]));
    if (typeof v.reduced === 'boolean') settings.reduced = v.reduced;
    const keys = v.keys;
    if (
      Array.isArray(keys) &&
      keys.length === 2 &&
      keys.every((k) => k && actions.every((a) => typeof k[a] === 'string' && allowed(k[a]))) &&
      new Set(keys.flatMap((k) => actions.map((a) => k[a]))).size === 8
    )
      settings.keys = keys;
    return {
      done: [
        ...new Set(
          (Array.isArray(s.done) ? s.done : []).filter(
            (n) => Number.isInteger(n) && n >= 1 && n <= 5,
          ),
        ),
      ],
      settings,
    };
  } catch {
    return fallback;
  }
}

/**
 * Persiste progresso e preferências; retorna false se o navegador não permitir a gravação.
 */
export function writeSave(s) {
  try {
    localStorage.setItem('monkey-gravity-save', JSON.stringify({ schemaVersion: 1, ...s }));
    return true;
  } catch {
    return false;
  }
}

/**
 * Regra de nomes usada nas duas páginas: 1–20 caracteres após trim e pelo menos uma letra.
 */
export const validName = (s) =>
  typeof s === 'string' && s.trim().length > 0 && s.trim().length <= 20 && /\p{L}/u.test(s);

/**
 * Converte event.code em uma legenda curta e legível para botões e etiquetas.
 */
export const keyLabel = (k) =>
  ({
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Enter: 'ENTER',
    Space: 'ESPAÇO',
    ShiftLeft: 'SHIFT E',
    ShiftRight: 'SHIFT D',
  })[k] ?? k.replace('Key', '').replace('Digit', '');

/**
 * Componente de cartões mantido por compatibilidade com a interface anterior.
 * A seleção em tela completa da versão atual é montada por selectionUI, em selection.js.
 */
export function phaseCards(save, onSelect, selected = -1) {
  const grid = document.createElement('div');
  grid.className = 'phase-grid';
  levelData.forEach((d, i) => {
    const b = document.createElement('button'),
      name = document.createElement('small'),
      art = document.createElement('canvas'),
      n = document.createElement('strong'),
      state = document.createElement('span');
    art.width = 140;
    art.height = 70;
    art.className = 'phase-image';
    const c = art.getContext('2d');
    c.fillStyle = '#020b1e';
    c.fillRect(0, 0, 140, 70);
    c.fillStyle = '#233e59';
    c.fillRect(0, 0, 140, 7);
    c.fillRect(0, 63, 140, 7);
    c.fillStyle = '#819db3';
    for (const [x, y, w] of [
      [0, 45, 30],
      [45, 32, 50],
      [110, 48, 30],
    ]) {
      c.fillRect(x, y, w, 5);
      c.fillStyle = '#819db3';
    }
    c.fillStyle = i % 2 ? '#f64049' : '#00bfff';
    c.fillRect(73, 38, 3, 23);
    if (i > 1) {
      c.fillStyle = '#00cfff';
      c.fillRect(40, 7, 2, 24);
    }
    if (i === 4) {
      c.fillStyle = '#ff394c';
      c.fillRect(65, 14, 12, 17);
    }
    const available = i === 0 || save.done.includes(i),
      done = save.done.includes(i + 1);
    name.textContent = d.name;
    n.textContent = available ? '0' + (i + 1) : '▣';
    state.className = 'phase-state';
    state.textContent = done ? '✓ CONCLUÍDO' : available ? '→ LIBERADO' : '▣ BLOQUEADO';
    b.classList.toggle('completed', done);
    b.classList.toggle('selected', selected === i);
    b.setAttribute('aria-label', d.name + ' — ' + state.textContent);
    b.disabled = !available;
    b.append(name, art, n, state);
    b.onclick = () => onSelect(i);
    grid.append(b);
  });
  return grid;
}

/**
 * Gera o manual com as teclas atuais, evitando instruções desatualizadas após o remapeamento.
 */
export function helpHTML(settings) {
  return (
    '<p class="eyebrow">MANUAL DA TRIPULAÇÃO</p><h1>COMO JOGAR</h1><div class="help-grid">' +
    settings.keys
      .map(
        (k, i) =>
          '<section class="' +
          (i ? 'red' : 'blue') +
          '"><h3>' +
          (i ? '↓ VERMELHO' : '↑ AZUL') +
          ' · JOGADOR ' +
          (i + 1) +
          '</h3><p><kbd>' +
          keyLabel(k.left) +
          '</kbd> <kbd>' +
          keyLabel(k.right) +
          '</kbd> Mover</p><p><kbd>' +
          keyLabel(k.jump) +
          '</kbd> Pular</p><p><kbd>' +
          keyLabel(k.act) +
          '</kbd> Acionar terminal</p></section>',
      )
      .join('') +
    '</div><p>Os dois astronautas precisam chegar juntos às suas saídas.<br>▲ Saída azul · ● Saída vermelha</p><p><b>PLACAS:</b> mantenha a placa pressionada para ajudar o parceiro. Em Sincronia, os dois precisam pisar juntos nas placas.<br><b>TERMINAIS:</b> use a tecla de interação perto de um terminal. Inversores trocam a gravidade da dupla; terminais de circuito precisam ser ativados dos dois lados.<br><b>PERIGO:</b> o contato elétrico reinicia a tentativa.<br><b>NÚCLEO:</b> ativem os dois terminais e ocupem juntos as placas douradas para restaurá-lo.</p><p><kbd>ESC</kbd> Pausar · <kbd>R</kbd> Reiniciar</p>'
  );
}

/**
 * EDITOR DE CONFIGURAÇÕES.
 * Usa um rascunho (draft): mexer nos controles não altera as preferências salvas.
 * Salvar aplica o rascunho; voltar sai do editor; restaurar padrões monta outro rascunho.
 */
export function settingsUI(root, save, onExit, initial = save.settings) {
  const draft = structuredClone(initial);
  root.replaceChildren();
  const title = document.createElement('h1');
  title.textContent = 'CONFIGURAÇÕES';
  root.append(title);

  /**
   * Controles de volume: a interface usa 0–100%, mas o áudio recebe valores entre 0 e 1.
   */
  const form = document.createElement('div');
  form.className = 'settings-form';
  for (const [key, label] of [
    ['music', 'VOLUME DA MÚSICA'],
    ['effects', 'VOLUME DOS EFEITOS'],
  ]) {
    const l = document.createElement('label'),
      v = document.createElement('span'),
      input = document.createElement('input');
    input.type = 'range';
    input.min = 0;
    input.max = 100;
    input.value = Math.round(draft[key] * 100);
    input.oninput = () => {
      draft[key] = +input.value / 100;
      v.textContent = label + ' · ' + input.value + '%';
    };
    input.oninput();
    l.append(v, input);
    form.append(l);
  }

  /**
   * O checkbox controla apenas a preferência de redução de animações.
   */
  const l = document.createElement('label'),
    check = document.createElement('input');
  check.type = 'checkbox';
  check.checked = draft.reduced;
  check.onchange = () => (draft.reduced = check.checked);
  l.append('REDUZIR ANIMAÇÕES', check);
  form.append(l);

  /**
   * Gera os dois grupos de teclas e mantém uma função de limpeza para a captura ativa.
   */
  const grid = document.createElement('div');
  grid.className = 'key-grid';
  const msg = document.createElement('p');
  msg.setAttribute('role', 'status');
  let stopCapture = () => {};
  for (let i = 0; i < 2; i++) {
    const card = document.createElement('section');
    card.className = i ? 'red' : 'blue';
    const h = document.createElement('h3');
    h.textContent = 'JOGADOR ' + (i + 1);
    card.append(h);
    for (const [action, text] of [
      ['left', 'Esquerda'],
      ['right', 'Direita'],
      ['jump', 'Pular'],
      ['act', 'Interagir'],
    ]) {
      const row = document.createElement('label'),
        b = document.createElement('button');
      b.textContent = keyLabel(draft.keys[i][action]);
      b.onclick = () => {
        /**
         * Abre a captura de uma única tecla; encerra qualquer captura anterior antes de iniciar outra.
         */
        stopCapture();
        const capture = document.createElement('section');
        capture.className = 'capture-panel';
        const h = document.createElement('h3'),
          p = document.createElement('p'),
          cancel = document.createElement('button');
        h.textContent = 'PRESSIONE UMA TECLA';
        p.textContent = 'Aguardando tecla… ESC para cancelar.';
        cancel.textContent = 'CANCELAR';
        capture.append(h, p, cancel);
        form.append(capture);
        cancel.focus();

        /**
         * Remove o ouvinte temporário ao concluir ou cancelar, evitando capturas duplicadas.
         */
        const end = () => {
          window.removeEventListener('keydown', listen, true);
          capture.remove();
          b.focus();
          stopCapture = () => {};
        };
        stopCapture = end;
        cancel.onclick = end;

        /**
         * A captura recebe o evento antes da página, aceita Escape para cancelar e recusa códigos em uso ou reservados.
         */
        const listen = (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (e.code === 'Escape') {
            end();
            return;
          }
          if (
            !allowed(e.code) ||
            draft.keys.some((k, j) =>
              actions.some((a) => k[a] === e.code && (j !== i || a !== action)),
            )
          ) {
            capture.classList.add('danger');
            h.textContent = '⚠ TECLA EM USO OU RESERVADA';
            p.textContent = 'Escolha outra tecla. Cada ação precisa de uma tecla exclusiva.';
            return;
          }
          draft.keys[i][action] = e.code;
          b.textContent = keyLabel(e.code);
          msg.textContent = 'Controle alterado. Salve para aplicar.';
          end();
        };
        window.addEventListener('keydown', listen, true);
      };
      row.append(text, b);
      card.append(row);
    }
    grid.append(card);
  }
  form.append(grid, msg);
  root.append(form);
  const row = document.createElement('div');
  row.className = 'row';

  /**
   * Ações do editor. Somente SALVAR grava no localStorage e aplica a preferência ao documento.
   */
  for (const [text, fn] of [
    [
      'VOLTAR',
      () => {
        stopCapture();
        document.documentElement.dataset.reduced = String(save.settings.reduced);
        onExit();
      },
    ],
    [
      'RESTAURAR PADRÕES',
      () => {
        stopCapture();
        settingsUI(root, save, onExit, defaults);
      },
    ],
    [
      'SALVAR',
      () => {
        stopCapture();
        save.settings = structuredClone(draft);
        document.documentElement.dataset.reduced = String(draft.reduced);
        const ok = writeSave(save);
        msg.className = ok ? 'success' : 'danger';
        msg.textContent = ok
          ? '✓ CONFIGURAÇÕES SALVAS COM SUCESSO!'
          : 'Não foi possível salvar neste navegador.';
      },
    ],
  ]) {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = fn;
    row.append(b);
  }
  root.append(row);

  /**
   * Fechar um dialog do menu também remove a captura temporária de teclado.
   */
  const dialog = root.closest('dialog');
  if (dialog) dialog.addEventListener('close', () => stopCapture(), { once: true });
}
