/**
 * Editing helpers for the note form's formatting bar and smart Enter (#336). Pure TypeScript: each takes the
 * note text and the selection, and returns the new text and where the selection should go.
 */

export interface Edit {
  text: string;
  start: number;
  end: number;
}

export type LineFormat = 'check' | 'bullet' | 'number';

interface LineParts {
  indent: string;
  /** The marker including its trailing space, e.g. "- ", "- [ ] ", "2. ". Empty for a plain line. */
  marker: string;
  kind: LineFormat | null;
  number: number;
  body: string;
}

const LINE = /^([ \t]*)(?:(?:([-*+])|(\d{1,9})[.)])([ \t]+)(?:\[([ xX])\](?:([ \t]+)(.*))?)?)?(.*)$/;

function splitLine(line: string): LineParts {
  const m = LINE.exec(line)!;
  const indent = m[1];
  const bullet = m[2] ?? (m[3] !== undefined ? line.slice(indent.length, indent.length + m[3].length + 1) : undefined);
  if (bullet === undefined) return { indent, marker: '', kind: null, number: 1, body: m[8] };
  const markerEnd = indent.length + bullet.length + m[4].length;
  if (m[5] !== undefined) {
    // "- [x] text" or "- [x]"; "- [x]text" is a bullet whose text starts with [x].
    if (m[6] !== undefined || m[7] === undefined || m[7] === '') {
      const end = markerEnd + 3 + (m[6]?.length ?? 0);
      return { indent, marker: line.slice(indent.length, end), kind: 'check', number: 1, body: m[7] ?? '' };
    }
  }
  return {
    indent,
    marker: line.slice(indent.length, markerEnd),
    kind: m[3] !== undefined ? 'number' : 'bullet',
    number: m[3] !== undefined ? Number(m[3]) : 1,
    body: (m[5] !== undefined ? '[' + m[5] + ']' : '') + (m[7] ?? m[8]),
  };
}

const lineStartAt = (text: string, pos: number) => text.lastIndexOf('\n', pos - 1) + 1;
function lineEndAt(text: string, pos: number): number {
  const at = text.indexOf('\n', pos);
  return at === -1 ? text.length : at;
}

/** The [start, end) range of whole lines touched by the selection. */
function lineRange(text: string, start: number, end: number): [number, number] {
  const from = lineStartAt(text, start);
  // A selection ending right at the start of a line doesn't include that line.
  const to = end > start && end === lineStartAt(text, end) ? end - 1 : end;
  return [from, lineEndAt(text, Math.max(to, from))];
}

/**
 * Checklist, bullet or numbered list on the selected lines. If every line already has that format, it is
 * removed instead. A line with another list marker is converted; numbered lines are numbered in order.
 */
export function toggleLineFormat(text: string, start: number, end: number, format: LineFormat): Edit {
  const [from, to] = lineRange(text, start, end);
  const lines = text.slice(from, to).split('\n');
  const parts = lines.map(splitLine);
  const meaningful = parts.filter((p, i) => lines.length === 1 || p.body.trim() !== '' || p.kind !== null || lines[i].trim() !== '');
  const allHave = meaningful.length > 0 && meaningful.every((p) => p.kind === format);
  let n = 1;
  const next = parts.map((p, i) => {
    if (lines.length > 1 && lines[i].trim() === '') return lines[i];
    if (allHave) return p.indent + p.body;
    const marker = format === 'check' ? '- [ ] ' : format === 'bullet' ? '- ' : `${n++}. `;
    return p.indent + marker + p.body;
  });
  const replaced = next.join('\n');
  const out = text.slice(0, from) + replaced + text.slice(to);
  if (start === end) {
    // Keep the cursor on the same character of its line.
    const old = parts[0];
    const cur = next[0] === undefined ? old : splitLine(next[0]);
    const offsetInBody = Math.max(0, start - from - old.indent.length - old.marker.length);
    const pos = from + cur.indent.length + cur.marker.length + Math.min(offsetInBody, cur.body.length);
    return { text: out, start: pos, end: pos };
  }
  return { text: out, start: from, end: from + replaced.length };
}

const INDENT = '  ';

/** Adds two spaces at the start of the current or selected lines. */
export function indentLines(text: string, start: number, end: number): Edit {
  const [from, to] = lineRange(text, start, end);
  const lines = text.slice(from, to).split('\n');
  const next = lines.map((l) => (lines.length > 1 && l.trim() === '' ? l : INDENT + l));
  const added = next.reduce((sum, l, i) => sum + (l.length - lines[i].length), 0);
  const out = text.slice(0, from) + next.join('\n') + text.slice(to);
  if (start === end) {
    const pos = start + (next[0].length - lines[0].length);
    return { text: out, start: pos, end: pos };
  }
  void added;
  return { text: out, start: from, end: from + next.join('\n').length };
}

