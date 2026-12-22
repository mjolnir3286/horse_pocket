import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { formatNotices, licenseNotices, packageRootOf } from '../src/vite/licenseNotices.mjs';

test('packageRootOf finds the package folder, scoped or nested, and skips app code', () => {
  assert.equal(packageRootOf('/a/app/node_modules/react/cjs/react.production.js'), '/a/app/node_modules/react');
  assert.equal(packageRootOf('/a/app/node_modules/@scope/pkg/dist/x.js?v=1'), '/a/app/node_modules/@scope/pkg');
  assert.equal(packageRootOf('/a/app/node_modules/x/node_modules/y/i.js'), '/a/app/node_modules/x/node_modules/y');
  assert.equal(packageRootOf('\0/a/app/node_modules/z/i.js'), '/a/app/node_modules/z');
  assert.equal(packageRootOf('/a/app/src/App.tsx'), null);
  assert.equal(packageRootOf('/a/packages/shared/published/0.29.1/src/index.ts'), null);
});

test('licenseNotices writes each bundled package once, with its license text', () => {
  const dir = mkdtempSync(join(tmpdir(), 'hp-lic-'));
  try {
    const pkg = (name: string, license: string, text?: string) => {
      const p = join(dir, 'node_modules', name);
      mkdirSync(p, { recursive: true });
      writeFileSync(join(p, 'package.json'), JSON.stringify({ name, version: '1.2.3', license }));
      if (text) writeFileSync(join(p, 'LICENSE'), text);
    };
    pkg('zeta', 'MIT', 'MIT License\nCopyright (c) Zeta');
    pkg('@s/alpha', 'ISC');
    pkg('copied', 'Apache-2.0', 'Apache License 2.0');
    const plugin = licenseNotices({ appName: 'Shed', extra: ['copied'] });
    plugin.configResolved({ root: dir });
    let emitted: { fileName: string; source: string } | undefined;
    const bundle = {
      'a.js': { type: 'chunk', moduleIds: [join(dir, 'src/App.tsx'), join(dir, 'node_modules/zeta/i.js'), join(dir, 'node_modules/zeta/j.js'), join(dir, 'node_modules/@s/alpha/i.js')] },
      'a.css': { type: 'asset' },
    };
    plugin.generateBundle.call({ emitFile: (f: { fileName: string; source: string }) => (emitted = f), error: (m: string) => { throw new Error(m); } }, {}, bundle);
    assert.equal(emitted?.fileName, 'licenses.txt');
    const text = emitted!.source;
    assert.match(text, /^Third-party software in Shed/);
    assert.ok(text.indexOf('@s/alpha 1.2.3') < text.indexOf('copied 1.2.3') && text.indexOf('copied 1.2.3') < text.indexOf('zeta 1.2.3'), 'sorted');
    assert.equal(text.split('zeta 1.2.3').length, 2, 'once');
    assert.match(text, /Copyright \(c\) Zeta/);
    assert.match(text, /Its license is ISC\./);
    assert.throws(() => licenseNotices({ appName: 'X', extra: ['missing'] }).generateBundle.call({ emitFile() {}, error: (m: string) => { throw new Error(m); } }, {}, {}), /missing is not installed/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('formatNotices with no packages is just the heading', () => {
  assert.match(formatNotices('Wad', []), /^Third-party software in Wad\n/);
});
