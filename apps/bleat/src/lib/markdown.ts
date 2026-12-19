/**
 * Bleat's small Markdown for notes (#336). Note bodies stay plain text; this only reads them.
 * Pure TypeScript, no dependencies: it produces a tree of plain data that the renderer turns into React
 * elements, so note text is never treated as HTML. Also holds the checkbox toggle used by the note view.
 */

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'strong'; children: Inline[] }
  | { kind: 'em'; children: Inline[] }
  | { kind: 'strike'; children: Inline[] }
  | { kind: 'break' };

export interface ListItem {
  inlines: Inline[];
  /** Only on checklist items. */
  checked?: boolean;
  /** Index of the item's line in the note text, for toggling its checkbox. */
  line: number;
  children: ListBlock[];
}

export interface ListBlock {
  kind: 'list';
  ordered: boolean;
  /** First number of an ordered list. */
  start: number;
  checklist: boolean;
  items: ListItem[];
}

export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3; inlines: Inline[] }
  | { kind: 'paragraph'; lines: Inline[][] }
  | { kind: 'code'; text: string }
  | ListBlock;

/** A list marker at the start of a line: indent, bullet or number, optional checkbox, and the item text. */
const LIST_LINE = /^([ \t]*)(?:([-*+])|(\d{1,9})[.)])(?:[ \t]+(?:\[([ xX])\](?:[ \t]+(.*))?)?[ \t]*(.*))?$/;
const HEADING_LINE = /^ {0,3}(#{1,3})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const FENCE_LINE = /^ {0,3}(`{3,}|~{3,})[^`~]*$/;

export interface ListMarker {
  indent: number;
  ordered: boolean;
  number: number;
  /** null when the item isn't a checklist item. */
  checked: boolean | null;
  text: string;
}

/** Indent width in columns, a tab counting as 2. */
export function indentWidth(indent: string): number {
  let width = 0;
  for (const ch of indent) width += ch === '\t' ? 2 : 1;
  return width;
}

export function parseListLine(line: string): ListMarker | null {
  const m = LIST_LINE.exec(line);
  if (!m) return null;
  // "- " alone is an empty item; a bare "-" with nothing after it isn't a list.
  if (m[6] === undefined && m[4] === undefined && !/[ \t]/.test(line.slice(m[1].length + (m[2] ?? m[3] ?? '').length + (m[3] ? 1 : 0)))) return null;
  const box = m[4];
  const text = box !== undefined ? (m[5] ?? '') : (m[6] ?? '');
  return {
    indent: indentWidth(m[1]),
    ordered: m[3] !== undefined,
    number: m[3] !== undefined ? Number(m[3]) : 1,
    checked: box !== undefined ? box.toLowerCase() === 'x' : null,
    text,
  };
}

const isBlank = (line: string) => line.trim() === '';

/** Splits note text into blocks. */
export function parseMarkdown(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i++;
      continue;
    }
    const fence = FENCE_LINE.exec(line);
    if (fence) {
      const marker = fence[1][0];
      const close = new RegExp('^ {0,3}' + marker + '{' + fence[1].length + ',}[ \\t]*$');
      const body: string[] = [];
      i++;
      while (i < lines.length && !close.test(lines[i])) {
        body.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // closing fence
      blocks.push({ kind: 'code', text: body.join('\n') });
      continue;
    }
    const heading = HEADING_LINE.exec(line);
    if (heading) {
      blocks.push({ kind: 'heading', level: heading[1].length as 1 | 2 | 3, inlines: parseInline(heading[2]) });
      i++;
      continue;
    }
    if (parseListLine(line)) {
      const [list, next] = parseList(lines, i);
      blocks.push(list);
      i = next;
      continue;
    }
    // Paragraph: lines until a blank line or the start of another block. Single line breaks are kept.
    const para: Inline[][] = [];
    while (
      i < lines.length &&
      !isBlank(lines[i]) &&
      !FENCE_LINE.test(lines[i]) &&
      !HEADING_LINE.test(lines[i]) &&
      !parseListLine(lines[i])
    ) {
      para.push(parseInline(lines[i]));
      i++;
    }
    blocks.push({ kind: 'paragraph', lines: para });
  }
  return blocks;
}

function sameKind(marker: ListMarker, list: ListBlock): boolean {
  return marker.ordered === list.ordered;
}

/**
 * Reads a list starting at line `from`. Returns the list and the index of the first line after it.
 */
function parseList(lines: string[], from: number): [ListBlock, number] {
  const first = parseListLine(lines[from])!;
  const baseIndent = first.indent;
  const list: ListBlock = { kind: 'list', ordered: first.ordered, start: first.number, checklist: first.checked !== null, items: [] };
  let i = from;
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      // A blank line ends the list unless the next line continues it.
      let j = i + 1;
      while (j < lines.length && isBlank(lines[j])) j++;
      const nextMarker = j < lines.length ? parseListLine(lines[j]) : null;
      if (nextMarker && (nextMarker.indent >= baseIndent + 2 || (nextMarker.indent >= baseIndent - 1 && sameKind(nextMarker, list)))) {
        i = j;
        continue;
      }
      break;
    }
    const marker = parseListLine(line);
    if (marker) {
      if (i !== from && marker.indent <= baseIndent + 1 && (marker.indent < baseIndent - 1 || !sameKind(marker, list))) break;
      if (i !== from && marker.indent < baseIndent - 1) break;
      if (marker.indent >= baseIndent + 2 && list.items.length > 0) {
        const [child, next] = parseList(lines, i);
        list.items[list.items.length - 1].children.push(child);
        i = next;
        continue;
      }
      const item: ListItem = { inlines: parseInline(marker.text), line: i, children: [] };
      if (marker.checked !== null) item.checked = marker.checked;
      list.items.push(item);
      if (marker.checked !== null) list.checklist = true;
      i++;
      continue;
    }
    // An indented plain line continues the item above it.
    if (
      list.items.length > 0 &&
      indentWidth(/^[ \t]*/.exec(line)![0]) >= baseIndent + 2 &&
      !HEADING_LINE.test(line) &&
      !FENCE_LINE.test(line)
    ) {
      list.items[list.items.length - 1].inlines.push({ kind: 'break' }, ...parseInline(line.trim()));
      i++;
      continue;
    }
    break;
  }
  return [list, i];
}

