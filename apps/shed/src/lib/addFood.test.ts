import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Add food is camera only: no photo picker or camera-app fallback (#260)', () => {
  for (const file of ['../components/AddView.tsx', '../components/FoodNameField.tsx', '../components/CameraScanner.tsx']) {
    const src = read(file);
    assert.doesNotMatch(src, /type="file"/, file);
    assert.doesNotMatch(src, /capture=/, file);
    assert.doesNotMatch(src, /onChoosePhoto|onUseCameraApp/, file);
  }
});

test('the food name is the search: search on tap or Enter, never while typing (#260)', () => {
  const src = read('../components/FoodNameField.tsx');
  assert.match(src, /aria-label="Search foods"/);
  // The name field's onChange only updates the name.
  assert.match(src, /onChange=\{\(e\) => onNameChange\(e\.target\.value\)\}/);
  assert.doesNotMatch(src, /useEffect\([^)]*search/);
  // The barcode and label buttons only show with a camera.
  assert.match(src, /\{camera\.available && canScan && \(/);
  assert.match(src, /\{camera\.available && \(/);
  // The barcode number goes in the form's Barcode field; there is no separate barcode lookup field.
  assert.doesNotMatch(src, /Type the barcode number/);
});

test('Add to journal picks the type in a short popup, then the form is full-screen and steps back to it', () => {
  const src = read('../components/AddSheet.tsx');
  // + > Journal opens the 3-option type chooser as a popup with the pinned circle X.
  assert.match(src, /onClick=\{\(\) => onStep\(\{ step: 'journal-type' \}\)\}/);
  assert.match(src, /title=\{TITLES\['journal-type'\]\}[\s\S]*?dismissStyle="x"/);
  // Picking a type opens the full-screen form, which returns to the type chooser when it came from there.
  assert.match(src, /onStep\(\{ step: 'journal', initial: emptyJournalForm\(k\.id\), back: true \}\)/);
  assert.match(src, /const leaveJournal = flow\.back \? \(\) => onStep\(\{ step: 'journal-type' \}\) : onClose;/);
  // Back on the type chooser returns to the Add chooser; the X closes the whole sheet.
  assert.match(src, /onClose=\{\(\) => \(inPopState \? onStep\(\{ step: 'choose' \}\) : onClose\(\)\)\}/);
  // Add food uses header save and cancel icons, with no footer Cancel / Add.
  assert.match(src, /aria-label="Save"/);
  assert.match(src, /aria-label="Cancel"/);
  assert.doesNotMatch(src, /Add to ' \+ foodMealLabel/);
});
