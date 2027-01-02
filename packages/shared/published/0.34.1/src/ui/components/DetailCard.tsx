import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export interface DetailSectionProps {
  /** Small icon before the title. */
  icon?: ReactNode;
  title: string;
  /** Shown as a badge after the title. */
  count: number;
  /** Compact icon action on the header line, such as `<SectionHeadAction>`. */
  action?: ReactNode;
  /** Open at first. Defaults to closed, like the Help sections. */
  defaultOpen?: boolean;
  children: ReactNode;
}

/**
 * One collapsible section of a detail card (0.32.0), from Stable's person card: starts closed, with an
 * icon, the title, a count, and a chevron. An optional icon-only action sits on the header line and
 * doesn't open or close the section.
 */
export function DetailSection({ icon, title, count, action, defaultOpen = false, children }: DetailSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className="help-section hp-detail-section">
      <div className="hp-detail-section-head">
        <button
          type="button"
          className="help-section-toggle hp-detail-section-toggle"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="hp-detail-section-title">
            {icon && (
              <span className="hp-detail-section-icon" aria-hidden="true">
                {icon}
              </span>
            )}
            {title}
            <span className="hp-detail-count" aria-label={count + ' ' + (count === 1 ? 'item' : 'items')}>
              {count}
            </span>
          </span>
          <ChevronDown size={18} className={'help-chevron' + (open ? ' is-open' : '')} aria-hidden="true" />
        </button>
        {action}
      </div>
      <div id={bodyId} role="region" hidden={!open} className="help-section-body hp-detail-section-body">
        {children}
      </div>
    </section>
  );
}

/** Stacks a card's `DetailSection`s. */
export function DetailSections({ children }: { children: ReactNode }) {
  return <div className="hp-detail-sections">{children}</div>;
}

/** A label and value line inside a `DetailSection`. */
export function DetailRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="hp-detail-row">
      <span className="hp-detail-label">{label}</span>
      <span className="hp-detail-value">{children}</span>
    </div>
  );
}

/** The compact icon button on a section's header line. Doesn't open or close the section. */
export function SectionHeadAction({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      className="ghost-btn icon-btn hp-section-head-action"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {icon}
    </button>
  );
}
