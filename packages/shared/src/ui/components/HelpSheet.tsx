import { useEffect, useId, useState, type ReactNode, type RefObject } from 'react';
import { ChevronDown } from 'lucide-react';
import { ModalSheet } from './ModalSheet.tsx';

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
  intro: ReactNode;
  sections: HelpSection[];
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/** Help dialog: an accordion where one section is open at a time. */
export function HelpSheet({ open, onClose, appName, intro, sections, restoreFocusRef }: HelpSheetProps) {
  const baseId = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  useEffect(() => {
    if (open) setOpenIndex(null);
  }, [open]);

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      kicker="Help"
      title={appName}
      closeLabel="Close help"
      intro={intro}
      className="help-sheet"
      restoreFocusRef={restoreFocusRef}
      closeButtonText="Got it"
    >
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
    </ModalSheet>
  );
}
