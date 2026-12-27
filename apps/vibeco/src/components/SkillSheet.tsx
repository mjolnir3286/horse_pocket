import { ModalSheet } from '@hp/shared';
import { RETRAIN_MS, RETRAIN_TOKENS, SKILLS, SKILL_BONUS, SKILL_MAX, STAGE_GATES, type SkillId } from '../lib/config';
import { formatDuration, lowestStage, skillCost } from '../lib/economy';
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
  const gated = lowestStage(game) < STAGE_GATES.skills;
  const intro = busy ? 'Retraining, ' + formatDuration(bot.retrainUntil - now) + ' left.' : gated ? `All stages Lv.${STAGE_GATES.skills} to train.` : 'One skill at a time.';
  return (
    <ModalSheet open onClose={onClose} dismissStyle="x" kicker={bot.name} title="Agent Skill" intro={intro}>
      <ul className="vc-skill-list">
        {SKILLS.map((k) => {
          const equipped = bot.skill === k.id;
          const swap = bot.skill !== null && !equipped;
          const level = equipped ? bot.skillLevel : 0;
          const max = equipped && level >= SKILL_MAX;
          const price = skillCost(swap ? 0 : level);
          const can = swap ? !busy && game.tokens >= RETRAIN_TOKENS : !gated && !max && game.clicks >= price.clicks && game.shares >= price.shares;
          return (
            <li key={k.id} className={equipped ? 'on' : ''}>
              <SkillIcon skill={k.id} size={22} />
              <span className="vc-skill-text">
                <strong className="mono">{k.file}</strong>
                <small>Pipeline speed: +{percent(1)}% per level</small>
                <small>
                  {equipped ? `Equipped, Lv.${level}/${SKILL_MAX} (+${percent(level)}%)` : swap ? `Keeps Lv.${bot.skillLevel} (+${percent(bot.skillLevel)}%)` : 'Starts at Lv.1'}
                  {' · '}
                  {swap ? 'Trains ' + formatDuration(RETRAIN_MS) : 'Instant'}
                </small>
              </span>
              <button type="button" className="vc-buy" disabled={!can} onClick={() => (swap ? onRetrain(k.id) : onTrain(k.id))}>
                <span className="vc-sr">{swap ? 'Retrain to ' : equipped ? 'Level up ' : 'Train '}{k.file} </span>
                {max ? 'MAX' : swap ? <Cost tokens={RETRAIN_TOKENS} /> : <Cost {...price} />}
              </button>
            </li>
          );
        })}
      </ul>
    </ModalSheet>
  );
}
