/**
 * Portal FAQ (#172). Plain, platform-neutral answers for users. Technical detail
 * (the relay, caching, storage) stays in the READMEs and design docs.
 */

const base = import.meta.env.BASE_URL || '/';
const privacy = `${base}privacy/`;
const data = `${base}data/`;
const repo = 'https://github.com/mjolnir3286/horse_pocket';
const issues = `${repo}/issues`;
const report = `${repo}/issues/new?title=Feedback%3A%20`;

export const FAQ_PAGE = {
  title: 'FAQ',
  description:
    'Short answers about Horse Pocket: what it is, cost, where data is saved, installing, backups, and troubleshooting.',
  items: [
    {
      id: 'what-is-horse-pocket',
      question: 'What is Horse Pocket?',
      html: `<p>Horse Pocket is a small set of free apps for everyday things: Couch for shows and movies, Shed for calories, Wad for budgeting, Loft for books, Turn for dice and a spinner wheel, Stall for things coming up, and Bleat for notes from text or voice. There are no accounts.</p>`,
    },
    {
      id: 'is-it-free',
      question: 'Is it free?',
      html: `<p>Yes. There are no ads, no paid upgrades, and no accounts.</p>`,
    },
    {
      id: 'where-is-my-data',
      question: 'Where is my data saved?',
      html: `<p>On your device, in the app you used. It isn’t synced anywhere, so it doesn’t show up on another device unless you move it with a backup. Some features look up public information, such as a movie or book search. Those lookups can include what you searched for, but not your saved lists. The <a href="${data}">Data Collection</a> page lists what each app saves and sends, and the <a href="${privacy}">Privacy Policy</a> explains more.</p>`,
    },
    {
      id: 'data-not-saved',
      question: 'Why does an app say it can’t save my data?',
      html: `<p>The app can’t use the space where it saves data on this device. This can happen in private browsing or with some privacy settings that block saved data. Try a normal window or another browser. If changes can’t be saved, download a backup so nothing is lost.</p>`,
    },
    {
      id: 'clearing-data',
      question: 'Will clearing app data erase my lists?',
      html: `<p>Yes. Clearing app data, or resetting an app from its menu, erases what that app saved on this device. Export a backup now and then so you have a copy.</p>`,
    },
    {
      id: 'install',
      question: 'How do I install an app?',
      html: `<p>Each app’s menu has <strong>Install</strong>. If you don’t see it, or it shows instructions instead:</p>
<ul>
  <li>On iPhone and iPad, use Share, then “Add to Home Screen”.</li>
  <li>On Android, open your browser menu and choose “Install app” or “Add to Home screen”.</li>
  <li>On a computer, open your browser menu and choose “Install”, or use the install icon in the address bar.</li>
</ul>`,
    },
    {
      id: 'backup',
      question: 'How do I back up my data or move it to another device?',
      html: `<p>In the app’s menu, use <strong>Export</strong> to save a backup file. On the other device, or after reinstalling, use <strong>Import</strong> to restore it. Import replaces what the app has saved now. To lock the file, tick <strong>Protect with a password</strong> before exporting. A forgotten password can’t be recovered.</p>`,
    },
    {
      id: 'camera',
      question: 'The camera doesn’t work. What can I do?',
      html: `<p>Shed’s label scanner and barcode scanner, and Loft’s barcode scanner, use the camera. If camera access is off, allow it for Horse Pocket in your device or browser settings. You can also pick a photo you already took, or take one with your camera app instead. Pictures stay on your device.</p>`,
    },
    {
      id: 'notifications',
      question: 'Couch’s episode alerts don’t show up.',
      html: `<p>Couch can only send alerts if notifications are allowed for it. If they’re blocked, turn them on for Horse Pocket in your device or browser settings. Alerts still show in Couch’s Watchlist either way.</p>`,
    },
    {
      id: 'first-scan',
      question: 'Why is Shed’s first label scan slow?',
      html: `<p>The first scan downloads the label reader (about 7 MB). After that it’s saved on your device, so later scans are quicker and work offline.</p>`,
    },
    {
      id: 'help',
      question: 'How do I get help or report a problem?',
      html: `<p>Each app’s menu has <strong>Help</strong>. To report a problem or ask a question, <a href="${report}">open a GitHub issue</a> or look at the <a href="${issues}">existing issues</a>. Issues need a GitHub account and are public, so don’t include personal details.</p>`,
    },
  ],
} as const;
