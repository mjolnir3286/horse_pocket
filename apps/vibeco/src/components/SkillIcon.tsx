import { Braces, GitMerge, Rocket, Wrench } from 'lucide-react';
import { SKILLS, type SkillId } from '../lib/config';

const ICONS = { front: Braces, merge: GitMerge, build: Wrench, ship: Rocket } satisfies Record<SkillId, typeof Braces>;

export function SkillIcon({ skill, size = 18 }: { skill: SkillId; size?: number }) {
  const Icon = ICONS[skill];
  return <Icon size={size} className={'vc-skill k-' + skill} aria-hidden="true" />;
}

/** The chat badge a trained bot wears beside its name. */
export function SkillBadge({ skill }: { skill: SkillId | null }) {
  if (!skill) return null;
  const { file } = SKILLS.find((k) => k.id === skill)!;
  return (
    <span className={'vc-skill-badge k-' + skill} role="img" aria-label={file} title={file}>
      <SkillIcon skill={skill} size={9} />
    </span>
  );
}
