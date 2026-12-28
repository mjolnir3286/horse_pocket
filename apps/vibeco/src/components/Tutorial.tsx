import { useEffect, useState } from 'react';
import { TUTORIAL } from '../lib/tutorial';

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Dims everything but the step's target and blocks other taps. Four panels surround the target,
 * so the target itself stays a normal, tappable element.
 */
export function Tutorial({ step, onNext, onSkip }: { step: number; onNext: () => void; onSkip: () => void }) {
  const { target, text } = TUTORIAL[step]!;
  const next: string | undefined = undefined;
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    let scrolled = false;
    const measure = () => {
      const el = document.querySelector(`[data-tut="${target}"]`);
      if (!el) return setBox(null);
      if (!scrolled) el.scrollIntoView({ block: 'nearest' });
      scrolled = true;
      const r = el.getBoundingClientRect();
      setBox((old) => (old && old.top === r.top && old.left === r.left && old.width === r.width && old.height === r.height ? old : { top: r.top, left: r.left, width: r.width, height: r.height }));
    };
    const timer = window.setInterval(measure, 150);
    window.addEventListener('resize', measure);
    const first = window.setTimeout(measure, 0);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(first);
      window.removeEventListener('resize', measure);
    };
  }, [target]);

  // With no target on screen, nothing is blocked, so the player can't get stuck.
  if (!box) {
    return (
      <div className="vc-tip loose">
        <p>{text}</p>
        <button type="button" className="vc-link" onClick={onSkip}>Skip</button>
      </div>
    );
  }
  const pad = 4;
  const top = box.top - pad;
  const bottom = box.top + box.height + pad;
  const below = bottom < window.innerHeight * 0.55;
  return (
    <div className="vc-coach">
      <i style={{ top: 0, left: 0, right: 0, height: Math.max(0, top) }} />
      <i style={{ top: bottom, left: 0, right: 0, bottom: 0 }} />
      <i style={{ top, left: 0, width: Math.max(0, box.left - pad), height: bottom - top }} />
      <i style={{ top, left: box.left + box.width + pad, right: 0, height: bottom - top }} />
      <b style={{ top, left: box.left - pad, width: box.width + pad * 2, height: bottom - top }} />
      {/* A callout step only points; its target is not tappable. */}
      {next && <i className="clear" style={{ top, left: box.left - pad, width: box.width + pad * 2, height: bottom - top }} />}
      <div className="vc-tip" style={below ? { top: bottom + 12 } : { bottom: window.innerHeight - top + 12 }}>
        <p>{text}</p>
        <span>
          <button type="button" className="vc-link" onClick={onSkip}>Skip</button>
          {next && <button type="button" className="vc-primary" onClick={onNext}>{next}</button>}
        </span>
      </div>
    </div>
  );
}
