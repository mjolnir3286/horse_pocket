/**
 * Temporary notice that Horse Pocket is moving from the github.io address to its own domain.
 * Saved data lives in the browser under one address, so it does not follow the move. People need
 * a backup first. Remove this file, the `MoveNotice` component, and its styles after the move is done (#162).
 */

export interface MoveNoticeConfig {
  /** When the old address starts redirecting, in milliseconds since the epoch. */
  at: number;
  /** The new address. The notice never shows there. */
  newHost: string;
  /** How long after `at` the notice keeps showing, for a move that runs late. */
  lingerMs: number;
}

export const MOVE_NOTICE: MoveNoticeConfig = {
  at: Date.UTC(2026, 11, 5, 2, 0, 0), // 9:00 pm EST on 4 Dec 2026
  newHost: 'horsepocket.com',
  lingerMs: 12 * 60 * 60 * 1000,
};

export type MoveNoticeState = 'before' | 'after' | 'hidden';

export function moveNoticeState(now: number, hostname: string, notice: MoveNoticeConfig = MOVE_NOTICE): MoveNoticeState {
  if (hostname === notice.newHost) return 'hidden';
  if (now > notice.at + notice.lingerMs) return 'hidden';
  return now < notice.at ? 'before' : 'after';
}

/** The move time in the person's own time zone, for example "Fri, 9:00 PM EST". */
export function formatMoveTime(at: number, locale?: string): string {
  return new Date(at).toLocaleString(locale, {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

export function moveNoticeText(state: Exclude<MoveNoticeState, 'hidden'>, notice: MoveNoticeConfig = MOVE_NOTICE, locale?: string): string {
  const when = state === 'before' ? ` on ${formatMoveTime(notice.at, locale)}` : ' now';
  return `Horse Pocket is moving to ${notice.newHost}${when}. Your saved data will not move with it. Download a backup from each app you use, then import it at the new address.`;
}
