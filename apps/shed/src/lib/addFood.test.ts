import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cameraAvailable } from './cameraAccess.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('camera buttons need getUserMedia, a secure context and a video input (#260)', () => {
  const api = { getUserMedia: true, secure: true };
  assert.equal(cameraAvailable(api, [{ kind: 'audioinput' }, { kind: 'videoinput' }]), true);
  assert.equal(cameraAvailable(api, [{ kind: 'audioinput' }]), false);
  assert.equal(cameraAvailable(api, null), false, 'not known yet');
  assert.equal(cameraAvailable({ getUserMedia: true, secure: false }, [{ kind: 'videoinput' }]), false);
  assert.equal(cameraAvailable({ getUserMedia: false, secure: true }, [{ kind: 'videoinput' }]), false);
});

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

test('Cancel on Add to journal goes back to the choice; Cancel on Add food closes (#260)', () => {
  const src = read('../components/AddSheet.tsx');
  assert.match(src, /onStep\(\{ step: 'journal', back: true \}\)/);
  assert.match(src, /onCancel=\{flow\.back \? \(\) => onStep\(\{ step: 'choose' \}\) : onClose\}/);
  assert.match(src, /onCancel=\{onClose\}\n/);
});
