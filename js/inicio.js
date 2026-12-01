/**
 * CONTROLADOR DO MENU INICIAL.
 * Ponto de entrada de av1.html. Valida os nomes, abre ajuda/configurações/seleção
 * e encaminha os dados da equipe à página jogo.html pela URL.
 */

import { selectionUI } from './selection.js';
import { readSave, writeSave, validName, helpHTML, settingsUI, phaseCards } from './shared.js';
import { monkey, assetsReady } from './render.js';

/**
 * Carrega preferências e referências dos painéis. selected guarda o índice do setor escolhido.
 */
const save = readSave(),
  info = document.querySelector('#info'),
  dialog = document.querySelector('#menu-dialog'),
  form = document.querySelector('#start');
let selected = 0;

/**
 * Os dois astronautas decorativos são desenhados pelo mesmo renderizador da partida.
 */
const crew = document.querySelector('#crew'),
  c = crew.getContext('2d');
c.imageSmoothingEnabled = false;
c.scale(2, 2);
monkey(c, { x: 30, y: 25, id: 0, g: 1, facing: 1, vx: 0, walk: 0 });
monkey(c, { x: 100, y: 0, id: 1, g: -1, facing: -1, vx: 0, walk: 0 });

/**
 * Redesenha quando os arquivos de imagem terminam de carregar, substituindo o desenho de espera.
 */
assetsReady.then(() => {
  c.clearRect(0, 0, 160, 80);
  monkey(c, { x: 30, y: 25, id: 0, g: 1, facing: 1, vx: 0, walk: 0, grounded: true });
  monkey(c, { x: 100, y: 0, id: 1, g: -1, facing: -1, vx: 0, walk: 0, grounded: true });
});

/**
 * O elemento dialog fornece o fundo escurecido e o foco modal dos painéis do menu.
 */
function open() {
  if (!dialog.open) dialog.showModal();
}
/**
 * Remove o modo de seleção em tela completa ao fechar o dialog.
 */
function close() {
  dialog.classList.remove('is-selection');
  dialog.close();
}

/**
 * Também limpa o estilo quando o usuário fecha o dialog com Escape.
 */
document.querySelector('#close-dialog').onclick = close;
dialog.addEventListener('close', () => dialog.classList.remove('is-selection'));

/**
 * Lê o formulário, apresenta a validação e codifica nomes/setor com URLSearchParams antes de navegar.
 */
function launch() {
  const data = new FormData(form),
    a = data.get('jogador1').trim(),
    b = data.get('jogador2').trim();
  if (!validName(a) || !validName(b)) {
    info.replaceChildren();
    const h = document.createElement('h1');
    h.className = 'danger';
    h.textContent = !a || !b ? '⚠ NOME OBRIGATÓRIO' : '⚠ NOME INVÁLIDO';
    const p = document.createElement('p');
    p.textContent =
      !a || !b
        ? 'Digite o nome dos dois jogadores para continuar.'
        : 'Use de 1 a 20 caracteres, incluindo pelo menos uma letra.';
    const btn = document.createElement('button');
    btn.textContent = 'OK';
    btn.onclick = close;
    info.append(h, p, btn);
    open();
    return;
  }
  location.href = 'jogo.html?' + new URLSearchParams({ jogador1: a, jogador2: b, fase: selected });
}

/**
 * Fluxo principal: o botão de iniciar envia o formulário sem recarregamento intermediário.
 */
form.addEventListener('submit', (e) => {
  e.preventDefault();
  launch();
});

/**
 * Abre o seletor compartilhado; a confirmação preserva o setor escolhido para o início da missão.
 */
document.querySelector('#phases').onclick = () => {
  dialog.classList.add('is-selection');
  selectionUI(
    info,
    save,
    (i) => {
      selected = i;
      close();
      launch();
    },
    close,
    selected,
  );
  open();
};

/**
 * Ajuda expansível: exibe os controles atuais e respeita a redução de animações ao rolar até o painel.
 */
document.querySelector('#help').onclick = () => {
  const panel = document.querySelector('#help-panel');
  panel.hidden = !panel.hidden;
  document.querySelector('#help').setAttribute('aria-expanded', !panel.hidden);
  panel.innerHTML = helpHTML(save.settings);
  if (!panel.hidden)
    panel.scrollIntoView({
      behavior: save.settings.reduced ? 'instant' : 'smooth',
      block: 'nearest',
    });
};

/**
 * O editor de configurações é o mesmo usado pela partida.
 */
document.querySelector('#settings').onclick = () => {
  open();
  settingsUI(info, save, close);
};

/**
 * Ao silenciar, guarda os volumes anteriores para restaurá-los na próxima ativação do áudio.
 */
let previous = [save.settings.music, save.settings.effects];
const sound = document.querySelector('#sound');
/**
 * Atualiza símbolo e atributos de acessibilidade do botão de áudio conforme as preferências.
 */
function soundState() {
  const muted = !save.settings.music && !save.settings.effects;
  sound.setAttribute('aria-pressed', String(muted));
  sound.setAttribute('aria-label', muted ? 'Ativar áudio' : 'Silenciar áudio');
  sound.textContent = muted ? '×' : '♪';
}
sound.onclick = () => {
  if (save.settings.music || save.settings.effects) {
    previous = [save.settings.music, save.settings.effects];
    save.settings.music = save.settings.effects = 0;
  } else {
    [save.settings.music, save.settings.effects] = previous.some(Boolean) ? previous : [0.7, 0.8];
  }
  writeSave(save);
  soundState();
};
soundState();