/** Finds the closing run of `delim` after `from`, skipping escaped ones and empty spans. */
function findClose(text: string, from: number, delim: string): number {
  let i = from;
  while (i < text.length) {
    const at = text.indexOf(delim, i);
    if (at === -1) return -1;
    if (text[at - 1] === '\\' || at === from) {
      i = at + delim.length;
      continue;
    }
    return at;
  }
  return -1;
}

const isSpace = (ch: string | undefined) => ch === undefined || /\s/.test(ch);
const isWord = (ch: string | undefined) => ch !== undefined && /[\p{L}\p{N}]/u.test(ch);

/** Inline Markdown: code spans, bold, italic, strikethrough, and backslash escapes. Unmatched markers stay text. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let plain = '';
  const flush = () => {
    if (plain) out.push({ kind: 'text', text: plain });
    plain = '';
  };
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\' && i + 1 < text.length && /[\\`*_{}[\]()#+\-.!~>]/.test(text[i + 1])) {
      plain += text[i + 1];
      i += 2;
      continue;
    }
    if (ch === '`') {
      const close = text.indexOf('`', i + 1);
      if (close > i + 1) {
        flush();
        out.push({ kind: 'code', text: text.slice(i + 1, close) });
        i = close + 1;
        continue;
      }
    }
    if (text.startsWith('**', i) && !isSpace(text[i + 2])) {
      const close = findClose(text, i + 2, '**');
      if (close !== -1 && !isSpace(text[close - 1])) {
        flush();
        out.push({ kind: 'strong', children: parseInline(text.slice(i + 2, close)) });
        i = close + 2;
        continue;
      }
    }
    if (text.startsWith('~~', i) && !isSpace(text[i + 2])) {
      const close = findClose(text, i + 2, '~~');
      if (close !== -1 && !isSpace(text[close - 1])) {
        flush();
        out.push({ kind: 'strike', children: parseInline(text.slice(i + 2, close)) });
        i = close + 2;
        continue;
      }
    }
    if (ch === '*' && text[i + 1] !== '*' && !isSpace(text[i + 1]) && !isWord(text[i - 1])) {
      let close = -1;
      for (let j = i + 2; j < text.length; j++) {
        if (text[j] === '*' && text[j - 1] !== '\\' && text[j - 1] !== '*' && !isSpace(text[j - 1]) && !isWord(text[j + 1])) {
          close = j;
          break;
        }
      }
      if (close !== -1) {
        flush();
        out.push({ kind: 'em', children: parseInline(text.slice(i + 1, close)) });
        i = close + 1;
        continue;
      }
    }
    plain += ch;
    i++;
  }
  flush();
  return out;
}

const CHECK_LINE = /^([ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+\[)([ xX])(\])/;

/**
 * Checks or unchecks the checklist item on line `line` (0-based) of the note text.
 * Returns the text unchanged if that line isn't a checklist item.
 */
export function toggleChecklistLine(text: string, line: number): string {
  const lines = text.split('\n');
  const target = lines[line];
  if (target === undefined) return text;
  const m = CHECK_LINE.exec(target);
  if (!m) return text;
  lines[line] = m[1] + (m[2] === ' ' ? 'x' : ' ') + m[3] + target.slice(m[0].length);
  return lines.join('\n');
}

/** Plain text of a note without Markdown markers, for the one-line preview in the note list. */
export function plainText(text: string): string {
  const strip = (inlines: Inline[]): string =>
    inlines
      .map((n) => {
        if (n.kind === 'text' || n.kind === 'code') return n.text;
        if (n.kind === 'break') return ' ';
        return strip(n.children);
      })
      .join('');
  const out: string[] = [];
  const walk = (blocks: Block[]) => {
    for (const b of blocks) {
      if (b.kind === 'code') out.push(b.text);
      else if (b.kind === 'list') {
        for (const item of b.items) {
          out.push(strip(item.inlines));
          walk(item.children);
        }
      } else if (b.kind === 'paragraph') out.push(...b.lines.map(strip));
      else out.push(strip(b.inlines));
    }
  };
  walk(parseMarkdown(text));
  return out.join('\n');
}

/**
 * The title shown for a note: the user's title, else its first line without Markdown markers, else "Untitled".
 */
export function displayTitle(note: { title: string; text: string }): string {
  if (note.title.trim()) return note.title.trim();
  const line = note.text.split('\n').find((l) => l.trim() !== '') ?? '';
  return plainText(line).replace(/\s+/g, ' ').trim() || 'Untitled';
}
