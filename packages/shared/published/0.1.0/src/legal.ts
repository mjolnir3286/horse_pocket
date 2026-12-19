/**
 * Shared legal page URLs and the first-visit terms notice.
 *
 * The acknowledgment key is Horse Pocket-wide (`hp_`), not an app prefix, so
 * one OK on the portal or any app counts everywhere on the live origin.
 * App Reset plans must not clear it.
 */
export const LEGAL_ACK_KEY = 'hp_legal_ack_v1';

export const LEGAL_PAGES = ['terms', 'privacy', 'data'] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];

export const LEGAL_PAGE_LABELS: Record<LegalPage, string> = {
  terms: 'Terms of Use',
  privacy: 'Privacy Policy',
  data: 'Data Collection',
};

const LEGAL_PAGE_SEGMENTS: Record<LegalPage, string> = {
  terms: 'terms/',
  privacy: 'privacy/',
  data: 'data/',
};

const DEFAULT_PORTAL_BASE = '/horse_pocket/';

export function legalPageUrl(page: LegalPage, portalBase = DEFAULT_PORTAL_BASE): string {
  const base = portalBase.endsWith('/') ? portalBase : `${portalBase}/`;
  return `${base}${LEGAL_PAGE_SEGMENTS[page]}`;
}

function readAck(): string | null {
  try {
    return window.localStorage.getItem(LEGAL_ACK_KEY);
  } catch {
    return null;
  }
}

export function hasAcknowledgedLegalNotice(): boolean {
  return Boolean(readAck());
}

export function acknowledgeLegalNotice(): void {
  try {
    window.localStorage.setItem(LEGAL_ACK_KEY, new Date().toISOString());
  } catch {
    // Private mode or blocked storage: do not retry on every load.
  }
}

export interface MountLegalNoticeOptions {
  /** Portal root, such as `/horse_pocket/` or `../`. */
  portalBase?: string;
}

/**
 * Show a light first-visit dialog with links to the Terms and Privacy Policy.
 * Safe to call more than once; it is a no-op after the user has acknowledged
 * it, or if `document.body` is missing.
 */
export function mountLegalNotice(options: MountLegalNoticeOptions = {}): void {
  if (typeof document === 'undefined' || !document.body) return;
  if (hasAcknowledgedLegalNotice()) return;
  if (document.getElementById('hp-legal-notice-host')) return;

  const portalBase = options.portalBase ?? DEFAULT_PORTAL_BASE;
  const termsUrl = legalPageUrl('terms', portalBase);
  const privacyUrl = legalPageUrl('privacy', portalBase);

  const host = document.createElement('div');
  host.id = 'hp-legal-notice-host';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 10000;
      display: grid;
      place-items: end center;
      padding: 16px;
      padding-bottom: max(16px, env(safe-area-inset-bottom));
      background: rgba(11, 14, 20, 0.48);
      font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif;
    }
    @media (min-width: 768px) {
      .backdrop { place-items: center; }
    }
    @media (prefers-reduced-motion: reduce) {
      .sheet { transition: none; }
    }
    .sheet {
      width: min(100%, 28rem);
      margin: 0;
      padding: 20px 20px 16px;
      border: 1px solid rgba(148, 163, 184, 0.28);
      border-radius: 16px;
      background: #f4f4f5;
      color: #18181b;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.28);
      color-scheme: light;
    }
    @media (prefers-color-scheme: dark) {
      .sheet {
        background: #121722;
        color: #f8fafc;
        border-color: rgba(148, 163, 184, 0.22);
        color-scheme: dark;
      }
    }
    h2 {
      margin: 0 0 10px;
      font-size: 1.05rem;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    p {
      margin: 0 0 16px;
      font-size: 0.92rem;
      line-height: 1.5;
      color: inherit;
    }
    a {
      color: #4f46e5;
      text-underline-offset: 2px;
    }
    @media (prefers-color-scheme: dark) {
      a { color: #818cf8; }
    }
    a:focus-visible, button:focus-visible {
      outline: 2px solid #6366f1;
      outline-offset: 2px;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
    }
    button {
      appearance: none;
      border: 0;
      border-radius: 10px;
      padding: 8px 16px;
      font: inherit;
      font-size: 0.92rem;
      font-weight: 600;
      background: #4f46e5;
      color: #ffffff;
      cursor: pointer;
    }
    @media (prefers-color-scheme: dark) {
      button { background: #6366f1; }
    }
    button:hover { filter: brightness(1.05); }
  `;

  const backdrop = document.createElement('div');
  backdrop.className = 'backdrop';

  const dialog = document.createElement('div');
  dialog.className = 'sheet';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'hp-legal-notice-title');
  dialog.tabIndex = -1;

  const title = document.createElement('h2');
  title.id = 'hp-legal-notice-title';
  title.textContent = 'Welcome to Horse Pocket';

  const body = document.createElement('p');
  body.append('Horse Pocket is in active development. By using Horse Pocket, you agree to the Horse Pocket ');
  const terms = document.createElement('a');
  terms.href = termsUrl;
  terms.textContent = 'Terms of Use';
  const mid = document.createTextNode(' and ');
  const privacy = document.createElement('a');
  privacy.href = privacyUrl;
  privacy.textContent = 'Privacy Policy';
  body.append(terms, mid, privacy, document.createTextNode('.'));

  const actions = document.createElement('div');
  actions.className = 'actions';
  const ok = document.createElement('button');
  ok.type = 'button';
  ok.textContent = 'OK';

  const dismiss = (): void => {
    acknowledgeLegalNotice();
    document.removeEventListener('keydown', onKeyDown, true);
    host.remove();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [terms, privacy, ok];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = shadow.activeElement;
    if (event.shiftKey && (active === first || !dialog.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  };

  ok.addEventListener('click', dismiss);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) dismiss();
  });
  document.addEventListener('keydown', onKeyDown, true);

  actions.append(ok);
  dialog.append(title, body, actions);
  backdrop.append(dialog);
  shadow.append(style, backdrop);
  document.body.append(host);
  window.requestAnimationFrame(() => ok.focus());
}
