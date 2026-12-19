import assert from 'node:assert/strict';
import { test } from 'node:test';
import { continueListOnEnter, indentLines, outdentLines, toggleBold, toggleCode, toggleLineFormat } from './format.ts';

test('checklist button adds "- [ ] " and toggles it off again', () => {
  assert.deepEqual(toggleLineFormat('milk', 4, 4, 'check'), { text: '- [ ] milk', start: 10, end: 10 });
  assert.deepEqual(toggleLineFormat('- [ ] milk', 10, 10, 'check'), { text: 'milk', start: 4, end: 4 });
  assert.equal(toggleLineFormat('- [x] milk', 3, 3, 'check').text, 'milk');
});

test('list buttons convert between list kinds', () => {
  assert.equal(toggleLineFormat('- a', 3, 3, 'check').text, '- [ ] a');
  assert.equal(toggleLineFormat('- [ ] a', 7, 7, 'bullet').text, '- a');
  assert.equal(toggleLineFormat('- a', 3, 3, 'number').text, '1. a');
  assert.equal(toggleLineFormat('1. a', 4, 4, 'bullet').text, '- a');
});

test('list buttons keep indentation and the cursor on the same character', () => {
  assert.deepEqual(toggleLineFormat('  milk', 4, 4, 'bullet'), { text: '  - milk', start: 6, end: 6 });
  assert.deepEqual(toggleLineFormat('milk', 0, 0, 'bullet'), { text: '- milk', start: 2, end: 2 });
});

test('list buttons work on every selected line and number them in order', () => {
  const r = toggleLineFormat('a\nb\nc', 0, 5, 'number');
  assert.equal(r.text, '1. a\n2. b\n3. c');
  assert.equal(toggleLineFormat('a\nb\n\nc', 0, 6, 'check').text, '- [ ] a\n- [ ] b\n\n- [ ] c');
  // A selection ending at the start of the next line leaves that line alone.
  assert.equal(toggleLineFormat('a\nb\nc', 0, 4, 'bullet').text, '- a\n- b\nc');
  assert.equal(toggleLineFormat('- a\n- b', 0, 7, 'bullet').text, 'a\nb');
});

test('indent adds two spaces; outdent removes up to two spaces or a tab', () => {
  assert.deepEqual(indentLines('- a', 3, 3), { text: '  - a', start: 5, end: 5 });
  assert.deepEqual(outdentLines('    - a', 7, 7), { text: '  - a', start: 5, end: 5 });
  assert.deepEqual(outdentLines('\t- a', 4, 4), { text: '- a', start: 3, end: 3 });
  assert.deepEqual(outdentLines(' - a', 2, 2), { text: '- a', start: 1, end: 1 });
  assert.equal(outdentLines('- a', 2, 2).text, '- a');
  assert.equal(indentLines('a\nb', 0, 3).text, '  a\n  b');
  assert.equal(outdentLines('  a\n  b', 0, 7).text, 'a\nb');
});

test('bold wraps, unwraps, and inserts an empty pair at the cursor', () => {
  assert.deepEqual(toggleBold('hello world', 6, 11), { text: 'hello **world**', start: 8, end: 13 });
  assert.deepEqual(toggleBold('hello', 5, 5), { text: 'hello****', start: 7, end: 7 });
  assert.equal(toggleBold('**world**', 0, 9).text, 'world');
  assert.equal(toggleBold('a **b** c', 4, 5).text, 'a b c');
  assert.deepEqual(toggleBold('a  b', 1, 3), { text: 'a****  b', start: 3, end: 3 });
  assert.deepEqual(toggleBold('say hi', 4, 6), { text: 'say **hi**', start: 6, end: 8 });
});

test('code wraps inline selections and makes fenced blocks for lines', () => {
  assert.equal(toggleCode('run npm test', 4, 12).text, 'run `npm test`');
  assert.deepEqual(toggleCode('', 0, 0), { text: '```\n\n```', start: 4, end: 4 });
  assert.equal(toggleCode('x\n\ny', 2, 2).text, 'x\n```\n\n```\ny');
  assert.equal(toggleCode('a\nb', 0, 3).text, '```\na\nb\n```');
  assert.deepEqual(toggleCode('let x', 5, 5), { text: 'let x``', start: 6, end: 6 });
});

test('smart Enter continues checklists, bullets and numbered lists at the same indent', () => {
  assert.deepEqual(continueListOnEnter('- [ ] milk', 10, 10), { text: '- [ ] milk\n- [ ] ', start: 17, end: 17 });
  assert.deepEqual(continueListOnEnter('- [x] milk', 10, 10), { text: '- [x] milk\n- [ ] ', start: 17, end: 17 });
  assert.deepEqual(continueListOnEnter('  - eggs', 8, 8), { text: '  - eggs\n  - ', start: 13, end: 13 });
  assert.deepEqual(continueListOnEnter('  3) eggs', 9, 9), { text: '  3) eggs\n  4) ', start: 15, end: 15 });
  assert.deepEqual(continueListOnEnter('9. eggs', 7, 7), { text: '9. eggs\n10. ', start: 12, end: 12 });
});

test('smart Enter in the middle of an item splits it', () => {
  assert.deepEqual(continueListOnEnter('- milk eggs', 6, 6), { text: '- milk\n-  eggs', start: 9, end: 9 });
});

test('smart Enter on an empty item clears the marker and ends the list', () => {
  assert.deepEqual(continueListOnEnter('- [ ] milk\n  - [ ] ', 19, 19), { text: '- [ ] milk\n', start: 11, end: 11 });
  assert.deepEqual(continueListOnEnter('  - ', 4, 4), { text: '', start: 0, end: 0 });
  assert.deepEqual(continueListOnEnter('1. ', 3, 3), { text: '', start: 0, end: 0 });
});

test('smart Enter leaves plain lines and selections to the normal newline', () => {
  assert.equal(continueListOnEnter('plain', 5, 5), null);
  assert.equal(continueListOnEnter('- item', 1, 4), null);
  assert.equal(continueListOnEnter('- item', 1, 1), null);
  assert.equal(continueListOnEnter('-item', 5, 5), null);
});