/** Removes up to two leading spaces, or one leading tab, from the current or selected lines. */
export function outdentLines(text: string, start: number, end: number): Edit {
  const [from, to] = lineRange(text, start, end);
  const lines = text.slice(from, to).split('\n');
  const removed: number[] = lines.map((l) => {
    if (l.startsWith('\t')) return 1;
    if (l.startsWith('  ')) return 2;
    if (l.startsWith(' ')) return 1;
    return 0;
  });
  const next = lines.map((l, i) => l.slice(removed[i]));
  const out = text.slice(0, from) + next.join('\n') + text.slice(to);
  if (start === end) {
    const pos = Math.max(from, start - removed[0]);
    return { text: out, start: pos, end: pos };
  }
  return { text: out, start: from, end: from + next.join('\n').length };
}

/** Wraps the selection in `mark`, or unwraps it if it is already wrapped. With no selection, inserts the marks around the cursor. */
function wrapInline(text: string, start: number, end: number, mark: string): Edit {
  const sel = text.slice(start, end);
  const len = mark.length;
  if (start === end) {
    // Cursor between an empty pair: step out of it.
    if (text.slice(start - len, start) === mark && text.slice(start, start + len) === mark) {
      return { text, start: start + len, end: start + len };
    }
    const out = text.slice(0, start) + mark + mark + text.slice(start);
    return { text: out, start: start + len, end: start + len };
  }
  if (sel.length >= 2 * len && sel.startsWith(mark) && sel.endsWith(mark)) {
    const inner = sel.slice(len, sel.length - len);
    return { text: text.slice(0, start) + inner + text.slice(end), start, end: start + inner.length };
  }
  if (text.slice(start - len, start) === mark && text.slice(end, end + len) === mark) {
    const out = text.slice(0, start - len) + sel + text.slice(end + len);
    return { text: out, start: start - len, end: end - len };
  }
  // Keep leading and trailing spaces outside the marks, so "** bold **" isn't produced.
  const lead = /^\s*/.exec(sel)![0].length;
  const trail = sel.trim() === '' ? 0 : /\s*$/.exec(sel)![0].length;
  if (lead === sel.length) {
    const out = text.slice(0, start) + mark + mark + text.slice(start);
    return { text: out, start: start + len, end: start + len };
  }
  const core = sel.slice(lead, sel.length - trail);
  const out = text.slice(0, start + lead) + mark + core + mark + text.slice(end - trail);
  return { text: out, start: start + lead + len, end: start + lead + len + core.length };
}

/** Bold: wraps the selection in ** **. */
export function toggleBold(text: string, start: number, end: number): Edit {
  return wrapInline(text, start, end, '**');
}

const FENCE = '```';

/**
 * Code: an inline selection is wrapped in backticks; a selection across lines, or a cursor on an empty line,
 * becomes a fenced code block. A cursor on a non-empty line inserts an empty code span.
 */
export function toggleCode(text: string, start: number, end: number): Edit {
  const sel = text.slice(start, end);
  if (sel.includes('\n')) {
    const [from, to] = lineRange(text, start, end);
    const block = text.slice(from, to);
    const before = from > 0 && text[from - 1] !== '\n' ? '' : '';
    void before;
    const wrapped = FENCE + '\n' + block + '\n' + FENCE;
    const out = text.slice(0, from) + wrapped + text.slice(to);
    return { text: out, start: from + FENCE.length + 1, end: from + FENCE.length + 1 + block.length };
  }
  if (start === end) {
    const [from, to] = lineRange(text, start, end);
    if (text.slice(from, to).trim() === '') {
      const out = text.slice(0, from) + FENCE + '\n\n' + FENCE + text.slice(to);
      const pos = from + FENCE.length + 1;
      return { text: out, start: pos, end: pos };
    }
  }
  return wrapInline(text, start, end, '`');
}

/**
 * Smart Enter on a list or checklist line. Returns null when the current line isn't a list item, so the
 * textarea inserts a normal newline. On an empty item, the marker is removed and the list ends.
 */
export function continueListOnEnter(text: string, start: number, end: number): Edit | null {
  if (start !== end) return null;
  const from = lineStartAt(text, start);
  const line = text.slice(from, lineEndAt(text, start));
  const p = splitLine(line);
  if (p.kind === null) return null;
  // Only act when the cursor is after the marker.
  if (start < from + p.indent.length + p.marker.length) return null;
  if (p.body.trim() === '' && start === from + line.length) {
    const out = text.slice(0, from) + text.slice(from + line.length);
    return { text: out, start: from, end: from };
  }
  let marker = p.marker;
  if (p.kind === 'check') marker = p.marker.replace(/\[[xX]\]/, '[ ]');
  if (p.kind === 'number') marker = `${p.number + 1}${marker.includes(')') ? ')' : '.'} `;
  const insert = '\n' + p.indent + marker;
  const out = text.slice(0, start) + insert + text.slice(start);
  const pos = start + insert.length;
  return { text: out, start: pos, end: pos };
}
