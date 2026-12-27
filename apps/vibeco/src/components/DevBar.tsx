import { useState } from 'react';

export type DevAction = 'clicks' | 'shares' | 'tokens' | 'warp' | 'ship' | 'offer';
const BUTTONS: readonly [DevAction, string][] = [
  ['clicks', '+10K Clicks'],
  ['shares', '+5K Shares'],
  ['tokens', 'Fill Tokens'],
  ['warp', '+6h Warp'],
  ['ship', 'Ship Active CI'],
  ['offer', 'Trigger Acquisition Offer'],
];

/** Playtest shortcuts, rendered only for ?dev=1. */
export function DevBar({ onAction }: { onAction: (action: DevAction) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="vc-dev">
      <button type="button" className="vc-dev-pill" aria-expanded={open} onClick={() => setOpen((o) => !o)}>DEV</button>
      {open && (
        <div className="vc-dev-strip">
          {BUTTONS.map(([action, label]) => (
            <button key={action} type="button" onClick={() => onAction(action)}>{label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
