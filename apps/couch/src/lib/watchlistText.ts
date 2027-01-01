import type { FollowedTitle } from '../services/follows';

function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'TBA';
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function episodeLine(f: FollowedTitle): string {
  if (f.mediaType === 'movie') return 'Movie • saved';
  if (f.untracked) return 'No TVmaze match, so no episode alerts';
  const s = f.lastStatus;
  if (!s) return 'Checking episodes…';
  if (s.next) return `Next: S${s.next.season}E${s.next.number ?? '?'} • ${formatDate(s.next.airdate)}`;
  if (s.showStatus === 'Ended') return 'Series ended';
  return 'No next episode scheduled yet';
}
