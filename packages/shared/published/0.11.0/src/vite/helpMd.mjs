import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Builds an app's in-app Help from a HELP.md file at build time. The output is data only
 * (strings and icon names), never HTML. Kept as plain .mjs so Node can load it from
 * node_modules when it reads vite.config.ts.
 *
 * Format:
 *   One intro paragraph.
 *
 *   ## Section title
 *   - [IconName] **Label**: text
 *   - **Label**: text that can continue
 *     on indented lines
 *
 * Text may use `inline code`. Raw HTML is rejected.
 */

const ITEM_RE = /^- (?:\[([^\]]*)\] )?\*\*([^*]+)\*\*: (\S.*)$/;
const HTML_RE = /<\/?[A-Za-z!?]/;
const CODE_SPAN_RE = /`[^`\n]*`/g;

function fail(line, message) {
  throw new Error(`line ${line}: ${message}`);
}

function checkText(text, line) {
  if (HTML_RE.test(text.replace(CODE_SPAN_RE, ''))) fail(line, 'raw HTML is not allowed. Use plain text and `inline code`.');
  if (text.replace(CODE_SPAN_RE, '').includes('`')) fail(line, 'unclosed `inline code`.');
}

/**
 * @param {string} source HELP.md contents
 * @param {{ icons?: string[] | Record<string, unknown> }} [options] Allowed icon names
 */
export function parseHelp(source, { icons = [] } = {}) {
  const allowed = new Set(Array.isArray(icons) ? icons : Object.keys(icons));
  const lines = source.replace(/\r\n?/g, '\n').split('\n');

  const introLines = [];
  let introStart = 0;
  let introDone = false;
  const sections = [];
  let section = null;
  let item = null;

  const closeItem = () => {
    if (!item) return;
    checkText(item.text, item.line);
    const entry = { label: item.label, text: item.text };
    if (item.icon) entry.icon = item.icon;
    if (section.items.some((other) => other.label === entry.label)) {
      fail(item.line, `duplicate item "${entry.label}" in section "${section.title}".`);
    }
    section.items.push(entry);
    item = null;
  };

  lines.forEach((raw, index) => {
    const n = index + 1;
    const line = raw.trimEnd();

    if (line.trim() === '') {
      closeItem();
      if (!section && introLines.length > 0) introDone = true;
      return;
    }
    if (HTML_RE.test(line.replace(CODE_SPAN_RE, ''))) checkText(line, n);

    if (line.startsWith('#')) {
      const match = /^## (\S.*)$/.exec(line);
      if (!match) fail(n, 'use "## Section title". The app name and a top-level heading are not part of HELP.md.');
      closeItem();
      const title = match[1].trim();
      checkText(title, n);
      if (sections.some((other) => other.title === title)) fail(n, `duplicate section "${title}".`);
      section = { title, items: [], line: n };
      sections.push(section);
      return;
    }

    if (line.startsWith('- ')) {
      if (!section) fail(n, 'items must be under a "## Section title".');
      closeItem();
      const match = ITEM_RE.exec(line);
      if (!match) fail(n, 'an item needs a label: "- **Label**: text" or "- [Icon] **Label**: text".');
      const [, icon, label, text] = match;
      if (icon !== undefined && !allowed.has(icon)) {
        const known = [...allowed].sort().join(', ') || 'none';
        fail(n, `unknown icon "${icon}". Allowed icons: ${known}.`);
      }
      item = { icon, label: label.trim(), text: text.trim(), line: n };
      return;
    }

    if (item && /^\s{2,}\S/.test(raw)) {
      item.text += ` ${line.trim()}`;
      return;
    }

    if (section) fail(n, 'expected an item ("- **Label**: text") or a "## Section title".');
    if (introDone) fail(n, 'the intro must be a single paragraph.');
    if (introLines.length === 0) introStart = n;
    introLines.push(line.trim());
  });
  closeItem();

  if (introLines.length === 0) fail(1, 'add an intro paragraph before the first "## Section title".');
  const intro = introLines.join(' ');
  checkText(intro, introStart);
  if (sections.length === 0) fail(lines.length, 'add at least one "## Section title".');
  for (const s of sections) {
    if (s.items.length === 0) fail(s.line, `section "${s.title}" has no items.`);
  }

  return { intro, sections: sections.map(({ title, items }) => ({ title, items })) };
}

const VIRTUAL_ID = 'virtual:hp-help';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

/**
 * Vite plugin: `import help from 'virtual:hp-help'` gives `{ intro, sections }` parsed from the
 * app's HELP.md. `icons` lists the icon names HELP.md may use. A bad file fails the build.
 */
export function helpMd({ file = 'HELP.md', icons = [] } = {}) {
  let root = process.cwd();
  return {
    name: 'horse-pocket-help-md',
    configResolved(config) {
      root = config.root;
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      const path = resolve(root, file);
      this.addWatchFile(path);
      let data;
      try {
        data = parseHelp(readFileSync(path, 'utf8'), { icons });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.error(`${file}: ${message}`);
      }
      return [
        `export const intro = ${JSON.stringify(data.intro)};`,
        `export const sections = ${JSON.stringify(data.sections)};`,
        'export default { intro, sections };',
        '',
      ].join('\n');
    },
  };
}
