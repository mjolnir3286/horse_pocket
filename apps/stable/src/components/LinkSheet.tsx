import { useState, type FormEvent } from 'react';
import { ModalSheet } from '@hp/shared';
import { NAME_MAX, RELATIONS, fullName, reciprocalOf, sortPeople, type Person } from '../lib/people';

const CUSTOM = '__custom__';

interface Props {
  people: readonly Person[];
  /** The person the link starts from, when opened from a card or a selected node. */
  fromId: string;
  onLink: (aId: string, bId: string, relation: string) => void;
  onClose: () => void;
}

/** Link two people. The reverse link (Parent and Child, Spouse and Spouse) is added for them. */
export function LinkSheet({ people, fromId, onLink, onClose }: Props) {
  const sorted = sortPeople(people);
  const [a, setA] = useState(fromId || sorted[0]?.id || '');
  const [b, setB] = useState(() => sorted.find((p) => p.id !== (fromId || sorted[0]?.id))?.id ?? '');
  const [relation, setRelation] = useState('Friend');
  const [custom, setCustom] = useState('');
  const [error, setError] = useState('');

  const label = relation === CUSTOM ? custom.replace(/\s+/g, ' ').trim() : relation;
  const personA = people.find((p) => p.id === a);
  const personB = people.find((p) => p.id === b);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!personA || !personB || a === b) {
      setError('Pick two different people.');
      return;
    }
    if (!label) {
      setError('Add how they are related.');
      return;
    }
    onLink(a, b, label);
  };

  return (
    <ModalSheet open onClose={onClose} kicker="Connections" title="Link people" dismiss="cancel" showDismissButton={false}>
      <form className="link-form" onSubmit={submit}>
        <label className="hp-field">
          <span className="hp-field-label">Person</span>
          <select className="hp-input" value={a} onChange={(e) => { setA(e.target.value); setError(''); }}>
            {sorted.map((p) => (
              <option key={p.id} value={p.id}>
                {fullName(p)}
              </option>
            ))}
          </select>
        </label>
        <label className="hp-field">
          <span className="hp-field-label">Linked to</span>
          <select className="hp-input" value={b} onChange={(e) => { setB(e.target.value); setError(''); }}>
            {sorted
              .filter((p) => p.id !== a)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {fullName(p)}
                </option>
              ))}
          </select>
        </label>
        <label className="hp-field">
          <span className="hp-field-label">{personB ? `${personB.first} is their…` : 'Relationship'}</span>
          <select className="hp-input" value={relation} onChange={(e) => { setRelation(e.target.value); setError(''); }}>
            {RELATIONS.map((r) => (
              <option key={r.label} value={r.label}>
                {r.label}
              </option>
            ))}
            <option value={CUSTOM}>Other…</option>
          </select>
        </label>
        {relation === CUSTOM && (
          <label className="hp-field">
            <span className="hp-field-label">Relationship</span>
            <input className="hp-input" maxLength={NAME_MAX} placeholder="Godparent, teammate…" value={custom} onChange={(e) => setCustom(e.target.value)} />
          </label>
        )}
        {personA && personB && label && a !== b && (
          <p className="muted small link-preview">
            {fullName(personB)} is {personA.first}'s {label}. {personA.first} shows as {fullName(personB)}'s {reciprocalOf(label) || label}.
          </p>
        )}
        {error && (
          <p className="hp-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="hp-form-actions">
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn">
            Link
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
