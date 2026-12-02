import { useId, useState, type FormEvent, type RefObject } from 'react';
import { ModalSheet } from '@hp/shared';
import { manualBook, type Book, type Shelf } from '../lib/books';

interface Props {
  open: boolean;
  initialTitle: string;
  onClose: () => void;
  onAdd: (book: Book, shelf: Shelf) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/** Add a book Open Library doesn't have. It is saved on this device only. */
export function ManualAdd({ open, initialTitle, onClose, onAdd, restoreFocusRef }: Props) {
  const [title, setTitle] = useState(initialTitle);
  const [author, setAuthor] = useState('');
  const [year, setYear] = useState('');
  const [shelf, setShelf] = useState<Shelf>('toRead');
  const [error, setError] = useState<string | null>(null);
  const ids = { title: useId(), author: useId(), year: useId() };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const book = manualBook({ title, author, year });
    if (!book) {
      setError('Add a title.');
      return;
    }
    onAdd(book, shelf);
    onClose();
  };

  return (
    <ModalSheet open={open} onClose={onClose} kicker="Readlist" title="Add a book yourself" closeLabel="Close add a book" intro="For books Open Library doesn't have. It's saved on this device only." restoreFocusRef={restoreFocusRef}>
      <form className="manual-form" onSubmit={submit}>
        <label htmlFor={ids.title}>Title</label>
        <input id={ids.title} className="text-field" value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} required />
        <label htmlFor={ids.author}>Author (optional)</label>
        <input id={ids.author} className="text-field" value={author} maxLength={200} onChange={(e) => setAuthor(e.target.value)} />
        <label htmlFor={ids.year}>Year (optional)</label>
        <input id={ids.year} className="text-field" value={year} inputMode="numeric" maxLength={4} pattern="\d{1,4}" onChange={(e) => setYear(e.target.value)} />
        <div className="segmented" role="group" aria-label="Shelf">
          {(['toRead', 'read'] as const).map((s) => (
            <button key={s} type="button" className={`seg-btn ${shelf === s ? 'active' : ''}`} aria-pressed={shelf === s} onClick={() => setShelf(s)}>
              {s === 'read' ? 'Read' : 'To Read'}
            </button>
          ))}
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="primary-btn">
          Add to Readlist
        </button>
      </form>
    </ModalSheet>
  );
}
