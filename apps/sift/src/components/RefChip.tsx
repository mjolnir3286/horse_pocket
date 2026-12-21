import { formatRef, parseReference, type Ref } from '../lib/bible';

/** A tappable scripture reference that opens it in Read. Takes a Ref or reference text ("Gen 5:3"). */
export function RefChip({ refValue, onOpen, short = true }: { refValue: Ref | string; onOpen: (ref: Ref) => void; short?: boolean }) {
  const ref = typeof refValue === 'string' ? parseReference(refValue) : refValue;
  if (!ref) return null;
  const label = formatRef(ref, short);
  return (
    <button type="button" className="ref-chip" onClick={() => onOpen(ref)} aria-label={`Open ${formatRef(ref)}`}>
      {label}
    </button>
  );
}
