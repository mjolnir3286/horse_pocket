import './style.css';
import { mountLegalNotice } from '@hp/shared';
import { PORTAL_APPS, PORTAL_META } from './apps';
import { appUrl, renderFooter, renderHeader } from './chrome';

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const root = document.getElementById('app');
if (root) {
  const tilesHtml = PORTAL_APPS.map(
    (app) => `
      <a class="app-tile" href="${escapeHtml(appUrl(app.path))}" title="${escapeHtml(`${app.name} — ${app.blurb}`)}">
        <span class="app-tile-icon"><img class="app-tile-img" src="${escapeHtml(app.iconUrl)}" alt="" width="68" height="68" /></span>
        <span class="app-tile-name">${escapeHtml(app.name)}</span>
        <span class="app-tile-blurb">${escapeHtml(app.blurb)}</span>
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
