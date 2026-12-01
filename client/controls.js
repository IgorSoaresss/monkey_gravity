import { useEffect } from 'react';

const controls = [
  { KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyE: 'act' },
  { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', Enter: 'act', NumpadEnter: 'act' },
];

export const controlLabels = ['A / D · W · E', '← / → · ↑ · Enter'];

export function useControls(id, revision, playing, available, command) {
  useEffect(() => {
    if (!available) return;
    const bindings = controls[id];
    const held = new Set();
    const send = (jump = false, act = false, clear = false) =>
      command('input', {
        axis: Number(held.has('right')) - Number(held.has('left')),
        jumpHeld: held.has('jump'),
        jump,
        act,
        clear,
      });

    function keydown(event) {
      if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest('input, select, textarea') ||
          (event.key === 'Enter' && event.target.closest('button, a, summary')))) return;
      if (event.code === 'Escape' || event.code === 'KeyR') {
        if (!event.repeat) command(event.code === 'Escape' ? 'pause' : 'restart');
        return;
      }
      const key = bindings[event.code];
      if (!playing || !key) return;
      event.preventDefault();
      if (event.repeat || held.has(key)) return;
      held.add(key);
      send(key === 'jump', key === 'act');
    }

    function keyup(event) {
      if (playing && held.delete(bindings[event.code])) send();
    }

    function clear() {
      held.clear();
      if (playing) send(false, false, true);
    }

    function visibility() {
      if (document.hidden) clear();
    }

    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [id, revision, playing, available, command]);
}


