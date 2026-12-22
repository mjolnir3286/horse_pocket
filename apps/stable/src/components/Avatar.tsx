import { initials, type Person } from '../lib/people';

/** The round initials badge, in the person's avatar color. */
export function Avatar({ person, size = 'md' }: { person: Pick<Person, 'first' | 'last' | 'color'>; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`avatar avatar-${size} avatar-${person.color}`} aria-hidden="true">
      {initials(person)}
    </span>
  );
}
