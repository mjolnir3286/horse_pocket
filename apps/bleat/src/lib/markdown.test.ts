import assert from 'node:assert/strict';
import { test } from 'node:test';
import { displayTitle, parseInline, parseMarkdown, plainText, toggleChecklistLine, type Block, type ListBlock } from './markdown.ts';

const list = (b: Block) => b as ListBlock;

test('inline: bold, italic, strikethrough and inline code', () => {
  assert.deepEqual(parseInline('a **b** *c* ~~d~~ `e`'), [
    { kind: 'text', text: 'a ' },
    { kind: 'strong', children: [{ kind: 'text', text: 'b' }] },
    { kind: 'text', text: ' ' },
    { kind: 'em', children: [{ kind: 'text', text: 'c' }] },
    { kind: 'text', text: ' ' },
    { kind: 'strike', children: [{ kind: 'text', text: 'd' }] },
    { kind: 'text', text: ' ' },
    { kind: 'code', text: 'e' },
  ]);
});

test('inline: unmatched markers, math and snake-free asterisks stay text', () => {
  assert.deepEqual(parseInline('2 * 3 * 4'), [{ kind: 'text', text: '2 * 3 * 4' }]);
  assert.deepEqual(parseInline('**open'), [{ kind: 'text', text: '**open' }]);
  assert.deepEqual(parseInline('a*b*c'), [{ kind: 'text', text: 'a*b*c' }]);
});

test('inline: markers inside code are literal, escapes show the marker', () => {
  assert.deepEqual(parseInline('`**x**`'), [{ kind: 'code', text: '**x**' }]);
  assert.deepEqual(parseInline('\\*not italic\\*'), [{ kind: 'text', text: '*not italic*' }]);
});

test('inline: HTML is plain text', () => {
  assert.deepEqual(parseInline('<b>hi</b> <script>x</script>'), [{ kind: 'text', text: '<b>hi</b> <script>x</script>' }]);
});

test('inline: bold can hold italic', () => {
  assert.deepEqual(parseInline('**a *b* c**'), [
    { kind: 'strong', children: [{ kind: 'text', text: 'a ' }, { kind: 'em', children: [{ kind: 'text', text: 'b' }] }, { kind: 'text', text: ' c' }] },
  ]);
});

test('blocks: headings, paragraphs keep single line breaks, fenced code', () => {
  const blocks = parseMarkdown('# One\n## Two\n### Three\n\nline 1\nline 2\n\n```js\nlet a = *b*;\n```');
  assert.deepEqual(
    blocks.map((b) => b.kind),
    ['heading', 'heading', 'heading', 'paragraph', 'code']
  );
  assert.equal((blocks[0] as { level: number }).level, 1);
  assert.equal((blocks[2] as { level: number }).level, 3);
  assert.equal((blocks[3] as { lines: unknown[] }).lines.length, 2);
  assert.deepEqual(blocks[4], { kind: 'code', text: 'let a = *b*;' });
});

test('blocks: an unclosed fence runs to the end', () => {
  assert.deepEqual(parseMarkdown('```\na\nb'), [{ kind: 'code', text: 'a\nb' }]);
});

test('lists: bullets, numbers and start number', () => {
  const [ul, ol] = parseMarkdown('- a\n* b\n\n3. c\n4. d');
  assert.equal(list(ul).ordered, false);
  assert.deepEqual(list(ul).items.map((i) => i.inlines), [[{ kind: 'text', text: 'a' }], [{ kind: 'text', text: 'b' }]]);
  assert.equal(list(ol).ordered, true);
  assert.equal(list(ol).start, 3);
});

test('lists: checklist items know their checked state and source line', () => {
  const [, l] = parseMarkdown('Groceries\n- [ ] milk\n- [x] eggs\n- [X] bread');
  const items = list(l).items;
  assert.equal(list(l).checklist, true);
  assert.deepEqual(items.map((i) => [i.checked, i.line]), [[false, 1], [true, 2], [true, 3]]);
});

test('lists: nested lists by 2-space or tab indent', () => {
  const [l] = parseMarkdown('- a\n  - b\n\t- c\n- d');
  const items = list(l).items;
  assert.equal(items.length, 2);
  assert.deepEqual(items[0].children[0].items.map((i) => i.inlines[0]), [{ kind: 'text', text: 'b' }, { kind: 'text', text: 'c' }]);
});

test('lists: a bullet then a numbered list are separate lists', () => {
  const blocks = parseMarkdown('- a\n1. b');
  assert.equal(blocks.length, 2);
  assert.equal(list(blocks[1]).ordered, true);
});

test('toggleChecklistLine flips only the chosen line and keeps everything else', () => {
  const text = '- [ ] milk\n  - [X] eggs\r\n- [x] bread';
  assert.equal(toggleChecklistLine('- [ ] milk\n- [x] eggs', 0), '- [x] milk\n- [x] eggs');
  assert.equal(toggleChecklistLine('- [ ] milk\n- [x] eggs', 1), '- [ ] milk\n- [ ] eggs');
  assert.equal(toggleChecklistLine(text, 1), '- [ ] milk\n  - [ ] eggs\r\n- [x] bread');
});

test('toggleChecklistLine leaves non-checklist lines and bad indexes alone', () => {
  assert.equal(toggleChecklistLine('- milk\nplain', 0), '- milk\nplain');
  assert.equal(toggleChecklistLine('- [ ] milk', 5), '- [ ] milk');
});

test('plainText drops markers for the list preview', () => {
  assert.equal(plainText('**Bold** title\n- [ ] milk\n- [x] eggs'), 'Bold title\nmilk\neggs');
});

test('displayTitle drops Markdown markers from a first-line title, keeps a set title', () => {
  assert.equal(displayTitle({ title: '', text: '## **Groceries**\n- [ ] milk' }), 'Groceries');
  assert.equal(displayTitle({ title: '', text: '- [ ] milk' }), 'milk');
  assert.equal(displayTitle({ title: 'My *title*', text: 'x' }), 'My *title*');
  assert.equal(displayTitle({ title: '', text: '  ' }), 'Untitled');
});
