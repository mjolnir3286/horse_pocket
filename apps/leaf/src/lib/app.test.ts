import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { APP_ID, BASE_PATH } from '../config/site.ts';

const read = (rel: string) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');

test('APP_ID, BASE_PATH, sw.js, and manifest stay in sync', () => {
  assert.equal(APP_ID, 'leaf');
  assert.equal(BASE_PATH, '/leaf/');
  const sw = read('public/sw.js');
  assert.ok(sw.includes("const PREFIX = 'leaf';"));
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(manifest.start_url, '/leaf/');
  assert.equal(manifest.scope, '/leaf/');
});

test('HELP.md mentions JSON, avoids upload wording, and does not mention achievements', () => {
  const help = read('HELP.md');
  assert.ok(/json/i.test(help));
  assert.ok(!/\bupload/i.test(help));
  assert.ok(!/\bachievement/i.test(help));
});

test('Leaf uses shared full-screen views, circle X popups, pinned session nav, and list search (#404)', () => {
  for (const f of ['src/components/QuestionFormSheet.tsx', 'src/components/QuizFormSheet.tsx']) {
    assert.match(read(f), /<FullScreenView/);
    assert.match(read(f), /footer=/);
  }
  for (const f of ['src/components/StartQuizSheet.tsx', 'src/components/ImportBankSheet.tsx', 'src/components/AutoQuizSheet.tsx', 'src/components/BankAddSheet.tsx', 'src/App.tsx']) {
    assert.doesNotMatch(read(f), /dismiss="/);
  }
  const app = read('src/App.tsx');
  assert.match(app, /className="bank-detail-view"/);
  assert.match(app, /useBackToClose\(session !== null/);
  assert.match(app, /showListSearch \? \(/);
  for (const f of ['src/components/QuizSessionView.tsx', 'src/components/FlashcardsView.tsx']) {
    assert.doesNotMatch(read(f), /back-btn/);
  }
  assert.match(read('src/styles/app.css'), /\.session-view \.session-nav \{\s*position: fixed/);
  assert.match(read('package.json'), /published\/0\.33\.1/);
});
