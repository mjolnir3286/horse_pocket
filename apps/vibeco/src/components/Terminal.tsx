import { useEffect, useRef } from 'react';
import { CURRENCIES, STAGES } from '../lib/config';
import { cyclesPerSecond, formatHud, formatTimer, hasInputs, isPulsing, stageInputs, stageTimer, stageYield } from '../lib/economy';
import type { GameState } from '../lib/types';
import { BotSprite } from './Art';
import { CurrencyAmount, CurrencyIcon } from './CurrencyIcon';

function formatRate(r: number): string {
  if (r < 0.01) return '<0.01/sec';
  if (r < 1) return r.toFixed(2) + '/sec';
  return formatHud(r) + '/sec';
}

function Segments({ fraction }: { fraction: number }) {
  return <span className="vc-cells" aria-hidden="true">[<span>{Array.from({ length: 16 }, (_, i) => <b key={i} className={i < Math.floor(fraction * 16 + 1e-6) ? 'on' : ''} />)}</span>]</span>;
}

export interface LogLine {
  text: string;
  ad?: number;
}

export function Terminal({ game, now, log, degauss, onTap, onLogTap, onAdLink }: {
  game: GameState;
  now: number;
  log: LogLine[];
  degauss: boolean;
  onTap: (i: number) => void;
  onLogTap: () => void;
  onAdLink: (index: number, ad: number) => void;
}) {
  const logRef = useRef<HTMLPreElement>(null);
  const visual = game.cosmetics.visual;
  const smooth = visual === '3';
  const key = log.length + (log[log.length - 1]?.text ?? '');
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [key]);
  void now;
  return (
    <div className={'vc-terminal' + (smooth ? ' is-smooth' : ' is-pixel') + (degauss ? ' degauss' : '')}>
      <div className={`vc-crt v-${visual}`}>
        <div className="vc-crt-screen">
          <ul className="vc-stages2">
            {STAGES.map((stage, i) => {
              const st = game.stages[i]!;
              const pulsing = isPulsing(game, i);
              const short = !st.running && !st.on && !hasInputs(game, i);
              const fraction = pulsing ? 1 : st.running ? st.progress : 0;
              const inputs = stageInputs(game, i);
              const active = pulsing ? st.on || game.bots[i]!.licensed : st.running;
              return (
                <li key={stage.name} className={pulsing ? 'pulsing' : ''}>
                  <button type="button" className={"vc-stage-btn" + (game.bots[i]!.licensed ? ' has-bot' : '') + (active ? ' pressed' : '')} data-tut={i === 0 ? 'stage-0' : undefined} onClick={() => onTap(i)} aria-label={stage.name}>
                    {game.bots[i]!.licensed && <span className="vc-stage-bot"><BotSprite index={i} tier={game.cosmetics.sprite} size={16} working={active} /></span>}
                    <span>{stage.name}</span>
                    <span className="vc-stage-time">
                      {pulsing ? formatTimer(stageTimer(game, i)) : st.running ? formatTimer((1 - st.progress) * stageTimer(game, i)) : formatTimer(stageTimer(game, i))}
                    </span>
                  </button>
                  <div className="vc-stage-bar">
                    {smooth ? (
                      <span className={'vc-smooth' + (pulsing ? ' pulse' : '')}><em style={{ width: `${fraction * 100}%` }} /></span>
                    ) : (
                      <span className={pulsing ? 'pulse' : ''}><Segments fraction={fraction} /></span>
                    )}
                  </div>
                  <div className="vc-stage-meta">
                    {short && inputs.length > 0 ? (
                      <span className="vc-cost-short">COST: {inputs.map((x, n) => <span key={x.index}>{n > 0 && ' + '}<CurrencyAmount index={x.index} amount={x.amount} size={10} /></span>)}</span>
                    ) : (
                      <span className="vc-stage-status">{active ? 'Running' : pulsing ? 'Tap to start' : 'Idle'}</span>
                    )}
                    <span className="vc-yield"><CurrencyAmount index={i} amount={stageYield(game, i)} prefix="+" size={10} /><span>{formatRate(cyclesPerSecond(game, i) * stageYield(game, i))}</span></span>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="vc-outputs" aria-label="Pipeline outputs">
            <h2>PIPELINE OUTPUTS</h2>
            <div className="vc-outputs-grid">
              {CURRENCIES.map((c, i) => (
                <span key={c}><CurrencyIcon index={i} size={11} /><b>{formatHud(game.cur[i]!)}</b></span>
              ))}
            </div>
          </div>
          <pre ref={logRef} className="vc-console" role="log" aria-label="Terminal log" onClick={onLogTap}>
            {log.length === 0 ? '> ready ▌' : log.map((l, i) => (
              <span key={i}>
                {'> '}
                {l.ad === undefined ? l.text : (
                  <button type="button" className="vc-ad-link" onClick={(e) => { e.stopPropagation(); onAdLink(i, l.ad!); }}>{l.text}</button>
                )}
                {'\n'}
              </span>
            ))}
            {log.length > 0 && '▌'}
          </pre>
        </div>
        <div className="vc-bezel"><span>{visual === 'crt' ? 'VibeCo CRT' : `BitSoft ${["'88", "'98", "'12", "'26"][Number(visual)]}`}</span><i>PWR</i></div>
      </div>
    </div>
  );
}
