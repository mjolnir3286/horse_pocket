import { noMatchesMessage } from '../listQuery.ts';

export interface EmptyMatchesProps {
  /** List name, for example "Watchlist" or "Readlist". */
  listName: string;
}

/** Shown when the active search and filters leave a loaded list empty. */
export function EmptyMatches({ listName }: EmptyMatchesProps) {
  return <p className="hp-list-empty">{noMatchesMessage(listName)}</p>;
}
