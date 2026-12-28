import { ModalSheet } from '@hp/shared';
import { quoteBulkDual } from '../lib/bulk';
import { RETRAIN_MS, RETRAIN_TOKENS, SKILLS, SKILL_BONUS, SKILL_MAX, STAGES, type SkillId } from '../lib/config';
import { formatDuration, skillCost } from '../lib/economy';
import type { GameState } from '../lib/types';
import { Cost } from './Cost';
import { SkillIcon } from './SkillIcon';

const percent = (level: number) => Math.round(SKILL_BONUS * level * 100);

/** Picks, levels or swaps one bot's skill. */
export function SkillSheet({ game, now, bot: index, onClose, onTrain, onRetrain }: {
  game: GameState;
  now: number;
  bot: number;
  onClose: () => void;
  onTrain: (skill: SkillId) => void;
  onRetrain: (skill: SkillId) => void;
}) {
  const bot = game.bots[index];
  if (!bot) return null;
  const busy = bot.retrainUntil > now;
  const buyMult = game.settings.buyMult;
  const intro = busy ? 'Retraining, ' + formatDuration(bot.retrainUntil - now) + ' left.' : 'One skill at a time.';
  return (
    <ModalSheet open onClose={onClose} dismissStyle="x" kicker={bot.name} title="Agent Skill" intro={intro}>
      <ul className="vc-skill-list">
        {SKILLS.map((k) => {
          const equipped = bot.skill === k.id;
          const swap = bot.skill !== null && !equipped;
          const level = equipped ? bot.skillLevel : 0;
          const q = quoteBulkDual(level, SKILL_MAX, game.clicks, game.shares, buyMult, (lv) => skillCost(lv));
          const can = swap ? !busy && game.tokens >= RETRAIN_TOKENS : q.can;
          const remaining = SKILL_MAX - level;
          return (
            <li key={k.id} className={equipped ? 'on' : ''}>
              <SkillIcon skill={k.id} size={22} />
              <span className="vc-skill-text">
                <strong className="mono">{k.file}</strong>
                <small>{k.stages.map((i) => STAGES[i]!.name).join(' & ')}: +{percent(1)}% per level</small>
                <small>
                  {equipped ? `Equipped, Lv.${level}/${SKILL_MAX} (+${percent(level)}%)` : swap ? `Keeps Lv.${bot.skillLevel} (+${percent(bot.skillLevel)}%)` : 'Starts at Lv.1'}
                  {' · '}
                  {swap ? 'Trains ' + formatDuration(RETRAIN_MS) : 'Instant'}
                </small>
              </span>
              <button type="button" className="vc-buy" disabled={!can} onClick={() => (swap ? onRetrain(k.id) : onTrain(k.id))}>
                <span className="vc-sr">{swap ? 'Retrain to ' : equipped ? 'Level up ' : 'Train '}{k.file} </span>
                {swap ? (
                  <Cost tokens={RETRAIN_TOKENS} />
                ) : q.atMax ? (
                  'MAX'
                ) : q.exceedsCap ? (
                  `${remaining} left`
                ) : buyMult === 'max' && q.count > 0 ? (
                  <span className="vc-buy-max"><Cost clicks={q.clicks!} shares={q.shares!} /><small>+{q.count}</small></span>
                ) : (
                  <Cost clicks={q.clicks!} shares={q.shares!} />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </ModalSheet>
  );
}
