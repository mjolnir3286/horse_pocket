import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserSkip, sleep, startBrowser, type Page } from './helpers/chrome.ts';

// Custom lists UI (#444): tap-and-hold, the selection bar, the picker, the manager, and Back.

const count = (page: Page, selector: string) => page.ev<number>(`document.querySelectorAll('${selector}').length`);
const click = async (page: Page, selector: string) => {
  await page.ev(`document.querySelector('${selector}').click()`);
  await sleep(150);
};
const back = async (page: Page) => {
  await page.ev('history.back()');
  await sleep(300);
};
const pointer = (page: Page, selector: string, type: string, x = 0) =>
  page.ev(`document.querySelector('${selector}').dispatchEvent(new PointerEvent('${type}', { bubbles: true, button: 0, pointerType: 'touch', clientX: ${x} }))`);
async function hold(page: Page, selector: string) {
  await pointer(page, selector, 'pointerdown');
  await sleep(600);
  await pointer(page, selector, 'pointerup');
  await click(page, selector);
}
const escape = async (page: Page) => {
  await page.ev("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
  await sleep(300);
};
const overlayEntry = (page: Page) => page.ev<boolean>('!!(history.state && history.state.hpOverlayId)');

async function setup() {
  const browser = await startBrowser('test/fixtures-lists');
  const page = await browser.newPage();
  return { page, stop: () => browser.stop() };
}

test('tap-and-hold selects, taps toggle, and Escape or Back exits', { skip: browserSkip }, async () => {
  const { page, stop } = await setup();
  try {
    assert.equal(await count(page, '.hp-list-select'), 0, 'no list dropdown without lists');
    await click(page, '#a .open');
    assert.equal(await page.ev<number>('window.opened'), 1);

    await pointer(page, '#a', 'pointerdown');
    await pointer(page, '#a', 'pointermove', 40);
    await sleep(600);
    assert.equal(await count(page, '.hp-selection-bar'), 0, 'a scroll is not a hold');

    await hold(page, '#a .open');
    assert.equal(await page.ev<string>("document.querySelector('.hp-selection-count').textContent"), '1 selected');
    assert.equal(await page.ev<number>('window.opened'), 1, 'the click after the hold opens nothing');
    assert.deepEqual(
      await page.ev("[...document.querySelectorAll('.hp-selection-bar button')].map((b) => [b.getAttribute('aria-label'), b.title, b.textContent, !!b.querySelector('svg')])"),
      ['Remove from list', 'Add to list', 'Cancel selection'].map((label) => [label, label, '', true]),
      'icon-only buttons with names'
    );
    await click(page, '.hp-selection-bar [aria-label="Remove from list"]');
    assert.equal(await page.ev<number>('window.removed'), 1);
    await click(page, '#b .open');
    assert.equal(await count(page, '[data-selected]'), 2);
    assert.equal(await page.ev<number>('window.opened'), 1);
    await escape(page);
    assert.equal(await count(page, '.hp-selection-bar'), 0);
    assert.equal(await overlayEntry(page), false);

    await hold(page, '#a');
    await back(page);
    assert.equal(await count(page, '.hp-selection-bar'), 0);

    await hold(page, '#a');
    await click(page, '#a');
    assert.equal(await count(page, '.hp-selection-bar'), 0, 'unselecting the last item exits');
  } finally {
    await stop();
  }
});

test('picker: new list is checked, Done closes picker and selection, and no dead Back is left', { skip: browserSkip }, async () => {
  const { page, stop } = await setup();
  try {
    await page.ev("history.pushState({ tab: 'base' }, '')");
    await page.ev("history.pushState({ tab: 'two' }, '')");
    await hold(page, '#a');
    await click(page, '.hp-selection-bar .primary-btn');
    await escape(page);
    assert.equal(await count(page, '.hp-list-picker'), 0);
    assert.equal(await count(page, '.hp-selection-bar'), 1, 'Escape closes only the picker');

    await click(page, '.hp-selection-bar .primary-btn');
    await page.ev(`(() => { const i = document.querySelector('.hp-list-picker .hp-input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Sci-fi'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await click(page, '.hp-list-picker .hp-item-manager-add-btn');
    assert.equal(await count(page, '.hp-list-picker input:checked'), 1);
    await click(page, '.hp-list-picker .hp-form-actions .primary-btn');
    await sleep(300);
    assert.equal(await count(page, '.hp-list-picker'), 0);
    assert.equal(await count(page, '.hp-selection-bar'), 0);
    assert.deepEqual(await page.ev('window.lists.map((l) => [l.name, l.itemIds])'), [['Sci-fi', ['a']]]);
    assert.deepEqual(await page.ev("[...document.querySelectorAll('.hp-list-select option')].map((o) => o.textContent)"), ['Everything', 'Sci-fi']);
    assert.equal(await page.ev<string>('history.state.tab'), 'two');
    assert.equal(await overlayEntry(page), false);
    await back(page);
    assert.equal(await page.ev<string>('history.state.tab'), 'base', 'one Back moves one step');
  } finally {
    await stop();
  }
});

test('manager: delete asks first and keeps items; a shared file imports; a wrong file says why', { skip: browserSkip }, async () => {
  const { page, stop } = await setup();
  try {
    await page.ev('window.setManager(true)');
    await sleep(150);
    const send = async (app: string) => {
      await page.ev(`(() => { const d = new DataTransfer(); d.items.add(new File([JSON.stringify({ kind: 'hp-list', version: 1, app: '${app}', listType: 'demo', list: { name: 'Shared', items: ['z'] } })], 'l.json')); const i = document.querySelector('.hp-list-manager input[type=file]'); i.files = d.files; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await sleep(200);
      return page.ev<string>("document.querySelector('.hp-list-manager-tools').textContent");
    };
    assert.match(await send('other'), /This file isn’t a list for Demo\./);
    assert.equal(await count(page, '.hp-item-manager-row'), 0);
    assert.match(await send('demo'), /Imported “Shared”\./);
    assert.equal(await count(page, '.hp-item-manager-row'), 1);
    assert.equal(await count(page, '.hp-list-manager-row input'), 0, 'names are not always editable');
    assert.equal(await count(page, '.hp-item-manager-count'), 0, 'no item count');
    const menu = async (label: string) => {
      await click(page, '.hp-list-manager-row .hp-action-menu-trigger');
      await click(page, `.hp-action-menu [role="menuitem"]`);
      void label;
    };
    void menu;
    await click(page, '.hp-list-manager-row .hp-action-menu-trigger');
  assert.deepEqual(await page.ev("[...document.querySelectorAll('.hp-action-menu [role=menuitem]')].map((b) => b.textContent)"), ['Rename', 'Share', 'Save file', 'Delete']);
    await page.ev("[...document.querySelectorAll('.hp-action-menu [role=menuitem]')].find((b) => b.textContent === 'Delete').click()");
    await sleep(150);
    assert.equal(await count(page, '.hp-confirm-bar'), 1);
    await escape(page);
    assert.equal(await count(page, '.hp-item-manager-row'), 1, 'Escape cancels only the confirm bar');
    await click(page, '.hp-list-manager-row .hp-action-menu-trigger');
    await page.ev("[...document.querySelectorAll('.hp-action-menu [role=menuitem]')].find((b) => b.textContent === 'Delete').click()");
    await sleep(150);
    await click(page, '.hp-confirm-ok');
    assert.equal(await count(page, '.hp-item-manager-row'), 0);
    assert.equal(await count(page, '.hp-list-manager'), 1);
  } finally {
    await stop();
  }
});

test('lists rows: ⋮ menu renames, tapping a name opens the list full screen, Back returns to Lists', { skip: browserSkip }, async () => {
  const { page, stop } = await setup();
  const pick = async (label: string) => {
    await click(page, '.hp-list-manager-row .hp-action-menu-trigger');
    await page.ev("[...document.querySelectorAll('.hp-action-menu [role=menuitem]')].find((b) => b.textContent === '" + label + "').click()");
    await sleep(200);
  };
  const type = async (selector: string, value: string) => {
    await page.ev("(() => { const i = document.querySelector('" + selector + "'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, " + JSON.stringify(value) + "); i.dispatchEvent(new Event('input', { bubbles: true })); })()");
    await sleep(100);
  };
  const add = async (name: string) => {
    await type('.hp-list-manager .hp-item-manager-add input', name);
    await click(page, '.hp-list-manager .hp-item-manager-add-btn');
  };
  try {
    await page.ev('window.setManager(true)');
    await sleep(150);
    await add('Sci-fi');
    await add('Drama');
    assert.equal(await count(page, '.hp-list-manager-row'), 2);
    await pick('Rename');
    assert.equal(await count(page, '.hp-list-manager-row .hp-list-rename input'), 1);
    await type('.hp-list-rename input', 'drama');
    assert.equal(await page.ev<boolean>("document.querySelector('.hp-list-rename [aria-label=\"Save name\"]').disabled"), true, 'duplicate names cannot be saved');
    await type('.hp-list-rename input', 'Comedy');
    await click(page, '.hp-list-rename [aria-label="Save name"]');
    assert.deepEqual(await page.ev('window.lists.map((l) => l.name)'), ['Comedy', 'Drama']);
    await pick('Rename');
    await escape(page);
    assert.equal(await count(page, '.hp-list-rename'), 0);
    assert.equal(await count(page, '.hp-list-manager'), 1, 'Escape cancels only the rename');

    await click(page, '.hp-list-manager-row .hp-list-manager-open');
    assert.equal(await count(page, '.hp-list-detail'), 1);
    assert.equal(await page.ev<string>("document.querySelector('.hp-list-detail-title').textContent"), 'Comedy');
    assert.deepEqual(
      await page.ev("[...document.querySelectorAll('.hp-list-detail-actions button')].map((b) => b.getAttribute('aria-label'))"),
      ['Rename list', 'Share list', 'Save list file', 'Close']
    );
    await click(page, '.hp-list-detail [aria-label="Rename list"]');
    await type('.hp-list-detail .hp-list-rename input', 'Funny');
    await click(page, '.hp-list-detail [aria-label="Save name"]');
    assert.equal(await page.ev<string>("document.querySelector('.hp-list-detail-title').textContent"), 'Funny');
    await back(page);
    await sleep(200);
    assert.equal(await count(page, '.hp-list-detail'), 0, 'Back closes the list view');
    assert.equal(await count(page, '.hp-list-manager'), 1, 'and returns to Lists');
    await click(page, '.hp-list-manager-row .hp-list-manager-open');
    await click(page, '.hp-list-detail [aria-label="Close"]');
    await sleep(300);
    assert.equal(await count(page, '.hp-list-detail'), 0);
    assert.equal(await count(page, '.hp-list-manager'), 1);
    await back(page);
    await sleep(200);
    assert.equal(await count(page, '.hp-list-manager'), 0, 'next Back closes Lists');
  } finally {
    await stop();
  }
});
