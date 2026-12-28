import { PORTAL_META } from './apps';
import { LEGAL_PAGE_LABELS, legalPageUrl } from '@hp/shared';
import { PORTAL_LEGAL_PAGES } from './legal-content';

const BASE_URL = import.meta.env.BASE_URL || '/';

export function appUrl(path: string): string {
  if (path.startsWith('https://')) return path;
  return `${BASE_URL}${path.replace(/^\//, '')}`;
}

const mark = `<div class="portal-mark"><img class="portal-mark-img" src="${appUrl('favicon.svg')}" alt="" width="40" height="40" /></div>`;

export function renderHeader(options: { title?: string; isHome?: boolean } = {}): string {
  const homeUrl = appUrl('');
  const heads = `<img class="portal-mark-img" src="${appUrl('favicon.svg')}" alt="" width="40" height="40" />`;
  // Home page only: the coin is a button that flips to the tails side (see coin-flip.ts).
  const flipMark = `<button type="button" class="portal-mark portal-mark-flip" aria-label="Flip coin">
            <span class="portal-coin">
              <span class="portal-coin-face portal-coin-heads">${heads}</span>
              <span class="portal-coin-face portal-coin-tails"><img class="portal-mark-img" src="${appUrl('coin-tails.svg')}" alt="" width="40" height="40" /></span>
            </span>
          </button>`;
  if (options.isHome) {
    return `
      <header class="portal-header">
        <div class="portal-brand">
          ${flipMark}
          <div>
            <h1 class="portal-title">${PORTAL_META.title}</h1>
          </div>
        </div>
      </header>
    `;
  }
  const pageTitle = options.title ?? PORTAL_META.title;
  return `
    <header class="portal-header">
      <div class="portal-brand">
        <a class="portal-brand-link" href="${homeUrl}">
          ${mark}
          <div>
            <p class="portal-kicker">Horse Pocket</p>
            <h1 class="portal-title">${pageTitle}</h1>
          </div>
        </a>
      </div>
    </header>
  `;
}

export function renderLegalNav(): string {
  const links = PORTAL_LEGAL_PAGES.map((page) => {
    const href = legalPageUrl(page, BASE_URL);
    return `<a href="${href}">${LEGAL_PAGE_LABELS[page]}</a>`;
  }).join('<span aria-hidden="true">·</span>');
  // The FAQ is a portal-only page, so it isn't in shared's legal page list (#172).
  const faq = `<a href="${appUrl('faq/')}">FAQ</a>`;
  return `<nav class="portal-footer-legal" aria-label="Help and legal">${links}<span aria-hidden="true">·</span>${faq}</nav>`;
}

export function renderFooter(): string {
  return `
    <footer class="portal-footer">
      <div class="portal-footer-credits">
        <span><a href="${PORTAL_META.makerUrl}" target="_blank" rel="noopener noreferrer">Open source on GitHub</a></span>
        <span aria-hidden="true">·</span>
        <span>${PORTAL_META.builtWith}</span>
      </div>
      ${renderLegalNav()}
      <div class="portal-footer-note">
        <p>${PORTAL_META.devNotice}</p>
        <p>
          <a href="${PORTAL_META.reportIssueUrl}" target="_blank" rel="noopener noreferrer">${PORTAL_META.reportIssueLabel}</a>.
          ${PORTAL_META.reportIssueNote}
        </p>
      </div>
    </footer>
  `;
}
