import './style.css';
import { mountLegalNotice } from '@hp/shared';
import { appUrl, renderFooter, renderHeader } from './chrome';
import { FAQ_PAGE } from './faq-content';

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const items = FAQ_PAGE.items
  .map(
    (item) => `
          <section class="faq-item" id="${item.id}">
            <h2>${escapeHtml(item.question)}</h2>
            ${item.html}
          </section>`
  )
  .join('');

const toc = FAQ_PAGE.items
  .map((item) => `<li><a href="#${item.id}">${escapeHtml(item.question)}</a></li>`)
  .join('');

const root = document.getElementById('app');
if (root) {
  root.innerHTML = `
    <div class="portal-shell legal-shell">
      ${renderHeader({ title: FAQ_PAGE.title })}
      <main class="legal-main">
        <article class="legal-prose">
          <p>Short answers to common questions. <a href="${appUrl('')}">Back to all apps</a>.</p>
          <nav class="faq-toc" aria-label="Questions">
            <ul>${toc}</ul>
          </nav>
          ${items}
        </article>
      </main>
      ${renderFooter()}
    </div>
  `;
  mountLegalNotice({ portalBase: import.meta.env.BASE_URL || '/' });
}
