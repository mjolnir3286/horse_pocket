import { Fragment, type ReactNode } from 'react';
import { parseMarkdown, type Block, type Inline, type ListBlock } from '../lib/markdown';

interface MarkdownProps {
  text: string;
  /** Called with the source line of a checklist item when its checkbox is tapped. Without it, boxes are read-only. */
  onToggleCheck?: (line: number) => void;
}

function renderInline(nodes: Inline[], keyPrefix = ''): ReactNode[] {
  return nodes.map((n, i) => {
    const key = `${keyPrefix}${i}`;
    switch (n.kind) {
      case 'text':
        return <Fragment key={key}>{n.text}</Fragment>;
      case 'code':
        return <code key={key}>{n.text}</code>;
      case 'strong':
        return <strong key={key}>{renderInline(n.children)}</strong>;
      case 'em':
        return <em key={key}>{renderInline(n.children)}</em>;
      case 'strike':
        return <s key={key}>{renderInline(n.children)}</s>;
      case 'break':
        return <br key={key} />;
    }
  });
}

function renderList(list: ListBlock, onToggle: MarkdownProps['onToggleCheck'], key: string): ReactNode {
  const items = list.items.map((item, i) => {
    const children = item.children.map((child, j) => renderList(child, onToggle, `${key}-${i}-${j}`));
    if (item.checked !== undefined) {
      const checked = item.checked;
      return (
        <li key={i} className={checked ? 'md-task is-checked' : 'md-task'}>
          <label
            className="md-task-label"
            onClick={(e) => {
              // Inside anything clickable, a checkbox tap only toggles the box.
              e.stopPropagation();
            }}
          >
            <input
              type="checkbox"
              checked={checked}
              disabled={!onToggle}
              onChange={() => onToggle?.(item.line)}
            />
            <span className="md-task-text">{renderInline(item.inlines)}</span>
          </label>
          {children}
        </li>
      );
    }
    return (
      <li key={i}>
        {renderInline(item.inlines)}
        {children}
      </li>
    );
  });
  if (list.ordered) {
    return (
      <ol key={key} start={list.start !== 1 ? list.start : undefined} className={list.checklist ? 'md-checklist' : undefined}>
        {items}
      </ol>
    );
  }
  return (
    <ul key={key} className={list.checklist ? 'md-checklist' : undefined}>
      {items}
    </ul>
  );
}

function renderBlock(block: Block, onToggle: MarkdownProps['onToggleCheck'], key: number): ReactNode {
  switch (block.kind) {
    case 'heading': {
      const Tag = block.level === 1 ? 'h3' : block.level === 2 ? 'h4' : 'h5';
      return (
        <Tag key={key} className={`md-h md-h${block.level}`}>
          {renderInline(block.inlines)}
        </Tag>
      );
    }
    case 'paragraph':
      return (
        <p key={key}>
          {block.lines.map((line, i) => (
            <Fragment key={i}>
              {i > 0 && <br />}
              {renderInline(line)}
            </Fragment>
          ))}
        </p>
      );
    case 'code':
      return (
        <pre key={key} className="md-code">
          <code>{block.text}</code>
        </pre>
      );
    case 'list':
      return renderList(block, onToggle, String(key));
  }
}

/**
 * A note's Markdown, rendered as React elements (#336). Note text is only ever placed as text, never as HTML,
 * and raw HTML tags show as typed.
 */
export function Markdown({ text, onToggleCheck }: MarkdownProps) {
  const blocks = parseMarkdown(text);
  return <div className="md">{blocks.map((b, i) => renderBlock(b, onToggleCheck, i))}</div>;
}
