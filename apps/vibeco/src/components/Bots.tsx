import { Send } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { TIERS } from '../lib/config';
import { botThinking, botWaiting, bucketDone, bucketFraction, ciCount, stackCap } from '../lib/economy';
import { chatDropCount } from '../lib/chatTrim';
import { botStatus, canBuild } from '../lib/engine';
import type { GameState } from '../lib/types';
import { BotSprite } from './Art';
import { SkillBadge } from './SkillIcon';

export function Bots({ game, now, selected, onSelect, onAssign, onSend, onAutoAssign, onTrimChat }: {
  game: GameState;
  now: number;
  selected: number | null;
  onSelect: (bot: number) => void;
  onAssign: (ci: number) => void;
  onSend: (text: string) => void;
  onAutoAssign: () => void;
  onTrimChat: (count: number) => void;
}) {
  const [draft, setDraft] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const last = game.chat[game.chat.length - 1];
  useLayoutEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [last?.text, game.chat.length]);
  // Drop messages that have scrolled fully off the top, so only what fits on screen stays in memory.
  const chatLength = game.chat.length;
  useLayoutEffect(() => {
    const el = log.current;
    if (!el) return;
    const drop = () => {
      // Stay pinned to the newest message, including after the area changes size.
      el.scrollTop = el.scrollHeight;
      const top = el.getBoundingClientRect().top + el.clientTop;
      const bottoms = Array.from(el.children, (child) => child.getBoundingClientRect().bottom);
      const count = chatDropCount(top, bottoms);
      if (count > 0) onTrimChat(count);
    };
    drop();
    const observer = new ResizeObserver(drop);
    observer.observe(el);
    return () => observer.disconnect();
  }, [chatLength, last?.text, onTrimChat]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (draft.trim()) onSend(draft);
    setDraft('');
  };
  if (game.bots.length === 0) return <div className="vc-empty">Deploy your first app to subscribe to a bot.</div>;
  return (
    <div className="vc-bots">
      <div className="vc-room">
        <div className="vc-users">
          <h2>Bots ({game.bots.length})</h2>
          {game.qol.autoAssign && (
            <button type="button" className="vc-autoassign" disabled={!game.bots.some((b) => b.ci === null && b.retrainUntil <= now)} onClick={onAutoAssign}>Auto-Assign</button>
          )}
          {game.bots.map((bot, i) => {
            const status = botStatus(game, i, now);
            const thinking = status.label === 'Working' && (botThinking(bot) || botWaiting(bot));
            return (
              <button key={bot.name} type="button" data-tut={'bot-' + i} aria-pressed={selected === i} onClick={() => onSelect(i)}>
                <BotSprite index={i} tier={bot.tier} working={status.label === 'Working' && !thinking} />
                <span>
                  <span className="vc-name-line">
                    <strong>{bot.name}</strong>
                    <SkillBadge skill={bot.skill} />
                  </span>
                  <span className={'vc-pill t' + bot.tier}>{TIERS[bot.tier]!.name}</span>
                  <small>
                    <i className={'dot ' + status.tone} />
                    <span className="vc-status">
                      <span className={thinking ? 'vc-ghost' : undefined}>{status.label}</span>
                      <span className={'vc-thinking' + (thinking ? '' : ' vc-ghost')}>{thinking ? 'Thinking…' : ''}</span>
                    </span>
                  </small>
                </span>
              </button>
            );
          })}
        </div>
        <div className="vc-side">
          <h2>CI pipelines</h2>
          <div className="vc-cis">
            {Array.from({ length: ciCount(game) }, (_, i) => {
              const target = game.cis[i]!.target;
              const open = canBuild(game, target);
              const done = !open || bucketDone(game, target);
              const fraction = open ? bucketFraction(game, target) : 1;
              const crew = game.bots.map((b, n) => ({ b, n })).filter((x) => x.b.ci === i);
              const name = game.apps.find((a) => a.id === target)?.name ?? 'New App';
              return (
                <button key={i} type="button" className="vc-ci" data-tut={'ci-' + i} disabled={selected === null} onClick={() => onAssign(i)}
                  aria-label={`CI ${i + 1}, ${name}, ${crew.length} of ${stackCap(game)} bots. Assign or remove the selected bot`}>
                  <span><strong>CI {i + 1}</strong> · {open ? (done ? 'Ready' : Math.floor(fraction * 100) + '%') : 'Done'} · {name}</span>
                  <span className="vc-prog"><em style={{ width: fraction * 100 + '%' }} /></span>
                  <span className="vc-crew">{crew.length === 0 ? <small>{selected === null ? 'Select a bot' : 'Tap to assign ' + game.bots[selected]!.name}</small> : crew.map((x) => { const st = botStatus(game, x.n, now); const work = st.label === 'Working' && !botThinking(x.b) && !botWaiting(x.b); return <BotSprite key={x.n} index={x.n} tier={x.b.tier} size={16} working={work} />; })}</span>
                </button>
              );
            })}
          </div>
          <h2>Chat</h2>
          <div className="vc-log" ref={log} role="log">
            {game.chat.map((m, i) => (
              <p key={i} className={(m.from === 'You' ? 'you ' : '') + (m.alert ? 'alert' : '')}><b>{m.from}<SkillBadge skill={game.bots.find((x) => x.name === m.from)?.skill ?? null} />:</b> {m.text}</p>
            ))}
          </div>
        </div>
      </div>
      <form className="vc-compose" onSubmit={submit}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={120} placeholder="Message bots…" aria-label="Message bots" enterKeyHint="send" />
        <button type="submit" aria-label="Send"><Send size={16} aria-hidden="true" /></button>
      </form>
    </div>
  );
}
