import { Fragment, type ReactNode, type RefObject } from 'react';
import { LEGAL_PAGES, LEGAL_PAGE_LABELS, legalPageUrl } from '../../core/legal.ts';
import { ModalSheet } from './ModalSheet.tsx';

export interface AboutCredit {
  text: string;
  url: string;
}

export interface AboutSheetProps {
  open: boolean;
  onClose: () => void;
  appName: string;
  description: ReactNode;
  portalName: string;
  portalUrl: string;
  makerName: string;
  makerUrl: string;
  /** Short, generic line about how the app was made. */
  builtWith?: string;
  devNotice?: ReactNode;
  credits?: AboutCredit[];
  /** Extra fine print under the credits, such as a formula source. */
  creditsNote?: ReactNode;
  disclaimer?: ReactNode;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

export const DEFAULT_BUILT_WITH = 'Built with help from AI tools.';
export const DEFAULT_DEV_NOTICE =
  'These apps are in active development and may contain bugs or be changed or removed without warning. Back up your data regularly.';

/** About dialog, including the legal links (relative to `portalUrl`) and the shared library version. */
export function AboutSheet({
  open,
  onClose,
  appName,
  description,
  portalName,
  portalUrl,
  makerName,
  makerUrl,
  builtWith = DEFAULT_BUILT_WITH,
  devNotice = DEFAULT_DEV_NOTICE,
  credits = [],
  creditsNote,
  disclaimer,
  restoreFocusRef,
}: AboutSheetProps) {
  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      kicker={
        <>
          About • {' '}
          <a href={portalUrl} className="portal-link">
            {portalName}
          </a>
        </>
      }
      title={appName}
      closeLabel="Close about"
      intro={description}
      className="about-sheet"
      restoreFocusRef={restoreFocusRef}
      dismissStyle="x"
    >
      <p className="about-made-by">
        Made by{' '}
        <a href={makerUrl} target="_blank" rel="noopener noreferrer">
          {makerName}
        </a>
      </p>
      <p className="about-built-with">{builtWith}</p>
      {devNotice ? <p className="about-fineprint">{devNotice}</p> : null}
      {credits.length > 0 || creditsNote ? (
        <p className="about-fineprint">
          {credits.map((c, i) => (
            <Fragment key={c.url}>
              {i > 0 && ' · '}
              <a href={c.url} target="_blank" rel="noopener noreferrer">
                {c.text}
              </a>
            </Fragment>
          ))}
          {credits.length > 0 && creditsNote ? <br /> : null}
          {creditsNote}
        </p>
      ) : null}
      <p className="about-fineprint">
        {LEGAL_PAGES.map((page, i) => (
          <Fragment key={page}>
            {i > 0 && ' · '}
            <a href={legalPageUrl(page, portalUrl)}>{LEGAL_PAGE_LABELS[page]}</a>
          </Fragment>
        ))}
      </p>
      {disclaimer ? <p className="about-disclaimer">{disclaimer}</p> : null}
    </ModalSheet>
  );
}
