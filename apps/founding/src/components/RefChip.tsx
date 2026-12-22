import { sectionName } from '../lib/catalog';
import type { Ref } from '../lib/library';

/** A link to a place in the library. */
export function RefChip({ to, onOpen }: { to: Ref; onOpen: (ref: Ref) => void }) {
  return (
    <button type="button" className="ref-chip" onClick={() => onOpen(to)}>
      {sectionName(to.docId, to.sectionId)}
    </button>
  );
}
