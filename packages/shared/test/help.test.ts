import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseHelp } from '../src/vite/helpMd.mjs';

const ICONS = ['Camera', 'House'];

const VALID = `Short summary of the app. Everything stays on this device.

## Getting started

- [Camera] **Scan**: Point the camera at a label.
  It reads the numbers on the device.
- **Reset**: Run \`Reset app data\` to clear everything.

## Terms

- **kcal**: Kilocalories, the energy in food.
`;

test('parses an intro, sections, items, optional icons, and continuation lines', () => {
  assert.deepEqual(parseHelp(VALID, { icons: ICONS }), {
    intro: 'Short summary of the app. Everything stays on this device.',
    sections: [
      {
        title: 'Getting started',
        items: [
          { label: 'Scan', text: 'Point the camera at a label. It reads the numbers on the device.', icon: 'Camera' },
          { label: 'Reset', text: 'Run `Reset app data` to clear everything.' },
        ],
      },
      { title: 'Terms', items: [{ label: 'kcal', text: 'Kilocalories, the energy in food.' }] },
    ],
  });
});

test('rejects a file with no intro', () => {
  assert.throws(() => parseHelp('## Only a section\n\n- **A**: b\n'), /intro paragraph/);
});

test('rejects an item without a label', () => {
  assert.throws(() => parseHelp('Intro.\n\n## S\n\n- just some text\n'), /line 5: an item needs a label/);
  assert.throws(() => parseHelp('Intro.\n\n## S\n\n- [Camera] no label\n', { icons: ICONS }), /needs a label/);
});

test('rejects an icon name that is not in the app map', () => {
  assert.throws(
    () => parseHelp('Intro.\n\n## S\n\n- [Banana] **A**: b\n', { icons: ICONS }),
    /unknown icon "Banana"\. Allowed icons: Camera, House/,
  );
  assert.deepEqual(parseHelp('Intro.\n\n## S\n\n- [Camera] **A**: b\n', { icons: { Camera: 1 } }).sections[0].items[0].icon, 'Camera');
});

test('rejects raw HTML but allows it inside inline code', () => {
  assert.throws(() => parseHelp('Intro <b>bold</b>.\n\n## S\n\n- **A**: b\n'), /raw HTML/);
  assert.throws(() => parseHelp('Intro.\n\n## S\n\n- **A**: <script>x</script>\n'), /line 5: raw HTML/);
  assert.throws(() => parseHelp('Intro.\n\n## S\n\n- **A**: b\n  <img src=x>\n'), /raw HTML/);
  assert.equal(parseHelp('Intro.\n\n## S\n\n- **A**: Use `<div>` and 1 < 2.\n').sections[0].items[0].text, 'Use `<div>` and 1 < 2.');
});

test('rejects structure problems that would break the Help screen', () => {
  assert.throws(() => parseHelp('Intro.\n\n## S\n'), /no items/);
  assert.throws(() => parseHelp('Intro.\n\n## S\n\n- **A**: b\n\n## S\n\n- **C**: d\n'), /duplicate section/);
  assert.throws(() => parseHelp('Intro.\n\n## S\n\n- **A**: b\n- **A**: c\n'), /duplicate item/);
  assert.throws(() => parseHelp('Intro.\n\nSecond paragraph.\n\n## S\n\n- **A**: b\n'), /single paragraph/);
  assert.throws(() => parseHelp('# Title\n\nIntro.\n'), /## Section title/);
  assert.throws(() => parseHelp('Intro.\n\n## S\n\n- **A**: an `unclosed code span\n'), /unclosed/);
});
