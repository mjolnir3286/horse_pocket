import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  ALL_LISTS,
  DieIcon,
  EmptyMatches,
  FilterChips,
  ListControls,
  ListFilterBar,
  SortSelect,
  applyListQuery,
  randomIndex,
  visibleItemsForList,
  type NamedList,
  type UseMultiSelectResult,
} from '@hp/shared';
import type { Book, FollowedAuthor, LibraryItem } from '../lib/books';
import { TTL, errorMessage, getJson, isAbort } from '../lib/client';
import { authorsWorksUrl, parseSearchResponse, subjectSearchUrl } from '../lib/openLibrary';
import { planReadNext, rankReadNext, type Suggestion } from '../lib/readNext';
import { READLIST_FILTERS, READLIST_SORTS, readlistQuery, type LoftView } from '../lib/views';
import { BookCard, BookRow, type BookItemProps } from './BookItems';
import { HideFinishedToggle } from './Markers';

interface Props extends BookItemProps {
  view: LoftView['readlist'];
  setView: (v: LoftView['readlist']) => void;
  hideFinished: boolean;
  onHideFinishedChange: (hide: boolean) => void;
  /** Header search text. Filters this list on the device as you type. */
  query: string;
  library: readonly LibraryItem[];
  follows: readonly FollowedAuthor[];
  onOpen: (b: Book) => void;
  /** Read Next was opened (not closed), for achievements (#126). */
  onReadNextOpen?: () => void;
  /** Custom lists and the one picked in the dropdown (#444). */
  lists: readonly NamedList[];
  activeListId: string;
  onListChange: (listId: string) => void;
  select: UseMultiSelectResult;
}

/** Read Next: collapsed until tapped, then loads a few paced, cached searches. */
function ReadNext({ library, onOpen, onReadNextOpen, ...markers }: Pick<Props, 'library' | 'onOpen' | 'onReadNextOpen' | keyof BookItemProps>) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; items: Suggestion[]; error?: string }>({ status: 'idle', items: [] });
  const readCount = library.filter((b) => b.finished).length;

  const load = async () => {
    const plan = planReadNext(library);
    const year = new Date().getFullYear();
    const urls = [authorsWorksUrl(plan.authorKeys, year, 30), ...plan.subjects.map((s) => subjectSearchUrl(s, 15))].filter((u): u is string => u !== null);
    if (urls.length === 0) {
      setState({ status: 'done', items: [] });
      return;
    }
    setState({ status: 'loading', items: [] });
    const candidates: Book[] = [];
    let failed: unknown = null;
    for (const url of urls) {
      try {
        candidates.push(...(await getJson(url, TTL.readNext, parseSearchResponse)));
      } catch (e) {
        if (isAbort(e)) return;
        failed = e;
      }
    }
    const items = rankReadNext(library, candidates);
    setState(items.length === 0 && failed ? { status: 'error', items: [], error: errorMessage(failed) } : { status: 'done', items });
  };

  // The die shows only while the panel is open and at least one idea is loaded (#157).
  const canPick = open && state.status === 'done' && state.items.length > 0;
  const pickRandom = () => {
    if (state.items.length === 0) return;
    onOpen(state.items[randomIndex(state.items.length)].book);
  };
  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) onReadNextOpen?.();
    if (next && state.status === 'idle') void load();
  };

  return (
    <div className="panel compact-panel read-next">
      <div className="read-next-head">
        <button type="button" className="read-next-toggle" aria-expanded={open} onClick={toggle}>
          {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
          <span className="panel-title">Read Next</span>
          {!canPick && <span className="section-meta">From your finished books</span>}
        </button>
        {canPick && (
          <>
            <button type="button" className="next-pick-btn" aria-label="Pick one at random" onClick={pickRandom}>
              <DieIcon size={18} />
            </button>
            {/* Fills the rest of the header row so tapping it still collapses the panel. Hidden from assistive tech: the toggle button already does this. */}
            <button type="button" className="read-next-toggle read-next-rest" tabIndex={-1} aria-hidden="true" onClick={() => setOpen(false)}>
              <span className="section-meta">From your finished books</span>
            </button>
          </>
        )}
      </div>
      {open &&
        (readCount === 0 ? (
          <p className="muted small">Mark a few books Finished to get ideas here.</p>
        ) : state.status === 'loading' ? (
          <p className="muted small">Finding ideas…</p>
        ) : state.status === 'error' ? (
          <p className="muted small">{state.error}</p>
        ) : state.items.length === 0 ? (
          <p className="muted small">No ideas yet.</p>
        ) : (
          <div className="book-row-scroll" role="list" aria-label="Read Next ideas">
            {state.items.map((s) => (
              <BookCard key={s.book.key} book={s.book} note={s.because} onOpen={onOpen} {...markers} />
            ))}
          </div>
        ))}
    </div>
  );
}

