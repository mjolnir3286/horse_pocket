import { Send, Star, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { ModalSheet, useBackToClose } from '@hp/shared';
import { BOT_NAMES, STAGES } from '../lib/config';
import { dayKey } from '../lib/economy';
import type { GameState } from '../lib/types';
import { BotSprite } from './Art';

const BIOS = [
  'Writes code faster than it reads specs.',
  'Commits first, asks questions never.',
  'Pushes with confidence and crossed fingers.',
  'Builds it twice, ships it once.',
  'Talks to rubber ducks professionally.',
  'Releases on Fridays. Brave.',
];

export function AiChat({ game, now, onSend, onKudos }: {
  game: GameState;
  now: number;
  onSend: (text: string) => void;
  onKudos: (bot: number) => void;
}) {
  const [draft, setDraft] = useState('');
  const [profile, setProfile] = useState<number | 'you' | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const last = game.chat[game.chat.length - 1];
  useLayoutEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [last?.text, game.chat.length]);
  useBackToClose(profile !== null, () => setProfile(null));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (draft.trim()) onSend(draft);
    setDraft('');
  };
  const hired = game.bots.map((b, i) => (b.licensed ? i : -1)).filter((i) => i >= 0);
  const today = dayKey(now);
  return (
    <div className="vc-overlay-view vc-bots">
      <div className="vc-room">
        <div className="vc-users">
          <h2>Users</h2>
          <button type="button" onClick={() => setProfile('you')}>
            <span className="vc-you-avatar" aria-hidden="true">🙂</span>
            <span><strong>{game.studio?.name ?? 'You'}</strong><small>You</small></span>
          </button>
          {hired.map((i) => (
            <button key={i} type="button" onClick={() => setProfile(i)}>
              <BotSprite index={i} tier={game.cosmetics.sprite} size={24} />
              <span><strong>{BOT_NAMES[i]}</strong><small>{STAGES[i]!.name}</small></span>
            </button>
          ))}
        </div>
        <div className="vc-side">
          <div className="vc-log" ref={log} role="log" aria-label="Chat">
            {game.chat.length === 0 && <p className="vc-muted">Say hi to the bots.</p>}
            {game.chat.map((m, i) => (
              <p key={i} className={(m.from === 'You' ? 'you ' : '') + (m.alert ? 'alert' : '')}><b>{m.from}</b> {m.text}</p>
            ))}
          </div>
          <form className="vc-compose" onSubmit={submit}>
            <input value={draft} maxLength={120} onChange={(e) => setDraft(e.target.value)} aria-label="Message" placeholder="Message" />
            <button type="submit" aria-label="Send"><Send size={16} aria-hidden="true" /></button>
          </form>
        </div>
      </div>
      {profile === 'you' && (
        <ModalSheet open onClose={() => setProfile(null)} dismissStyle="x" kicker="Profile" title={game.studio?.name ?? 'You'}>
          <p>Studio boss. Signs off on everything, reads most of it.</p>
          <p className="vc-muted">Apps deployed: {game.apps.length} · Buyouts: {game.lifetime.buyouts}</p>
        </ModalSheet>
      )}
      {typeof profile === 'number' && (
        <ModalSheet open onClose={() => setProfile(null)} dismissStyle="x" kicker="Bot profile" title={BOT_NAMES[profile]!}>
          <div className="vc-profile">
            <BotSprite index={profile} tier={game.cosmetics.sprite} size={56} />
            <p>{BIOS[profile]}</p>
          </div>
          <dl className="vc-stats">
            <dt>Stage</dt><dd>{STAGES[profile]!.name}</dd>
            <dt>Speed level</dt><dd>{game.speed[profile]}</dd>
            <dt>Output +10%/lv</dt><dd>Lv.{game.bots[profile]!.out}</dd>
            {profile === 0 ? <><dt>Speed +5%/lv</dt><dd>Lv.{game.bots[profile]!.speed}</dd></> : <><dt>Input cost −3%/lv</dt><dd>Lv.{game.bots[profile]!.eff}</dd></>}
          </dl>
          <button type="button" className="vc-primary" disabled={game.bots[profile]!.kudosDay === today} onClick={() => onKudos(profile)}>
            <Star size={14} aria-hidden="true" /> {game.bots[profile]!.kudosDay === today ? 'Kudos sent today' : 'Send kudos'}
          </button>
        </ModalSheet>
      )}
      <span hidden><X size={1} /></span>
    </div>
  );
}
