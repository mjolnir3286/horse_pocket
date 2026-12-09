import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ISBN_BARCODE_FORMATS,
  classifyRead,
  fillEmptyFields,
  finishedFor,
  isbnFromBarcode,
  liveCameraLost,
  readFailureText,
  scanMode,
  scanStep,
} from './isbnScan.ts';

// 9780306406157 and 9791090636071 are valid ISBN-13s; 9780306406158 has a bad check digit.
const ean = (rawValue: string) => ({ rawValue, format: 'ean_13' });

test('only EAN-13 is asked for', () => {
  assert.deepEqual([...ISBN_BARCODE_FORMATS], ['ean_13']);
});

test('accepts EAN-13 codes that start 978 or 979 and pass the check digit', () => {
  assert.equal(isbnFromBarcode(ean('9780306406157')), '9780306406157');
  assert.equal(isbnFromBarcode(ean('9791090636071')), '9791090636071');
});

test('ignores spaces and hyphens a reader might keep', () => {
  assert.equal(isbnFromBarcode(ean('978-0-306-40615-7')), '9780306406157');
  assert.equal(isbnFromBarcode(ean(' 9780306406157 ')), '9780306406157');
});

test('rejects a bad check digit', () => {
  assert.equal(isbnFromBarcode(ean('9780306406158')), null);
});

test('rejects EAN-13 codes with another prefix, even with a good check digit', () => {
  assert.equal(isbnFromBarcode(ean('4006381333931')), null); // valid EAN-13, not Bookland
  assert.equal(isbnFromBarcode(ean('9770306406157')), null); // 977 is serials (ISSN)
  assert.equal(isbnFromBarcode(ean('9760306406157')), null);
});

test('rejects other formats, even when the digits look like an ISBN', () => {
  assert.equal(isbnFromBarcode({ rawValue: '9780306406157', format: 'upc_a' }), null);
  assert.equal(isbnFromBarcode({ rawValue: '9780306406157', format: 'code_128' }), null);
  assert.equal(isbnFromBarcode({ rawValue: '9780306406157', format: '' }), null);
});

test('rejects the wrong length, letters and empty values', () => {
  assert.equal(isbnFromBarcode(ean('')), null);
  assert.equal(isbnFromBarcode(ean('978030640615')), null);
  assert.equal(isbnFromBarcode(ean('97803064061570')), null);
  assert.equal(isbnFromBarcode(ean('978030640615X')), null);
  assert.equal(isbnFromBarcode(ean('0306406152')), null); // an ISBN-10 is not an EAN-13 read
});

test('classifyRead takes the first ISBN, even after a non-book code', () => {
  assert.deepEqual(classifyRead([ean('4006381333931'), ean('9791090636071'), ean('9780306406157')]), { kind: 'isbn', isbn: '9791090636071' });
});

test('classifyRead tells a non-book EAN-13 from nothing read', () => {
  assert.deepEqual(classifyRead([ean('4006381333931')]), { kind: 'not-a-book' });
  assert.deepEqual(classifyRead([ean('9780306406158')]), { kind: 'not-a-book' });
  assert.deepEqual(classifyRead([]), { kind: 'nothing' });
  assert.deepEqual(classifyRead([{ rawValue: '036000291452', format: 'upc_a' }]), { kind: 'nothing' });
});

test('failure sentences differ and both offer typing the ISBN', () => {
  const notBook = readFailureText({ kind: 'not-a-book' });
  const nothing = readFailureText({ kind: 'nothing' });
  assert.notEqual(notBook, nothing);
  assert.match(notBook, /978 or 979/);
  assert.match(notBook, /type the ISBN/);
  assert.match(nothing, /type the ISBN/);
});

test('scan mode: no BarcodeDetector means typing only, whatever the camera', () => {
  assert.equal(scanMode({ canReadBarcodes: false, liveCamera: true }), 'typed');
  assert.equal(scanMode({ canReadBarcodes: false, liveCamera: false }), 'typed');
});

test('scan mode: live camera when there is one, otherwise the camera app or a photo', () => {
  assert.equal(scanMode({ canReadBarcodes: true, liveCamera: true }), 'camera');
  assert.equal(scanMode({ canReadBarcodes: true, liveCamera: false }), 'photo');
});

test('a refused or missing camera is given up on; a busy or failed one is not', () => {
  assert.equal(liveCameraLost('denied'), true);
  assert.equal(liveCameraLost('none'), true);
  assert.equal(liveCameraLost('busy'), false);
  assert.equal(liveCameraLost('other'), false);
});

test('after a scanned lookup: a match is confirmed, anything else falls back to the form', () => {
  assert.equal(scanStep({ status: 'match' }), 'confirm');
  assert.equal(scanStep({ status: 'none' }), 'no-match');
  assert.equal(scanStep({ status: 'error' }), 'lookup-failed');
});

test('To Read adds the book as not finished and Read adds it finished', () => {
  assert.equal(finishedFor('to-read'), false);
  assert.equal(finishedFor('read'), true);
});

test('fillEmptyFields fills only empty fields', () => {
  const d = { title: 'Dune', author: 'Frank Herbert', year: '1965' };
  assert.deepEqual(fillEmptyFields({ title: '', author: '', year: '' }, d), d);
  assert.deepEqual(fillEmptyFields({ title: 'My title', author: '', year: '2000' }, d), { title: 'My title', author: 'Frank Herbert', year: '2000' });
  assert.deepEqual(fillEmptyFields({ title: '  ', author: 'Typed author', year: '' }, d), { title: 'Dune', author: 'Typed author', year: '1965' });
});

test('fillEmptyFields leaves fields alone when the lookup has nothing for them', () => {
  assert.deepEqual(fillEmptyFields({ title: '', author: '', year: '' }, { title: 'X', author: '', year: '' }), { title: 'X', author: '', year: '' });
});
