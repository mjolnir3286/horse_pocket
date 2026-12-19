import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { installInstructions } from '../src/ui/hooks/useInstallPrompt.ts';

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('install instructions name the menu item, with no "tap" or "click" (#172)', () => {
  assert.equal(installInstructions('Shed from Horse Pocket', true), 'To install Shed from Horse Pocket: use Share, then “Add to Home Screen”.');
  assert.equal(
    installInstructions('Shed from Horse Pocket', false),
    'To install Shed from Horse Pocket: open your browser menu and choose “Install app” or “Add to Home screen”.',
  );
  for (const ios of [true, false]) assert.doesNotMatch(installInstructions('Couch', ios), /\b(tap|click)\b/i);
});

test('shared user-facing storage and camera messages do not say "browser" or "this site" (#172)', () => {
  const files = [
    'ui/components/LegalNotice.tsx',
    'ui/components/StartupScreen.tsx',
    'ui/components/SaveFailureBanner.tsx',
    'ui/components/CameraScanner.tsx',
    'ui/barcodePreset.ts',
    'core/appDatabase.ts',
  ];
  for (const file of files) {
    const code = read(file)
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
      .join('\n');
    assert.doesNotMatch(code, /browser|this site/i, file);
  }
});

test('the About sheet does not show the shared library version (#175 item 7)', () => {
  assert.doesNotMatch(read('ui/components/AboutSheet.tsx'), /SHARED_VERSION/);
});

test('shared About, LegalNotice, HelpSheet, and SideMenu carry the settled wording (#240, #214)', () => {
  assert.match(
    read('ui/components/AboutSheet.tsx'),
    /These apps are in active development and may contain bugs or be changed or removed without warning. Back up your data regularly./,
  );
  const legal = read('ui/components/LegalNotice.tsx');
  assert.match(legal, /This app is in active development. By using this app, you agree to the Horse Pocket/);
  assert.doesNotMatch(legal, /LEGAL_PAGES/);
  assert.match(read('ui/components/HelpSheet.tsx'), /Expand the sections below for help with how to use this app./);
  const menu = read('ui/components/SideMenu.tsx');
  assert.match(
    menu,
    /Data you enter while using this app is saved on your device only. Clearing browser data erases it. Export a backup to keep or share your data between devices./,
  );
  assert.match(menu, /This app uses approximately \{formatStorageSize\(appBytes\)\}\./);
  assert.doesNotMatch(menu, /All Horse Pocket apps together/);
});
