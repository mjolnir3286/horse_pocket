import { founderRefs, founderRole, type Founder } from '../lib/founders';
import { docById } from '../lib/catalog';
import type { Ref } from '../lib/library';
import { RefChip } from './RefChip';

/** Role, state, what they signed and wrote, and jump links. Used by the Daily card and the Founders card. */
export function FounderDetails({ founder, onOpen }: { founder: Founder; onOpen: (ref: Ref) => void }) {
  const signed = founder.signed.map((c) => docById(c)!.short);
  const wrote = founder.essays ?? founder.wrote.map((r) => docById(r.docId)!.short).join(', ');
  return (
    <>
      <p className="muted small figure-meta">
        {founder.state} · {founderRole(founder)}
      </p>
      {signed.length > 0 && <p className="figure-note">Signed: {signed.join(', ')}</p>}
      {founder.framer && <p className="figure-note">Convention delegate who did not sign.</p>}
      {wrote && <p className="figure-note">Wrote: {wrote}</p>}
      <div className="ref-chips" aria-label="Documents">
        {founderRefs(founder).map((r) => (
          <RefChip key={r.docId + '/' + r.sectionId} to={r} onOpen={onOpen} />
        ))}
      </div>
    </>
  );
}
