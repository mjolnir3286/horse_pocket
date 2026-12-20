import { useState } from 'react';
import { Flag, Mail, ShieldCheck } from 'lucide-react';
import { seal } from '../lib/hash';
import type { Envelope, Mark, StationRules } from '../lib/missions';

interface EnvelopeDeskProps {
  rules: StationRules;
  envelopes: readonly Envelope[];
  marks: readonly (Mark | null)[];
  onMark: (index: number, mark: Mark) => void;
  onCheck: () => void;
}

/**
 * The envelope desk: the station rules, then each envelope with its sender, channel, seal, body
 * and note. Check a seal to compare it with the body. Mark each one Trust or Flag.
 */
export function EnvelopeDesk({ rules, envelopes, marks, onMark, onCheck }: EnvelopeDeskProps) {
  const [checked, setChecked] = useState<readonly boolean[]>(() => envelopes.map(() => false));
  return (
    <div className="desk">
      <div className="card rules-card">
        <span className="file-tab">Station rules</span>
        <ul className="rules-list small">
          <li>
            Sent by <span className="mono">{rules.from}</span>
          </li>
          <li>On the {rules.channel}</li>
          <li>Seal must check</li>
          <li>HQ never asks for a key or pad</li>
        </ul>
      </div>
      {envelopes.map((e, i) => {
        const ok = seal(e.body) === e.seal;
        return (
          <article className={'envelope' + (marks[i] ? ' is-' + marks[i] : '')} key={i} aria-label={'Envelope ' + (i + 1)}>
            <header className="envelope-head">
              <Mail size={16} aria-hidden="true" /> <span className="file-tab">Envelope {i + 1}</span>
            </header>
            <dl className="envelope-meta small">
              <dt>From</dt>
              <dd className="mono">{e.from}</dd>
              <dt>Channel</dt>
              <dd>{e.channel}</dd>
              <dt>Seal</dt>
              <dd className="mono">
                {e.seal}
                {checked[i] && <span className={'seal-result' + (ok ? ' is-ok' : ' is-bad')}>{ok ? ' Checks' : ' Doesn’t match'}</span>}
              </dd>
            </dl>
            <p className="envelope-body mono">{e.body}</p>
            {e.note && <p className="envelope-note small">{e.note}</p>}
            <div className="envelope-actions">
              <button
                type="button"
                className="ghost-btn"
                onClick={() => {
                  onCheck();
                  setChecked(checked.map((c, k) => c || k === i));
                }}
              >
                <ShieldCheck size={17} aria-hidden="true" /> Check seal
              </button>
              <span className="hp-form-spacer" />
              <button type="button" className={'mark-btn' + (marks[i] === 'trust' ? ' is-on' : '')} aria-pressed={marks[i] === 'trust'} onClick={() => onMark(i, 'trust')}>
                Trust
              </button>
              <button type="button" className={'mark-btn is-flag' + (marks[i] === 'flag' ? ' is-on' : '')} aria-pressed={marks[i] === 'flag'} onClick={() => onMark(i, 'flag')}>
                <Flag size={15} aria-hidden="true" /> Flag
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
