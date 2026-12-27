import { CornerDownLeft } from 'lucide-react';
import { EDITIONS, STAGES } from '../lib/config';
import { bucketScale, bucketWork, ciCount, currentStage, stageFractions } from '../lib/economy';
import { canBuild } from '../lib/engine';
import type { GameState } from '../lib/types';

const CODE: readonly (readonly string[])[] = [
  ['> open editor', 'fn main(input) {', '  let total = 0;', '  for item in input {', '    total += item.value;', '  }', '  return total;', '}'],
  ['> compile --fast', 'parsing modules... OK', 'checking types... OK', 'linking symbols... OK'],
  ['> commit -m "it works"', 'staging 4 files', 'writing snapshot 7f3a', 'commit saved'],
  ['> merge feature/idea', 'comparing branches', 'resolving 1 conflict', 'merge complete'],
  ['> push origin main', 'packing objects 100%', 'sending 12 KB', 'remote says thanks'],
  ['> build --release', 'bundling assets', 'shrinking icons', 'optimizing loops', 'cache warm'],
  ['> debug', 'breakpoint at line 42', 'value was undefined', 'added a null check', 'try again...', 'still odd. hmm.', 'fixed: off by one'],
  ['> deploy', 'uploading build', 'health check... OK', 'live on the Portal'],
];

function bar(fraction: number) {
  return Array.from({ length: 10 }, (_, i) => <b key={i} className={i < Math.floor(fraction * 10 + 1e-6) ? 'on' : ''} />);
}

export function Terminal({ game, ci, focus, skin, onCi, onFocus, onRetarget, onEnter, onShip, onUpdate }: {
  game: GameState;
  ci: number;
  focus: number | null;
  skin: number;
  onCi: (ci: number) => void;
  onFocus: (stage: number) => void;
  onRetarget: (target: string) => void;
  onEnter: () => void;
  onShip: () => void;
  onUpdate: (id: string) => void;
}) {
  const target = game.cis[ci]?.target ?? 'new';
  const app = game.apps.find((a) => a.id === target);
  const scale = bucketScale(game, target);
  const work = bucketWork(game, target);
  const open = canBuild(game, target);
  const stage = currentStage(work, scale);
  const fractions = open ? stageFractions(work, scale) : STAGES.map(() => (app ? 1 : 0));
  const shown = focus ?? Math.min(stage, STAGES.length - 1);
  const code = CODE[shown]!;
  const offset = Math.floor(work * 2);
  const lines = Array.from({ length: 7 }, (_, i) => code[(offset + i) % code.length]!);
  const full = open && stage >= STAGES.length;
  const blocked = open && !full && stage >= game.automation && game.bots.some((b) => b.ci === ci);
  return (
    <div className="vc-terminal">
      <div className={`vc-crt skin-${game.unlocks.skin >= 0 ? game.unlocks.skin : skin}`}>
        <div className="vc-crt-screen mono">
          {ciCount(game) > 1 && (
            <div className="vc-ci-tabs" role="tablist">
              {Array.from({ length: ciCount(game) }, (_, i) => (
                <button key={i} type="button" role="tab" aria-selected={i === ci} onClick={() => onCi(i)}>CI {i + 1}</button>
              ))}
            </div>
          )}
          <label className="vc-crt-target">
            <span>PIPELINE</span>
            <select value={target} onChange={(e) => onRetarget(e.target.value)} aria-label="CI target">
              <option value="new">New App</option>
              {game.apps.map((a) => (
                <option key={a.id} value={a.id}>{a.name}{a.edition < 3 ? ` → ${EDITIONS[a.edition + 1]}` : ' (latest)'}</option>
              ))}
            </select>
          </label>
          <ul className="vc-stages">
            {STAGES.map((s, i) => (
              <li key={s.id}>
                <button type="button" className={(i === stage ? 'now ' : '') + (i === focus ? 'focus' : '')} onClick={() => onFocus(i)}>
                  <span className="vc-cells" aria-hidden="true">[<span>{bar(fractions[i]!)}</span>]</span>
                  <span className="nm">{s.name}{i >= game.automation && game.bots.length > 0 ? ' *' : ''}</span>
                  <span className="pc">{Math.floor(fractions[i]! * 100)}%</span>
                </button>
              </li>
            ))}
          </ul>
          <pre aria-hidden="true">
            {!open ? (app ? '> this app is on the latest BitSoft' : '> no free app slot\n> add one in Upgrades') : full ? '> build complete\n> ready to ship' : lines.join('\n') + ' ▌'}
          </pre>
          {blocked && <p className="vc-note">* bots wait here until it is automated</p>}
        </div>
        <div className="vc-bezel"><span>BitSoft {EDITIONS[game.unlocks.skin >= 0 ? game.unlocks.skin : skin]}</span><i>PWR</i></div>
      </div>
      {full ? (
        <button type="button" className="vc-enter" onClick={() => (app ? onUpdate(app.id) : onShip())}>
          {app ? `Update to BitSoft ${EDITIONS[app.edition + 1]}` : 'Ship it!'}
        </button>
      ) : (
        <button type="button" className="vc-enter" data-tut="enter" disabled={!open} onClick={onEnter}>
          [ <CornerDownLeft size={18} aria-hidden="true" /> ENTER ]
        </button>
      )}
    </div>
  );
}