export function ReadlistView({ view, setView, hideFinished, onHideFinishedChange, query, library, follows, onOpen, onReadNextOpen, lists, activeListId, onListChange, select, ...markers }: Props) {
  const followed = useMemo(() => new Set(follows.map((f) => f.key)), [follows]);
  const activeList = lists.find((list) => list.id === activeListId);
  // Every book once under Readlist, or the books on the chosen list.
  const listItems = useMemo(
    () => visibleItemsForList(library, lists, activeList?.id ?? ALL_LISTS, (b) => b.key),
    [library, lists, activeList]
  );
  const visible = useMemo(() => applyListQuery(listItems, readlistQuery(view, hideFinished, followed, query)), [listItems, view, hideFinished, followed, query]);
  const finishedCount = library.filter((b) => b.finished).length;
  // What the chips alone would show, to tell "all finished" apart from "no matches".
  const chipCount = useMemo(() => applyListQuery(listItems, readlistQuery(view, false, followed, '')).length, [listItems, view, followed]);

  // A book that a search or filter hides is no longer selected.
  const { prune } = select;
  useEffect(() => prune(visible.map((b) => b.key)), [visible, prune]);

  return (
    <section className="view" aria-labelledby="readlist-title">
      <ReadNext library={library} onOpen={onOpen} onReadNextOpen={onReadNextOpen} {...markers} />
      <div className="section-heading readlist-heading">
        <div className="readlist-heading-text">
          <h2 id="readlist-title">Your Readlist</h2>
          <span className="section-meta">
            {library.length} {library.length === 1 ? 'book' : 'books'} • {finishedCount} finished
          </span>
        </div>
      </div>
      {(library.length > 0 || lists.length > 0) && (
        <div className="readlist-controls">
          <ListFilterBar lists={lists} value={activeListId} onChange={onListChange} allLabel="Readlist" />
          {library.length > 0 && (
        <ListControls
          filters={<FilterChips label="Filter Readlist" options={READLIST_FILTERS} value={view.filter} onChange={(filter) => setView({ ...view, filter })} />}
          sort={<SortSelect options={READLIST_SORTS} value={view.sort} onChange={(sort) => setView({ ...view, sort })} />}
          extra={<HideFinishedToggle hidden={hideFinished} onChange={onHideFinishedChange} />}
        />
          )}
        </div>
      )}
      {library.length === 0 ? (
        <div className="panel empty-panel">Nothing here yet. Find a book in Discover, or tap + to add one.</div>
      ) : listItems.length === 0 ? (
        <div className="panel empty-panel">Nothing on this list yet.</div>
      ) : visible.length > 0 ? (
        <div className="book-list" role="list" aria-label="Readlist">
          {visible.map((b) => (
            <BookRow key={b.key} book={b} onOpen={onOpen} selectProps={select.itemProps(b.key)} {...markers} />
          ))}
        </div>
      ) : query.trim() ? (
        <EmptyMatches listName="Readlist" />
      ) : chipCount === 0 ? (
        <div className="panel empty-panel">
          {view.filter === 'followed' ? 'No books by authors you follow.' : 'No rated books yet.'}
          <button type="button" className="text-btn" onClick={() => setView({ ...view, filter: 'all' })}>
            Show all
          </button>
        </div>
      ) : (
        <div className="panel empty-panel">
          Everything here is finished.
          <button type="button" className="text-btn" onClick={() => onHideFinishedChange(false)}>
            Show finished
          </button>
        </div>
      )}
    </section>
  );
}
