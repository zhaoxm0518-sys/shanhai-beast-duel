// input.js — mouse + keyboard wiring. Actions are delegated to main.js
// through a handler table, so this file knows nothing about game rules.
import { initAudio } from './audio.js';

export function bindInput(root, handlers) {
  root.addEventListener('pointerdown', () => initAudio(), { once: false });

  root.addEventListener('click', (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (actionEl) {
      const action = actionEl.dataset.action;
      if (handlers[action]) { handlers[action](actionEl.dataset, event); return; }
    }
    const handCard = event.target.closest('[data-hand]');
    if (handCard) { handlers.handCard?.(Number(handCard.dataset.hand), handCard.dataset.owner); return; }
    const beastEl = event.target.closest('[data-beast]');
    if (beastEl) { handlers.beast?.(Number(beastEl.dataset.beast), beastEl.dataset.owner); return; }
    const heroEl = event.target.closest('[data-hero]');
    if (heroEl) { handlers.hero?.(heroEl.dataset.hero); return; }
    handlers.background?.();
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key >= '1' && key <= '7') handlers.selectHand?.(Number(key) - 1);
    else if (key === 'Enter') handlers.playSelected?.();
    else if (key === ' ') { event.preventDefault(); handlers['end-turn']?.({}); }
    else if (key === 'h' || key === 'H') handlers.help?.({});
    else if (key === 'r' || key === 'R') handlers.restart?.({});
    else if (key === 'Escape') handlers.cancel?.();
  });
}
