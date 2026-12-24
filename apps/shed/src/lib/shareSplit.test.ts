import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (rel: string) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

test('Meals and Saved foods split Share and Save file and drop the inline Save file / Share panel', () => {
  const meals = read('components/MealsView.tsx');
  assert.doesNotMatch(meals, /useSaveOrShare|chooser\(/);
  const labels = [...meals.matchAll(/label: '([^']+)'/g)].map((m) => m[1]);
  const i = labels.indexOf('Share');
  assert.equal(labels[i + 1], 'Save file');
  assert.match(meals, /aria-label="Save meal file"/);
  assert.match(meals, /void shareOrDownloadTextFile\(file\)/);
  const saved = read('components/SavedFoodsView.tsx');
  assert.doesNotMatch(saved, /useSaveOrShare|chooser\(/);
  assert.match(saved, /downloadTextFile\(file\.filename, file\.text\)/);
  assert.match(saved, /void shareOrDownloadTextFile\(catalogFile\(\)\)/);
});
