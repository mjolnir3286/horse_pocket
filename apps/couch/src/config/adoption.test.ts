import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
// By path: the package entry also loads React, which these Node tests don't need.
import { formatTabBadge } from '../../../../packages/shared/published/0.15.0/src/ui/tabBadge.ts';
import { LEGAL_DETAILS, SITE } from './site.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const app = read('../App.tsx');

test('the header Install button is hidden once installed, and matches the other apps', () => {
  assert.match(app, /\{!installed && \(\s*<button type="button" className="secondary-btn pill-btn"/);
  assert.ok(!app.includes('install-btn'));
});

test('the menu Install entry uses the full name (#160)', () => {
  assert.match(app, /installName=\{SITE\.fullName\}/);
  assert.equal(SITE.fullName, 'Couch from Horse Pocket');
});

test('tab badges use the shared format: hidden at 0, 99+ above 99', () => {
  assert.equal(formatTabBadge(0), null);
  assert.equal(formatTabBadge(7), '7');
  assert.equal(formatTabBadge(99), '99');
  assert.equal(formatTabBadge(100), '99+');
  // The shared TabBar formats the badge counts (hidden at 0, 99+ above 99).
  assert.match(app, /<TabBar tabs=\{tabDefs\}/);
  assert.match(app, /badge: matchedUpcomingLeads\.length/);
  assert.ok(!read('../styles/app.css').includes('.nav-badge'), 'badge styles come from the shared chrome.css');
});

test('the TVmaze license shows once in About, as a link', () => {
  const tvmaze = SITE.credits.filter((c) => c.text.includes('TVmaze'));
  assert.equal(tvmaze.length, 1);
  assert.ok(!tvmaze[0].text.includes('CC BY-SA'));
  assert.match(app, /TVmaze data license:/);
  assert.match(SITE.tvmazeLicenseUrl, /creativecommons\.org\/licenses\/by-sa\/4\.0/);
});

test('user-facing text names no browser or platform (#172)', () => {
  assert.ok(!/browser/i.test(LEGAL_DETAILS));
  assert.match(LEGAL_DETAILS, /Searches go to TMDB through the Horse Pocket relay, a small service that passes requests along\. Nothing about you is stored or sent with them\./);
  for (const file of ['../App.tsx', '../components/WatchlistView.tsx']) {
    const text = read(file);
    const strings = text.match(/'[^'\n]*browser[^'\n]*'|"[^"\n]*browser[^"\n]*"|`[^`\n]*browser[^`\n]*`/gi) ?? [];
    assert.deepEqual(strings, [], file);
  }
  assert.match(app, /Clearing app data erases them\./);
  assert.ok(!/browser/i.test(read('../../HELP.md')));
});
