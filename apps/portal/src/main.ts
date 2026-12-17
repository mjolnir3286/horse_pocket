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
  <polygon fill="var(--turn-fill)" stroke="var(--turn-outline)" points="32.00,8.50 53.00,20.50 53.00,43.50 32.00,55.50 11.00,43.50 11.00,20.50" stroke-width="3.2" stroke-linejoin="round"/>
  <path stroke="var(--turn-outline)" fill="none" d="M32.00 18.00 L44.00 39.00 L20.00 39.00 Z M32.00 18.00 L11.00 20.50 M32.00 18.00 L53.00 20.50 M44.00 39.00 L53.00 43.50 M44.00 39.00 L32.00 55.50 M20.00 39.00 L11.00 43.50 M20.00 39.00 L32.00 55.50" stroke-width="2.40" stroke-linejoin="round"/>
  <path fill="var(--turn-outline)" d="M543.2 0.0H35.4V115.2L212.1 293.8Q266.1 350.3 297.9 386.2Q329.8 422.1 343.4 449.6Q357.0 477.1 357.0 507.9Q357.0 545.8 334.9 563.6Q312.8 581.4 278.3 581.4Q240.5 581.4 203.8 562.4Q167.2 543.4 123.7 507.0L30.6 616.5Q62.1 644.4 97.5 668.8Q132.9 693.2 180.0 708.6Q227.2 724.0 294.4 724.0Q365.8 724.0 417.4 698.5Q469.1 673.0 497.5 629.3Q525.9 585.5 525.9 530.1Q525.9 469.7 502.9 420.9Q479.8 372.2 434.9 323.9Q389.9 275.7 324.6 215.8L251.1 147.8V141.8H543.2Z" transform="translate(32 32) scale(0.02348 -0.02348) translate(-286.9 -362.0)"/>
</svg>`;

const stallIconSvg = `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <style>
    svg {
      --outline: #3f6b4a;
      --fill: #e3efe4;
    }
    @media (prefers-color-scheme: dark) {
      svg {
        --outline: #9cbfa4;
        --fill: #1b2a20;
      }
    }
    .outline { fill: var(--stall-outline); }
    .fill { fill: var(--fill); }
    .stall { fill: var(--fill); stroke: var(--stall-outline); }
  </style>
  <polygon fill="var(--stall-outline)" points="4,12 12,4 52,4 60,12 60,52 52,60 12,60 4,52"/>
  <path fill="var(--stall-fill)" d="M8 12 L12 8 L52 8 L56 12 L56 52 L52 56 L12 56 L8 52 Z"/>
  <path fill="var(--stall-fill)" stroke="var(--stall-outline)" d="M15 28 L32 15 L49 28 Z" stroke-width="3" stroke-linejoin="round"/>
  <path fill="var(--stall-fill)" stroke="var(--stall-outline)" d="M19 28 V49 H45 V28" stroke-width="3" stroke-linejoin="round"/>
  <path d="M27 49 V38 A5 5 0 0 1 37 38 V49 Z" fill="var(--stall-outline)"/>
  <circle cx="32" cy="24" r="2.4" fill="var(--stall-outline)"/>
</svg>`;

// Bleat's icon: a speech bubble with a sound wave, in the clipped-corner frame (apps/bleat/public/favicon.svg).
const bleatIconSvg = `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <polygon fill="var(--bleat-outline)" points="4,12 12,4 52,4 60,12 60,52 52,60 12,60 4,52"/>
  <path fill="var(--bleat-fill)" d="M8 12 L12 8 L52 8 L56 12 L56 52 L52 56 L12 56 L8 52 Z"/>
  <path fill="var(--bleat-fill)" stroke="var(--bleat-outline)" d="M16 16 H48 Q52 16 52 20 V38 Q52 42 48 42 H30 L21 50 V42 H16 Q12 42 12 38 V20 Q12 16 16 16 Z" stroke-width="3.2" stroke-linejoin="round"/>
  <path stroke="var(--bleat-outline)" d="M22 29 V29.01 M27 24 V34 M32 21 V37 M37 25 V33 M42 29 V29.01" stroke-width="3.4" stroke-linecap="round"/>
</svg>`;

function renderTileIcon(kind: PortalApp['icon']): string {
  if (kind === 'couch') {
    return `<img class="app-tile-img" src="${appUrl('couch-icon.png')}" alt="" width="68" height="68" />`;
  }
  if (kind === 'shed') return shedIconSvg;
  if (kind === 'turn') return turnIconSvg;
  if (kind === 'stall') return stallIconSvg;
  if (kind === 'bleat') return bleatIconSvg;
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
