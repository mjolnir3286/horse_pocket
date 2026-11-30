#!/usr/bin/env node
/**
 * Copy the current packages/shared source into published/<version>/,
 * so apps can pin a frozen release with a file: dependency.
 *
 * Usage: node scripts/snapshot.mjs [--force]
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const versionFile = readFileSync(join(root, 'src/version.ts'), 'utf8');
if (!versionFile.includes(`'${version}'`) && !versionFile.includes(`"${version}"`)) {
  console.error(`src/version.ts does not match package.json version ${version}`);
  process.exit(1);
}

const dest = join(root, 'published', version);
const force = process.argv.includes('--force');
if (existsSync(dest) && !force) {
  console.error(`${dest} already exists. Pass --force to overwrite a broken snapshot.`);
  process.exit(1);
}

if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });

const snapshotPkg = {
  name: pkg.name,
  version: pkg.version,
  private: true,
  license: pkg.license ?? 'MIT',
  type: 'module',
  exports: pkg.exports,
  sideEffects: pkg.sideEffects,
  peerDependencies: pkg.peerDependencies,
  files: ['src'],
};
writeFileSync(join(dest, 'package.json'), `${JSON.stringify(snapshotPkg, null, 2)}\n`);
cpSync(join(root, 'src'), join(dest, 'src'), { recursive: true });
console.log(`Wrote packages/shared/published/${version}`);
