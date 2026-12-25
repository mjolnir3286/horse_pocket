/**
 * Handkerchief's achievements. Unlocked by actions only, never on load or import of a backup.
 * Pure TypeScript, so node --test can run it.
 */
export const HANDKERCHIEF_ACHIEVEMENTS = [
  { id: 'place', name: 'Moved In', hint: 'Placed a piece.' },
  { id: 'surface', name: 'Fresh Coat', hint: 'Redid a wall or floor.' },
  { id: 'remodel', name: 'Open Concept', hint: 'Reshaped a floor.' },
  { id: 'turn', name: 'Feng Shui', hint: 'Turned a piece around.' },
  { id: 'pattern', name: 'Pattern Recognition', hint: 'Designed a pattern.' },
  { id: 'prop', name: 'Custom Build', hint: 'Drew a prop.' },
  { id: 'postcard', name: 'Picture Perfect', hint: 'Snapped a room.' },
  { id: 'spin', name: 'You Spin Me', hint: 'Spun the block.' },
  { id: 'guest', name: 'Housewarming', hint: 'Welcomed a room from a file.' },
] as const;

export type AchievementId = (typeof HANDKERCHIEF_ACHIEVEMENTS)[number]['id'];
