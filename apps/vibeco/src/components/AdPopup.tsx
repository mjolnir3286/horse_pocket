import { Fish, X } from 'lucide-react';
import { ADS } from '../lib/ads';

export function AdPopup({ ad, onClose, onBait }: { ad: number; onClose: () => void; onBait: () => void }) {
  const def = ADS[ad]!;
  return (
    <div className="vc-ad-layer">
      <div className="vc-ad" role="dialog" aria-modal="true" aria-label={def.link}>
        <div className="vc-ad-title">
          <span>{def.link}</span>
          <button type="button" className="vc-ad-x" aria-label="Close" onClick={onClose}><X size={12} /></button>
        </div>
        <p className="vc-ad-headline">{def.headline}</p>
        <button type="button" className="vc-ad-bait" onClick={onBait}>{def.bait}</button>
      </div>
    </div>
  );
}

export function FishFlop() {
  return (
    <div className="vc-fish-layer" aria-hidden="true">
      <Fish className="vc-fish vc-fish-left" size={36} />
      <Fish className="vc-fish vc-fish-right" size={36} />
    </div>
  );
}
