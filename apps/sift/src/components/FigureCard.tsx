import { childrenOf, figureById, type Figure } from '../lib/figures';
import type { Ref } from '../lib/bible';
import { RefChip } from './RefChip';

/** The person details card from Timeline → Lineage: lifespan, note, parents, children, and scripture. */
export function FigureCard({ figure, onPick, onOpen }: { figure: Figure; onPick: (f: Figure) => void; onOpen: (ref: Ref) => void }) {
  const parents = (figure.parents ?? []).map((p) => figureById(p)).filter((f): f is Figure => !!f);
  const children = childrenOf(figure.id);
  return (
    <div className="title-card">
      {figure.life && <p className="date-pill">{figure.life}</p>}
      <p>{figure.note}</p>
      {parents.length > 0 && (
        <div className="relations">
          <span className="relations-label muted small">Parents</span>
          {parents.map((p) => (
            <button key={p.id} type="button" className="name-pill" onClick={() => onPick(p)}>
              {p.name}
            </button>
          ))}
        </div>
      )}
      {children.length > 0 && (
        <div className="relations">
          <span className="relations-label muted small">Children</span>
          {children.map((c) => (
            <button key={c.id} type="button" className="name-pill" onClick={() => onPick(c)}>
              {c.name}
            </button>
          ))}
        </div>
      )}
      <div className="ref-chips" aria-label="Scripture">
        {figure.refs.map((r) => (
          <RefChip key={r} refValue={r} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}
