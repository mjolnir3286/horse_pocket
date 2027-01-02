import { useEffect, useId, useState, type ReactNode, type RefObject } from 'react';
import { ChevronDown } from 'lucide-react';
import { FullScreenView } from './FullScreenView.tsx';

export const DEFAULT_HELP_INTRO = 'Expand the sections below for help with how to use this app.';

const DISCUSSIONS_CATEGORY_BASE = 'https://github.com/mjolnir3286/horse_pocket/discussions/categories/';

/** URL of an app's GitHub Discussions category. */
export function discussionsCategoryUrl(appId: string): string {
  return `${DISCUSSIONS_CATEGORY_BASE}${appId}`;
}

export interface HelpItem {
  label: string;
  text: ReactNode;
  icon?: ReactNode;
}

export interface HelpSection {
  title: string;
  items: HelpItem[];
}

export interface HelpSheetProps {
  open: boolean;
  onClose: () => void;
  appName: string;
  intro?: ReactNode;
  /** Optional link to this app's GitHub Discussions category, shown under the intro. */
  discussionsUrl?: string;
  sections: HelpSection[];
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/** Help: a full-screen view with a pinned top-left back arrow and an accordion where one section is open at a time (#404). */
export function HelpSheet({
  open,
  onClose,
  appName,
  intro = DEFAULT_HELP_INTRO,
  discussionsUrl,
  sections,
  restoreFocusRef,
}: HelpSheetProps) {
  const baseId = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  useEffect(() => {
    if (open) setOpenIndex(null);
  }, [open]);

  const introContent = discussionsUrl ? (
    <>
      {intro}
      <br />
      <a href={discussionsUrl} target="_blank" rel="noopener noreferrer">
        GitHub Discussions
      </a>
    </>
  ) : (
    intro
  );

  return (
    <FullScreenView
      open={open}
      onClose={onClose}
      kicker="Help"
      title={appName}
      backLabel="Close help"
      className="help-sheet"
      restoreFocusRef={restoreFocusRef}
    >
      {introContent ? <p className="sheet-intro">{introContent}</p> : null}
      <div className="help-accordion">
        {sections.map((section, i) => {
          const expanded = openIndex === i;
          const bodyId = `${baseId}-s${i}`;
          return (
            <section className="help-section" key={section.title}>
              <button
                type="button"
                className="help-section-toggle"
                aria-expanded={expanded}
                aria-controls={bodyId}
                onClick={() => setOpenIndex(expanded ? null : i)}
              >
                <span>{section.title}</span>
                <ChevronDown size={18} className={`help-chevron${expanded ? ' is-open' : ''}`} aria-hidden="true" />
              </button>
              <div id={bodyId} role="region" hidden={!expanded} className="help-section-body">
                <ul className="help-list">
                  {section.items.map((item) => (
                    <li key={item.label}>
                      {item.icon ? (
                        <span className="help-icon" aria-hidden="true">
                          {item.icon}
                        </span>
                      ) : null}
                      <div>
                        <strong>{item.label}</strong>
                        <p>{item.text}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>
    </FullScreenView>
  );
}
