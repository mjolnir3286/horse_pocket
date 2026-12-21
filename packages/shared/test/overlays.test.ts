import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserSkip, sleep, startBrowser, type Page } from './helpers/chrome.ts';

// Overlay primitives (#404): scroll lock, stacked Back handling, ModalSheet circle X, FullScreenView.

async function setup(): Promise<{ page: Page; stop: () => Promise<void> }> {
  const browser = await startBrowser('test/fixtures-overlays');
  const page = await browser.newPage();
  return { page, stop: () => browser.stop() };
}

const BODY = "({ position: document.body.style.position, overflow: document.body.style.overflow, y: window.scrollY, lockedY: -parseInt(document.body.style.top || '0', 10) || 0 })";
const body = (page: Page) => page.ev<{ position: string; overflow: string; y: number; lockedY: number }>(BODY);
const log = (page: Page) => page.ev<string[]>('window.closedLog');
const noEntry = (page: Page) => page.ev<boolean>('history.state === null || !history.state.hpOverlayId');
const back = async (page: Page) => {
  await page.ev('history.back()');
  await sleep(250);
};

test('useBodyScrollLock locks once, stays locked while nested, and restores scrollY', { skip: browserSkip }, async () => {
  const { page, stop } = await setup();
  try {
    await page.ev('window.scrollTo(0, 600)');
    await sleep(50);
    assert.equal((await body(page)).y, 600);
    await page.ev('window.setH(true, false)');
    await sleep(100);
    let s = await body(page);
    assert.equal(s.position, 'fixed');
    assert.equal(s.overflow, 'hidden');
    assert.equal(s.lockedY, 600);
    await page.ev('window.setH(true, true)');
    await sleep(100);
    await page.ev('window.setH(true, false)');
    await sleep(100);
    s = await body(page);
    assert.equal(s.position, 'fixed', 'outer lock still held');
    await page.ev('window.setH(false, false)');
    await sleep(100);
    s = await body(page);
    assert.equal(s.position, '');
    assert.equal(s.overflow, '');
    assert.equal(s.y, 600, 'scroll position restored');
  } finally {
    await stop();
  }
});

test('useBackToClose: nested overlays close topmost first; UI close removes its entry without closing the one below', { skip: browserSkip }, async () => {
  const { page, stop } = await setup();
  try {
    const len0 = await page.ev<number>('history.length');
    await page.ev('window.setH(true, false)');
    await sleep(100);
    await page.ev('window.rerender()');
    await sleep(100);
    assert.equal(await page.ev<number>('history.length'), len0 + 1, 'one entry, even after re-render (StrictMode)');
    await page.ev('window.setH(true, true)');
    await sleep(100);
    assert.equal(await page.ev<number>('history.length'), len0 + 2);

    await back(page);
    assert.deepEqual(await log(page), ['b']);
    await page.ev('window.setH(true, false)');
    await sleep(150);

    await page.ev('window.setH(true, true)');
    await sleep(100);
    await page.ev('window.closedLog.length = 0; window.setH(true, false)');
    await sleep(300);
    assert.deepEqual(await log(page), [], 'programmatic back did not close a');
    assert.equal(typeof (await page.ev<unknown>('history.state && history.state.hpOverlayId')), 'string', 'a entry is current again');

    await page.ev('window.closedLog.length = 0');
    await back(page);
    assert.deepEqual(await log(page), ['a']);
    await page.ev('window.setH(false, false)');
    await sleep(150);
    assert.equal(await noEntry(page), true);
  } finally {
    await stop();
  }
});

test('ModalSheet: circle X closes; nested confirm closes first on Back; UI close leaves no stray entry', { skip: browserSkip }, async () => {
  const { page, stop } = await setup();
  try {
    await page.ev('window.scrollTo(0, 400)');
    await page.ev('window.setSheet(true)');
    await sleep(150);
    assert.equal(await page.ev<number>("document.querySelectorAll('.sheet-close-x').length"), 1);
    assert.equal(await page.ev<number>("document.querySelectorAll('.sheet-actions').length"), 0);
    assert.equal((await body(page)).position, 'fixed');

    await page.ev('window.setConfirm(true)');
    await sleep(150);
    await back(page);
    assert.deepEqual(await log(page), ['confirm']);
    assert.equal(await page.ev<number>("document.querySelectorAll('.sheet-close-x').length"), 1, 'card still open');

    await page.ev("document.querySelector('.sheet-close-x').click()");
    await sleep(300);
    assert.deepEqual(await log(page), ['confirm', 'sheet']);
    assert.equal(await noEntry(page), true, 'entry removed');
    const s = await body(page);
    assert.equal(s.position, '');
    assert.equal(s.y, 400);
  } finally {
    await stop();
  }
});

test('FullScreenView: icon-only back arrow, pinned footer, Escape and Back close; Help and About use the new layouts', { skip: browserSkip }, async () => {
  const { page, stop } = await setup();
  try {
    await page.ev('window.setFs(true)');
    await sleep(150);
    const arrow = await page.ev<{ label: string; text: string; svg: boolean }>(
      "(() => { const b = document.querySelector('.hp-fs-back'); return { label: b.getAttribute('aria-label'), text: b.textContent.trim(), svg: !!b.querySelector('svg.lucide-arrow-left') }; })()"
    );
    assert.deepEqual(arrow, { label: 'Back', text: '', svg: true });
    assert.equal(await page.ev<string>("document.querySelector('.hp-fs-view').getAttribute('role')"), 'dialog');
    assert.equal(await page.ev<string>("document.querySelector('.hp-fs-title').textContent"), 'Editor');
    assert.equal(await page.ev<boolean>("document.querySelector('.hp-fs-footer').textContent.includes('Save')"), true);
    assert.equal((await body(page)).position, 'fixed');
    await page.ev("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
    await sleep(300);
    assert.deepEqual(await log(page), ['fs']);
    assert.equal(await noEntry(page), true);

    await page.ev('window.closedLog.length = 0; window.setFs(true)');
    await sleep(150);
    await back(page);
    assert.deepEqual(await log(page), ['fs']);
    await sleep(150);
    assert.equal(await page.ev<number>("document.querySelectorAll('.hp-fs-view').length"), 0);

    await page.ev('window.setHelp(true)');
    await sleep(150);
    assert.equal(await page.ev<string>("document.querySelector('.help-sheet .hp-fs-back').getAttribute('aria-label')"), 'Close help');
    assert.equal(await page.ev<boolean>("document.body.textContent.includes('Got it')"), false);
    await page.ev("document.querySelector('.help-sheet .hp-fs-back').click()");
    await sleep(300);

    await page.ev('window.setAbout(true)');
    await sleep(150);
    assert.equal(await page.ev<string>("document.querySelector('.about-sheet .sheet-close-x').getAttribute('aria-label')"), 'Close about');
    assert.equal(await page.ev<number>("document.querySelectorAll('.about-sheet .sheet-actions').length"), 0);
  } finally {
    await stop();
  }
});
