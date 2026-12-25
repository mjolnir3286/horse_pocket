import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('lists use shared 0.34.0 (Share and Save file split since 0.33.3), where Share and Save file are split with no inline Save file / Share panel', () => {
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.dependencies['@hp/shared'], 'file:../../packages/shared/published/0.34.0');
  const sheet = readFileSync(new URL('../../../../packages/shared/published/0.34.0/src/ui/components/ListManagerSheet.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(sheet, /useSaveOrShare|chooser\(/);
  assert.match(sheet, /\{ label: 'Save file', icon: FileDown, onSelect: \(\) => saveList\(list\) \}/);
});
