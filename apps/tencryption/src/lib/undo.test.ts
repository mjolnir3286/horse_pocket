import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

test('Clear all offers Undo that puts the guesses and the selected letter back, and the app uses the shared chrome and toast (#417, #419)', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const app = read('../App.tsx');
  const puzzle = read('../components/PuzzleView.tsx');
  assert.match(app, /<AppChrome/);
  assert.match(app, /<Toast toast=\{toast\}/);
  assert.equal((app.match(/showToast=\{showToast\}/g) ?? []).length, 3);
  assert.match(puzzle, /const before = \{ guess, cursor \};/);
  assert.match(puzzle, /showToast\?\.\('Cleared all guesses\.', \{/);
  assert.match(puzzle, /setGuess\(before\.guess\);\s*setCursor\(before\.cursor\);/);
  assert.doesNotMatch(app, /className="toast"/);
});
