import './style.css';
import { mountLegalNotice } from '@hp/shared';
import { PORTAL_APPS, PORTAL_META, type PortalApp } from './apps';
import { appUrl, renderFooter, renderHeader } from './chrome';

const shedIconSvg = `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <polygon fill="var(--shed-outline)" points="4,12 12,4 52,4 60,12 60,52 52,60 12,60 4,52"/>
  <path fill="var(--shed-fill)" d="M8 12 L12 8 L52 8 L56 12 L56 52 L52 56 L12 56 L8 52 Z"/>
  <rect fill="var(--shed-outline)" x="10" y="19" width="44" height="6"/>
  <rect fill="var(--shed-outline)" x="10" y="32" width="44" height="6"/>
  <rect fill="var(--shed-outline)" x="10" y="41" width="44" height="2"/>
  <rect fill="var(--shed-outline)" x="10" y="46" width="44" height="2"/>
  <rect fill="var(--shed-outline)" x="10" y="50" width="44" height="2"/>
</svg>`;

const turnIconSvg = `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <polygon fill="var(--turn-outline)" points="4,12 12,4 52,4 60,12 60,52 52,60 12,60 4,52"/>
  <path fill="var(--turn-fill)" d="M8 12 L12 8 L52 8 L56 12 L56 52 L52 56 L12 56 L8 52 Z"/>
  <g transform="rotate(-14 32 32)">
    <rect fill="var(--turn-outline)" x="15" y="15" width="34" height="34" rx="7"/>
    <circle fill="var(--turn-fill)" cx="24" cy="24" r="3.6"/>
    <circle fill="var(--turn-fill)" cx="32" cy="32" r="3.6"/>
    <circle fill="var(--turn-fill)" cx="40" cy="40" r="3.6"/>
  </g>
</svg>`;

function renderTileIcon(kind: PortalApp['icon']): string {
  if (kind === 'couch') {
    return `<img class="app-tile-img" src="${appUrl('couch-icon.png')}" alt="" width="68" height="68" />`;
  }
  if (kind === 'shed') return shedIconSvg;
  if (kind === 'turn') return turnIconSvg;
  if (kind === 'loft') {
    return `<img class="app-tile-img" src="${appUrl('loft-icon.png')}" alt="" width="68" height="68" />`;
  }
  return `<img class="app-tile-img" src="${appUrl('wad-icon.png')}" alt="" width="68" height="68" />`;
}

const root = document.getElementById('app');
if (root) {
  const tilesHtml = PORTAL_APPS.map(
    (app) => `
      <a class="app-tile" href="${appUrl(app.path)}" title="${app.name} — ${app.blurb}">
        <span class="app-tile-icon">${renderTileIcon(app.icon)}</span>
        <span class="app-tile-name">${app.name}</span>
        <span class="app-tile-blurb">${app.blurb}</span>
      </a>
    `
  ).join('');

  root.innerHTML = `
    <div class="portal-shell">
      ${renderHeader({ isHome: true })}

      <main class="portal-main">
        <p class="portal-intro">${PORTAL_META.intro}</p>
        <nav class="launcher-grid" aria-label="Apps">
          ${tilesHtml}
        </nav>
      </main>

      ${renderFooter()}
    </div>
  `;
  mountLegalNotice({ portalBase: import.meta.env.BASE_URL || '/' });
}
