import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkIsbn, compactIsbn, isValidIsbn10, isValidIsbn13 } from './isbn.ts';

test('ISBN-13 checksums', () => {
  assert.equal(isValidIsbn13('9780441172719'), true);
  assert.equal(isValidIsbn13('9780441172718'), false, 'wrong check digit');
  assert.equal(isValidIsbn13('9790000000001'), true, '979 prefix');
  assert.equal(isValidIsbn13('1234567890128'), false, 'must start with 978 or 979');
});

test('ISBN-10 checksums, with X as the check digit only', () => {
  assert.equal(isValidIsbn10('0441172717'), true);
  assert.equal(isValidIsbn10('0441172716'), false);
  assert.equal(isValidIsbn10('080442957X'), true);
  assert.equal(isValidIsbn10('X804429570'), false);
});

test('checkIsbn accepts hyphens, spaces, and a lowercase x', () => {
  assert.deepEqual(checkIsbn('978-0-441-17271-9'), { status: 'valid', isbn: '9780441172719', kind: 13 });
  assert.deepEqual(checkIsbn(' 0 441 17271 7 '), { status: 'valid', isbn: '0441172717', kind: 10 });
  assert.deepEqual(checkIsbn('0-8044-2957-x'), { status: 'valid', isbn: '080442957X', kind: 10 });
  assert.equal(compactIsbn('0-8044-2957-x'), '080442957X');
});

test('checkIsbn tells typing apart from mistakes', () => {
  assert.deepEqual(checkIsbn(''), { status: 'empty' });
  assert.deepEqual(checkIsbn(' - '), { status: 'empty' });
  assert.deepEqual(checkIsbn('978-04'), { status: 'partial' });
  assert.deepEqual(checkIsbn('0441172716'), { status: 'partial' }, 'a failed 10-digit check may still become 13 digits');
  assert.deepEqual(checkIsbn('9780441172718'), { status: 'invalid' });
  assert.deepEqual(checkIsbn('97804411727190'), { status: 'invalid' }, 'too long');
  assert.deepEqual(checkIsbn('dune'), { status: 'invalid' });
  assert.deepEqual(checkIsbn('12X'), { status: 'invalid' }, 'X only as the tenth character');
  assert.deepEqual(checkIsbn('044117271X1'), { status: 'invalid' });
});
