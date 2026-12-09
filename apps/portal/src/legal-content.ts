import type { LegalPage } from '@hp/shared';
import { legalPageUrl } from '@hp/shared';

const UPDATED = '9 December 2026';

export interface LegalDocument {
  id: LegalPage;
  title: string;
  description: string;
  updated: string;
  sections: { heading?: string; html: string }[];
}

const privacy = legalPageUrl('privacy', import.meta.env.BASE_URL);
const data = legalPageUrl('data', import.meta.env.BASE_URL);
const repo = 'https://github.com/mjolnir3286/horse_pocket';
const security = 'https://github.com/mjolnir3286/horse_pocket/security/advisories/new';
const tmdb = 'https://www.themoviedb.org';
const tvmaze = 'https://www.tvmaze.com';
const justwatch = 'https://www.justwatch.com';
const openlibrary = 'https://openlibrary.org';
const archive = 'https://archive.org';
const fdc = 'https://fdc.nal.usda.gov/';
const notice = `${repo}/blob/main/NOTICE`;

export const LEGAL_DOCUMENTS: Record<LegalPage, LegalDocument> = {
  privacy: {
    id: 'privacy',
    title: 'Privacy Policy',
    description: 'How Horse Pocket handles data: it stays on your device unless a feature needs public reference data.',
    updated: UPDATED,
    sections: [
      {
        html: `<p>Horse Pocket is a set of free web apps. There are no accounts. We do not want your personal information, and the apps are built so your saved data stays on your device.</p>
<p>This policy describes what stays on your device, what leaves it, and what we do not collect. It covers how the apps work today. A companion <a href="${data}">Data Collection</a> page lists each app in more detail.</p>`,
      },
      {
        heading: 'Who we are',
        html: `<p>Horse Pocket is published as open source at <a href="${repo}">${repo}</a> and hosted at <a href="https://horsepocket.com/">https://horsepocket.com/</a>. Contact is through GitHub issues, or private vulnerability reports on the repository <a href="${security}">Security tab</a>. We do not publish a contact email.</p>`,
      },
      {
        heading: 'Data stored on your device',
        html: `<p>Each app saves its data in your browser (for example, localStorage or IndexedDB). That data never goes through an account we operate, because there isn't one.</p>
<ul>
  <li><strong>Couch</strong> may save your watchlist, follows, watched titles, service choices, and similar preferences.</li>
  <li><strong>Shed</strong> may save your calorie profile, foods, meal plan, daily log, and any journal notes you type, including medication notes.</li>
  <li><strong>Wad</strong> may save your budget, income, expenses, taxes, and plan figures.</li>
  <li><strong>Loft</strong> may save your Readlist (with Finished marks, ratings, and notes), followed authors, and view settings, plus a short-lived cache of Open Library catalog data. All of it stays on your device.</li>
  <li>The <strong>portal</strong> may save that you have seen the first-visit terms notice.</li>
</ul>
<p>You can export, import, or reset an app's data from its menu. Clearing your browser data, or using a different browser or device, also removes it. If you export a backup file, you are responsible for storing it somewhere private. A backup can include health notes and financial figures.</p>`,
      },
      {
        heading: 'Health notes in Shed',
        html: `<p>Shed is a personal logging tool. It is not a medical device and it does not give medical or nutrition advice. If you write health-related notes, including medications, those notes are stored only on your device. We do not receive them. Talk to a doctor or registered dietitian before making health changes.</p>`,
      },
      {
        heading: 'Finance data in Wad',
        html: `<p>Wad is a personal budgeting tool. It is not tax, investment, or financial advice. Figures you enter or import from a file stay on your device. We do not receive them.</p>`,
      },
      {
        heading: 'What leaves your device',
        html: `<p>Some features request public information over the network:</p>
<ul>
  <li><strong>Couch</strong> asks <a href="${tmdb}">The Movie Database (TMDB)</a> for title, image, and where-to-watch data through our small couch-relay Worker. It also asks <a href="${tvmaze}">TVmaze</a> for episode and schedule data. Those requests can include search terms and title identifiers. Your watchlist and notes are not uploaded.</li>
  <li><strong>Couch's Upcoming list</strong> is built by a scheduled job we run and then published with the site as a public data file. Your browser only downloads that file. The job reads public TVmaze data; it does not use your device data.</li>
  <li><strong>Shed</strong> reads nutrition labels and camera frames on your device and does not upload photos. Food search and barcode lookup send only the words you type or the barcode number, through Horse Pocket’s relay, to <a href="${fdc}">USDA FoodData Central</a>. Your food log, profile, and journal notes are not sent.</li>
  <li><strong>Wad</strong> does not call an external data API. File imports are read on your device.</li>
  <li><strong>Loft</strong> asks <a href="${openlibrary}">Open Library</a> (<code>openlibrary.org</code>) for search, ISBN lookups, author pages, followed-author works, and book details. Those requests can include search terms, an ISBN you type when adding a book, and book or author identifiers. The shared Upcoming list and the weekly Popular list are built once a day and published with the site; your browser downloads that file, and asks Open Library only if it is missing or out of date. Your Readlist, notes, and follows are not uploaded. Cover images load from <code>covers.openlibrary.org</code> and may be served from <code>archive.org</code> and <code>*.us.archive.org</code> after a redirect. Loft has no accounts and does not use tracking scripts.</li>
</ul>
<p>The apps are hosted on GitHub Pages. The couch-relay Worker runs on Cloudflare. Those providers may process technical request data, such as IP address and browser type, under their own policies. We do not add tracking cookies, advertising, or an analytics script to the apps.</p>
<p>The relay sees the request path and query (for example, a search term or barcode number) and the site origin. It serves Couch’s lookups to TMDB and Shed’s food search and barcode lookups to USDA FoodData Central. It adds our TMDB token or USDA key, returns the public data, and may cache those public responses for a short time. It does not store your lists, notes, or an account profile, and we do not use it to identify you.</p>`,
      },
      {
        heading: 'Third-party services',
        html: `<p>TMDB, <a href="${justwatch}">JustWatch</a> (via TMDB), TVmaze, <a href="${openlibrary}">Open Library</a>, the <a href="${archive}">Internet Archive</a>, GitHub, Cloudflare, and <a href="${fdc}">USDA FoodData Central</a> are independent services with their own terms and privacy policies. We are not responsible for their practices. Required credits appear in About and in the <a href="${notice}">NOTICE</a> file in the repository.</p>`,
      },
      {
        heading: 'Children',
        html: `<p>Horse Pocket is a general-purpose personal toolkit and is not directed at children.</p>`,
      },
      {
        heading: 'Changes',
        html: `<p>If this policy changes, we will update this page and the date above. The current text applies when it is published on the live site.</p>`,
      },
      {
        heading: 'Contact',
        html: `<p>Use GitHub issues for questions about this policy. Do not include personal data in a public issue. Security issues should be reported privately through the repository <a href="${security}">Security tab</a>.</p>`,
      },
    ],
  },
  terms: {
    id: 'terms',
    title: 'Terms of Use',
    description: 'Terms for using Horse Pocket, a free local-only set of web apps provided as-is.',
    updated: UPDATED,
    sections: [
      {
        html: `<p>These terms cover your use of Horse Pocket and its apps, including the portal, Couch, Shed, Wad, Loft, and any related services we publish, such as the couch-relay Worker.</p>
<p>By using Horse Pocket, you agree to these terms and to the <a href="${privacy}">Privacy Policy</a>.</p>`,
      },
      {
        heading: 'The service',
        html: `<p>Horse Pocket is free. There are no accounts, ads, or paid upgrades. Apps run in your browser. Saved data stays on your device unless you choose to export it or a feature needs public data from a third party, as described in the <a href="${privacy}">Privacy Policy</a> and the <a href="${data}">Data Collection</a> page.</p>
<p>The source code is offered under the MIT License. Your data remains yours. We do not receive your saved app data, so you are not licensing that data to us.</p>`,
      },
      {
        heading: 'Acceptable use',
        html: `<p>You may use the apps for your own personal purposes. You may not:</p>
<ul>
  <li>Try to break, overload, or misuse the apps, the couch-relay Worker, or the third-party APIs they call</li>
  <li>Use the apps to violate the law or another person's rights</li>
  <li>Redistribute third-party data from TMDB, TVmaze, Open Library, or other sources in a way that breaks their terms</li>
</ul>
<p>We may block or limit access if needed to protect the apps or stay within free-plan limits.</p>`,
      },
      {
        heading: 'No professional advice',
        html: `<p>Shed's estimates and any health or medication notes you keep are for general personal use, not medical or nutrition advice. Wad's figures are for general personal budgeting, not tax, investment, or financial advice. You are responsible for how you use the information.</p>`,
      },
      {
        heading: 'Third-party content',
        html: `<p>Titles, images, schedules, and similar information come from third parties and belong to them. Those sources are not affiliated with Horse Pocket, and their terms apply to their data. Credits are listed in each app's About page and in <a href="${notice}">NOTICE</a>.</p>`,
      },
      {
        heading: 'Your backups',
        html: `<p>If you export a backup, you are responsible for keeping that file safe. It may contain personal data, including health notes and financial figures.</p>`,
      },
      {
        heading: 'No warranty',
        html: `<p>Horse Pocket is provided "as is" and "as available," without any warranty of any kind, express or implied, including merchantability, fitness for a particular purpose, and non-infringement. The apps are in active development and may contain bugs or change. We do not warrant that the apps will be uninterrupted, accurate, or error-free.</p>`,
      },
      {
        heading: 'Limitation of liability',
        html: `<p>To the fullest extent permitted by law, the people who publish Horse Pocket are not liable for any indirect, incidental, special, consequential, or punitive damages, or for any loss of data, profits, or opportunities, arising from your use of the apps or your inability to use them. This includes losses related to health or financial decisions you make. Our total liability for any claim is limited to zero dollars, because the apps are free.</p>
<p>Some places do not allow certain limitations, so some of the above may not apply to you.</p>`,
      },
      {
        heading: 'Changes and availability',
        html: `<p>We may change, pause, or stop any part of Horse Pocket at any time. If these terms change, we will update this page and the date above. Continued use after a change means you accept the new terms.</p>`,
      },
      {
        heading: 'Contact',
        html: `<p>Questions about these terms can be opened as a GitHub issue in the <a href="${repo}">Horse Pocket repository</a>. Do not include personal data in a public issue.</p>`,
      },
    ],
  },
  data: {
    id: 'data',
    title: 'Data Collection',
    description: 'A plain-language list of what each Horse Pocket app stores locally and what it sends.',
    updated: UPDATED,
    sections: [
      {
        html: `<p>This page lists, in plain language, what each Horse Pocket app stores on your device and what, if anything, it sends over the network. It accompanies the <a href="${privacy}">Privacy Policy</a>.</p>`,
      },
      {
        heading: 'Shared practices',
        html: `<ul>
  <li>No accounts, no advertising, and no tracking scripts.</li>
  <li>Saved app data stays in your browser unless you export a file.</li>
  <li>Hosting and the couch-relay Worker may involve standard technical request data processed by GitHub and Cloudflare.</li>
  <li>A first-visit notice acknowledgment may be stored in your browser under the key <code>hp_legal_ack_v1</code>. Clearing it only forgets that you saw the notice.</li>
</ul>`,
      },
      {
        heading: 'Portal',
        html: `<p><strong>Stores on your device:</strong> the legal-notice acknowledgment described above.</p>
<p><strong>Sends:</strong> page requests to GitHub Pages to load the site. Nothing else.</p>`,
      },
      {
        heading: 'Couch',
        html: `<p><strong>Stores on your device:</strong> watchlist, followed titles, watched titles and episodes, platform choices, and related preferences, plus any backup you import.</p>
<p><strong>Sends:</strong></p>
<ul>
  <li>Search and title lookups to the couch-relay Worker, which forwards an allowlisted request to TMDB. The request may include search text and title IDs. Images may be loaded from TMDB's image host.</li>
  <li>Episode and show lookups to TVmaze.</li>
  <li>A download of the public Upcoming data file from this site.</li>
</ul>
<p><strong>Does not send:</strong> your lists, notes, or backup files.</p>`,
      },
      {
        heading: 'Shed',
        html: `<p><strong>Stores on your device:</strong> calorie profile, saved foods, meal plan, daily log, and journal notes you enter (which may include medication or other health notes). Temporary camera frames and label photos used for on-device reading. The on-device text-reading model may be cached in IndexedDB.</p>
<p><strong>Sends:</strong> page and app-file requests to GitHub Pages. Food search and barcode lookup send only the words you type or the barcode number, through Horse Pocket’s relay, to <a href="${fdc}">USDA FoodData Central</a>. Label reading and camera processing happen on your device. Photos are not uploaded.</p>
<p><strong>Does not send:</strong> your food log, profile, or journal notes.</p>
<p>Shed is not medical advice. See the <a href="${privacy}">Privacy Policy</a> and Shed's About page.</p>`,
      },
      {
        heading: 'Wad',
        html: `<p><strong>Stores on your device:</strong> income, tax, expense, and plan figures, plus any backup file you import after it is read on your device.</p>
<p><strong>Sends:</strong> page and app-file requests to GitHub Pages. No bank or payroll connections.</p>
<p><strong>Does not send:</strong> your budget data or imported backups.</p>
<p>Wad is not tax or financial advice. See the <a href="${privacy}">Privacy Policy</a>.</p>`,
      },
      {
        heading: 'Loft',
        html: `<p><strong>Stores on your device:</strong> your Readlist (<code>loft_library_v1</code>), followed authors (<code>loft_follows_v1</code>), and sort and filter choices (<code>loft_view_v1</code>), plus a short-lived Open Library cache (<code>loft_cache_v1</code>, not included in backups) and a first-visit legal-notice acknowledgment (<code>loft_legal_ack_v1</code>). A backup you import is also stored after it is read on your device.</p>
<p><strong>Sends:</strong> search, ISBN, author, followed-author, and book-detail lookups to <a href="${openlibrary}">Open Library</a> (<code>openlibrary.org</code>). Those requests may include search text, an ISBN you type when adding a book (looked up once it is valid), and book or author IDs. The shared Upcoming list and the weekly Popular list are downloaded with the app from GitHub Pages. If that file is missing or out of date, Loft asks Open Library for that list. Cover images load from <code>covers.openlibrary.org</code> and may be served from <code>archive.org</code> and <code>*.us.archive.org</code> after a redirect.</p>
<p><strong>Does not send:</strong> your Readlist, notes, follows, or backup files. Loft has no accounts and does not use tracking scripts.</p>`,
      },
      {
        heading: 'couch-relay',
        html: `<p>This Cloudflare Worker lets Couch use TMDB, and Shed use USDA FoodData Central for food search and barcode lookup, without placing secret keys in the public website.</p>
<p><strong>Sees:</strong> the HTTP method, path, allowlisted query string (which can include a search term) or barcode number, and the page origin.</p>
<p><strong>Stores:</strong> short-lived cache entries of public TMDB and USDA responses. It does not store user accounts, lists, or backup files.</p>
<p><strong>Does not see:</strong> the contents of your Couch watchlist unless you search for or open a title, which sends that title's lookup over the relay. It does not see Shed’s food log, profile, or journal.</p>`,
      },
      {
        heading: 'Exports and imports',
        html: `<p>Export and import happen on your device through your browser's file picker. We do not receive the file. If you email, copy, or upload a backup yourself, that copy is outside these apps and is your responsibility.</p>`,
      },
    ],
  },
};
