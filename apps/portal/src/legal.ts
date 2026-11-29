import './style.css';
import { mountLegalNotice, type LegalPage } from '@hp/shared';
import { renderFooter, renderHeader } from './chrome';
import { LEGAL_DOCUMENTS } from './legal-content';

function pageFromDocument(): LegalPage {
  const raw = document.getElementById('app')?.dataset.legalPage;
  if (raw === 'terms' || raw === 'privacy' || raw === 'data') return raw;
  return 'privacy';
}

function renderLegalPage(page: LegalPage): string {
  const doc = LEGAL_DOCUMENTS[page];
  const sections = doc.sections
    .map((section) => {
      const heading = section.heading
        ? `<h2>${section.heading}</h2>`
        : '';
      return `${heading}${section.html}`;
    })
    .join('');

  return `
    <div class="portal-shell legal-shell">
      ${renderHeader({ title: doc.title })}
      <main class="legal-main">
        <article class="legal-prose">
          <p class="legal-updated">Last updated: ${doc.updated}</p>
          ${sections}
        </article>
      </main>
      ${renderFooter()}
    </div>
  `;
}

const page = pageFromDocument();
const doc = LEGAL_DOCUMENTS[page];
const title = document.querySelector('title');
if (title) title.textContent = `${doc.title} · Horse Pocket`;
const description = document.querySelector('meta[name="description"]');
if (description) description.setAttribute('content', doc.description);

const root = document.getElementById('app');
if (root) {
  root.innerHTML = renderLegalPage(page);
  mountLegalNotice({ portalBase: import.meta.env.BASE_URL || '/horse_pocket/' });
}
