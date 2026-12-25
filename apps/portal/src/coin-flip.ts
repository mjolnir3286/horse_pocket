const FLIP_MS = 600;
const TAILS_PAUSE_MS = 1700;

/**
 * Home page header coin: one tap flips it to tails, holds briefly, then flips back to heads.
 * Taps while a flip is in progress are ignored, so timers never stack.
 */
export function setupCoinFlip(root: ParentNode): void {
  const button = root.querySelector<HTMLButtonElement>('.portal-mark-flip');
  const coin = button?.querySelector<HTMLElement>('.portal-coin');
  if (!button || !coin) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let busy = false;

  button.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    const flipMs = reduceMotion.matches ? 150 : FLIP_MS;
    coin.classList.add('is-tails');
    window.setTimeout(() => {
      coin.classList.remove('is-tails');
      window.setTimeout(() => {
        busy = false;
      }, flipMs);
    }, flipMs + TAILS_PAUSE_MS);
  });
}
