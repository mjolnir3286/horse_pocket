import type { RefObject } from 'react';
import { FullScreenView, TrashDeleteButton } from '@hp/shared';
import type { Creation } from '../lib/data';

interface Props {
  open: boolean;
  onClose: () => void;
  creations: readonly Creation[];
  onOpenCreation: (id: string) => void;
  onDelete: (id: string) => void;
  restoreFocusRef: RefObject<HTMLElement | null>;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function CreationsSheet({ open, onClose, creations, onOpenCreation, onDelete, restoreFocusRef }: Props) {
  return (
    <FullScreenView open={open} onClose={onClose} kicker="Creative" title="Creations" layout="chrome" restoreFocusRef={restoreFocusRef}>
      {creations.length === 0 ? (
        <p className="muted">No saved creations yet.</p>
      ) : (
        <ul className="creation-list">
          {creations.map((c) => (
            <li key={c.id} className="creation-item">
              <button type="button" className="creation-open" onClick={() => onOpenCreation(c.id)}>
                <span className="creation-name">{c.name}</span>
                <span className="small muted">
                  {formatDate(c.savedAt)} · {c.scene.balloons.length} {c.scene.balloons.length === 1 ? 'balloon' : 'balloons'}
                </span>
              </button>
              <TrashDeleteButton label={'Delete ' + c.name} onClick={() => onDelete(c.id)} />
            </li>
          ))}
        </ul>
      )}
    </FullScreenView>
  );
}
