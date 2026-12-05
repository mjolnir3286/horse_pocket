/**
 * Temporary notice that Horse Pocket is moving to its own domain (#162). The portal pins an old
 * `@hp/shared`, so this is a small copy of shared's `moveNotice` (same time and wording).
 * Remove it, its import in `main.ts`, and `.move-notice` in `style.css` after the move.
 */
const MOVE_AT = Date.UTC(2026, 11, 5, 2, 0, 0); // 9:00 pm EST on 4 Dec 2026
const NEW_HOST = 'horsepocket.com';
const LINGER_MS = 12 * 60 * 60 * 1000;

export function mountMoveNotice(now: number = Date.now()): void {
  if (window.location.hostname === NEW_HOST || now > MOVE_AT + LINGER_MS) return;
  const when =
    now < MOVE_AT
      ? ` on ${new Date(MOVE_AT).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })}`
      : ' now';
  const el = document.createElement('div');
  el.className = 'move-notice';
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'Moving notice');
  const text = document.createElement('p');
  text.className = 'move-notice-text';
  text.textContent = `Horse Pocket is moving to ${NEW_HOST}${when}. Your saved data will not move with it. Open each app's menu and Download backup, then import it at the new address.`;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'move-notice-btn';
  close.textContent = 'Close';
  close.addEventListener('click', () => el.remove());
  el.append(text, close);
  document.body.append(el);
}
