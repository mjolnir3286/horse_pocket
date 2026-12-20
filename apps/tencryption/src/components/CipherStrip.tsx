import { Fragment } from 'react';

interface CipherStripProps {
  cipher: string;
  /** The decoded letter for each character, or null while unknown. Non-letters pass through. */
  decoded: readonly (string | null)[];
  /** Optional wheel number for each character (Vigenère), used to tint the letters. */
  wheels?: readonly number[];
  /** Cipher letter to highlight. */
  selected?: string | null;
  /** Called with the tapped cipher letter and its index in `cipher`. */
  onPick?: (cipherLetter: string, index: number) => void;
  solved?: boolean;
  label: string;
}

/** The intercept as a monospace strip: cipher letters on top, the decoded reading below. */
export function CipherStrip({ cipher, decoded, wheels, selected, onPick, solved, label }: CipherStripProps) {
  const words: { start: number; text: string }[] = [];
  let start = 0;
  cipher.split(' ').forEach((text) => {
    words.push({ start, text });
    start += text.length + 1;
  });
  const reading = decoded.map((c) => c ?? '_').join('');
  return (
    <div className={'cipher-strip' + (solved ? ' is-solved' : '')} role="group" aria-label={label}>
      <p className="visually-hidden">
        Intercept: {cipher}. Reading: {reading}.
      </p>
      <div className="strip-words" aria-hidden="true">
        {words.map((w) => (
          <span className="strip-word" key={w.start}>
            {[...w.text].map((ch, k) => {
              const i = w.start + k;
              const isLetter = ch >= 'A' && ch <= 'Z';
              const wheel = wheels?.[i];
              const cls =
                'strip-cell' +
                (isLetter ? '' : ' is-mark') +
                (selected && ch === selected ? ' is-selected' : '') +
                (wheel !== undefined && wheel >= 0 ? ' wheel-' + (wheel % 4) : '');
              const content = (
                <Fragment>
                  <span className="strip-cipher">{ch}</span>
                  <span className="strip-plain">{isLetter ? (decoded[i] ?? '·') : ch}</span>
                </Fragment>
              );
              return onPick && isLetter ? (
                <button type="button" tabIndex={-1} key={i} className={cls} onClick={() => onPick(ch, i)}>
                  {content}
                </button>
              ) : (
                <span key={i} className={cls}>
                  {content}
                </span>
              );
            })}
          </span>
        ))}
      </div>
    </div>
  );
}
