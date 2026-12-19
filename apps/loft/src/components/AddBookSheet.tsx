import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type RefObject } from 'react';
import { ScanBarcode } from 'lucide-react';
import { BarcodeCameraScanner, ModalSheet, type CameraProblem } from '@hp/shared';
import { manualBook, type Book, type LibraryItem } from '../lib/books';
import { canReadIsbnBarcodes, readIsbnBarcode } from '../lib/barcode';
import { TTL, errorMessage, getJson } from '../lib/client';
import { checkIsbn } from '../lib/isbn';
import { createIsbnLookup, type IsbnLookupResult } from '../lib/isbnLookup';
import { fillEmptyFields, finishedFor, liveCameraLost, readFailureText, scanMode, scanStep, type ShelfChoice } from '../lib/isbnScan';
import { SCAN_THRESHOLDS } from '../config/scanThresholds';
import { Cover } from './Cover';
import { FinishedButton, ReadlistButton } from './Markers';

/** One lookup memo for the whole session, so reopening the card never asks about the same ISBN twice. */
const isbnLookup = createIsbnLookup(getJson, TTL.isbn);

/** Wait this long after the last keystroke before looking up a valid ISBN. Blur looks it up at once. */
export const ISBN_PAUSE_MS = 600;

/** Loft's camera wording: the shared barcode words talk about packages, and the problems offer typing the ISBN. */
const SCAN_HINTS = { glare: 'Glare on the barcode. Tilt the book a little.' };
const SCAN_TEXT = {
  problems: {
    denied: 'Camera access is off. You can type the ISBN instead.',
    none: 'No camera was found. You can type the ISBN instead.',
    busy: 'The camera is in use by another app. Close it and try again, or type the ISBN.',
    other: 'The camera couldn’t start. You can type the ISBN instead.',
  },
} as const;

const liveCameraApiAvailable = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;

interface Props {
  onClose: () => void;
  /** Looks up whether a book is already on the Readlist, so a scan can say so. */
  findInLibrary?: (key: string) => LibraryItem | undefined;
  /** Closes the card and goes to Discover, where a title can be searched. */
  onSearchTitle?: () => void;
  /** Called with the book to add and its markers. Readlist is always on when this is called. */
  /** `source` is 'scan' when the book came from the barcode scan confirm card, 'manual' for the typed form. */
  onAdd: (book: Book, finished: boolean, source: 'scan' | 'manual') => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

type Lookup = { isbn: string; state: 'loading' } | { isbn: string; state: 'done'; result: IsbnLookupResult };

/**
 * "Add a Book by Title or ISBN#". A valid ISBN is looked up once on Open Library to fill empty fields.
 * When the title still matches what Open Library found, the Open Library book is added (with its cover);
 * otherwise a book of your own is saved on this device, keeping the ISBN.
 *
 * Scan barcode (#104) reads the ISBN from the book's barcode with the shared reader, looks it up the same way,
 * and shows the match with a To Read / Read picker before anything is saved, because a lookup can return the
 * wrong edition. With no match, the form keeps the scanned ISBN so it can be fixed, searched by title, or
 * entered by hand. Without BarcodeDetector there is no Scan button, and the ISBN is typed.
 */
export function AddBookSheet({ onClose, onAdd, findInLibrary, onSearchTitle, restoreFocusRef }: Props) {
  const [isbnText, setIsbnText] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [year, setYear] = useState('');
  const [onReadlist, setOnReadlist] = useState(true);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [askIsbn, setAskIsbn] = useState<string | null>(null);
  // Scan (#104). `scanned` is the ISBN taken from a barcode; it stays set until the ISBN field is edited.
  const [canScan, setCanScan] = useState<boolean | null>(null);
  const [liveCameraOff, setLiveCameraOff] = useState(() => !liveCameraApiAvailable());
  const [cameraOpen, setCameraOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [scanned, setScanned] = useState<string | null>(null);
  const [shelf, setShelf] = useState<ShelfChoice>('to-read');
  const scanRef = useRef<HTMLButtonElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const pickerInput = useRef<HTMLInputElement>(null);
  const readToken = useRef(0);
  const scannedRef = useRef<string | null>(null);
  scannedRef.current = scanned;
  const shelfName = useId();
  const ids = { isbn: useId(), title: useId(), author: useId(), year: useId(), isbnHelp: useId() };
  const fields = useRef({ title, author, year });
  fields.current = { title, author, year };

  const check = checkIsbn(isbnText);
  const validIsbn = check.status === 'valid' ? check.isbn : null;

  useEffect(() => {
    let active = true;
    void canReadIsbnBarcodes().then((ok) => active && setCanScan(ok));
    return () => {
      active = false;
      readToken.current++;
    };
  }, []);

  // When the camera closes the sheet comes back; put focus on Scan barcode rather than the close button.
  const cameraWasOpen = useRef(false);
  useEffect(() => {
    if (cameraOpen) cameraWasOpen.current = true;
    else if (cameraWasOpen.current) {
      cameraWasOpen.current = false;
      let inner = 0;
      const outer = window.requestAnimationFrame(() => {
        inner = window.requestAnimationFrame(() => scanRef.current?.focus());
      });
      return () => {
        window.cancelAnimationFrame(outer);
        window.cancelAnimationFrame(inner);
      };
    }
  }, [cameraOpen]);

  // A pause in typing on a valid ISBN asks for a lookup. Blur asks at once (see onBlur below).
  useEffect(() => {
    if (!validIsbn) return;
    const t = window.setTimeout(() => setAskIsbn(validIsbn), ISBN_PAUSE_MS);
    return () => window.clearTimeout(t);
  }, [validIsbn]);

  // One lookup per ISBN. Changing the ISBN or closing the card aborts the one in flight.
  useEffect(() => {
    if (!askIsbn || askIsbn !== validIsbn) return;
    // Fill only what is still empty, so nothing typed is overwritten. A scanned ISBN shows its match on the confirm card instead.
    const fillFrom = (result: IsbnLookupResult) => {
      if (result.status !== 'match' || scannedRef.current === askIsbn) return;
      const b = result.book;
      const f = fields.current;
      if (!f.title.trim()) setTitle(b.title);
      if (!f.author.trim() && b.authors.length) setAuthor(b.authors.map((a) => a.name).slice(0, 3).join(', '));
      if (!f.year.trim() && b.year) setYear(String(b.year));
    };
    const known = isbnLookup.peek(askIsbn);
    if (known) {
      setLookup({ isbn: askIsbn, state: 'done', result: known });
      fillFrom(known);
      return;
    }
    const ctrl = new AbortController();
    setLookup({ isbn: askIsbn, state: 'loading' });
    isbnLookup
      .lookup(askIsbn, ctrl.signal)
      .then((result) => {
        setLookup({ isbn: askIsbn, state: 'done', result });
        fillFrom(result);
      })
      .catch(() => undefined); // aborted
    return () => ctrl.abort();
  }, [askIsbn, validIsbn]);

  const current = lookup && lookup.isbn === validIsbn ? lookup : null;
  const match = current?.state === 'done' && current.result.status === 'match' ? current.result.book : null;

  const scanMatch = scanned && scanned === validIsbn && match ? match : null;
  const scanLooking = !!scanned && scanned === validIsbn && !scanMatch && current?.state !== 'done';
  const scanDone = scanned && scanned === validIsbn && current?.state === 'done' ? scanStep(current.result) : null;
  const onReadlistAlready = scanMatch ? findInLibrary?.(scanMatch.key) : undefined;

  /** Starts the lookup for an ISBN taken from a barcode. */
  const useScanned = (isbn: string) => {
    setScanned(isbn);
    scannedRef.current = isbn;
    setIsbnText(isbn);
    setAskIsbn(isbn);
    setShelf('to-read');
    setScanNote(null);
    setError(null);
  };

  const readPhoto = async (photo: Blob) => {
    const mine = ++readToken.current;
    setReading(true);
    setScanNote(null);
    try {
      const outcome = await readIsbnBarcode(photo);
      if (mine !== readToken.current) return;
      if (outcome.kind === 'isbn') useScanned(outcome.isbn);
      else setScanNote(readFailureText(outcome));
    } catch (e) {
      if (mine !== readToken.current) return;
      console.error(e);
      setScanNote(readFailureText({ kind: 'nothing' }));
    } finally {
      if (mine === readToken.current) setReading(false);
    }
  };

  const onPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void readPhoto(file);
  };

  const mode = scanMode({ canReadBarcodes: canScan === true, liveCamera: !liveCameraOff });
  const openScanner = () => {
    if (mode === 'camera') setCameraOpen(true);
    else cameraInput.current?.click();
  };
  const fallbackTo = (input: RefObject<HTMLInputElement | null>) => {
    setCameraOpen(false);
    input.current?.click();
  };

  const isbnHint =
    canScan === false && !validIsbn && check.status !== 'invalid'
      ? 'Scanning isn’t available. Type the ISBN, ISBN-10 or ISBN-13.'
      : check.status === 'invalid'
      ? 'That isn’t a valid ISBN. Check the digits.'
      : !validIsbn
        ? 'ISBN-10 or ISBN-13. Hyphens and spaces are fine.'
        : current?.state === 'loading'
          ? 'Looking it up on Open Library…'
          : current?.state === 'done'
            ? current.result.status === 'match'
              ? `Found on Open Library: ${current.result.book.title}`
              : current.result.status === 'none'
                ? 'Valid ISBN. Open Library has no match, so fill in the rest.'
                : `Valid ISBN. ${errorMessage(current.result.error)}`
            : 'Valid ISBN.';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (check.status === 'invalid') {
      setError('Fix the ISBN, or clear it.');
      return;
    }
    if (!onReadlist) return;
    const useMatch = match && title.trim() === match.title;
    const book = useMatch ? { ...match, isbn: validIsbn } : manualBook({ title, author, year, isbn: validIsbn });
    if (!book) {
      setError('Add a title.');
      return;
    }
    onAdd(book, finished, 'manual');
    onClose();
  };

  /** "Not this book": back to the form, with the empty fields filled from the remembered lookup so they can be edited. */
  const leaveConfirm = () => {
    const b = scanMatch;
    setScanned(null);
    scannedRef.current = null;
    if (!b) return;
    const next = fillEmptyFields(fields.current, {
      title: b.title,
      author: b.authors.map((a) => a.name).slice(0, 3).join(', '),
      year: b.year ? String(b.year) : '',
    });
    setTitle(next.title);
    setAuthor(next.author);
    setYear(next.year);
  };

  const addScanned = () => {
    if (!scanMatch || !validIsbn) return;
    onAdd({ ...scanMatch, isbn: validIsbn }, finishedFor(shelf), 'scan');
    onClose();
  };

  return (
    <>
    {/* The camera is its own dialog, so the sheet steps aside while it is open (one focus trap at a time). */}
    <ModalSheet
      open={!cameraOpen}
      onClose={onClose}
      kicker="Readlist"
      title="Add a Book by Title or ISBN#"
      closeLabel="Close add a book"
      intro="Scan the barcode on the back of a book, type its ISBN, or enter the book yourself. Books you enter are saved on this device only."
      className="add-book-sheet"
      dismiss="cancel"
      showDismissButton={false}
      restoreFocusRef={restoreFocusRef}
    >
      {scanMatch ? (
        <section className="scan-match" aria-label="Scanned book">
          <div className="scan-match-book">
            <Cover coverId={scanMatch.coverId} title={scanMatch.title} size="M" className="scan-match-cover" />
            <div className="scan-match-text">
              <p className="scan-match-title">{scanMatch.title}</p>
              {scanMatch.authors.length > 0 && <p className="scan-match-line">{scanMatch.authors.map((a) => a.name).slice(0, 3).join(', ')}</p>}
              <p className="scan-match-line">
                {scanMatch.year ? `${scanMatch.year} · ` : ''}ISBN {scanned}
              </p>
            </div>
          </div>
          <p className="field-hint">This may be a different edition of the book. Check it, then choose where it goes.</p>
          {onReadlistAlready && (
            <p className="field-hint" role="status">
              Already on your Readlist{onReadlistAlready.finished ? ', marked Read' : ''}.
            </p>
          )}
          <fieldset className="shelf-picker">
            <legend>Add it as</legend>
            <label className={`shelf-option ${shelf === 'to-read' ? 'is-on' : ''}`}>
              <input type="radio" name={shelfName} checked={shelf === 'to-read'} onChange={() => setShelf('to-read')} />
              To Read
            </label>
            <label className={`shelf-option ${shelf === 'read' ? 'is-on' : ''}`}>
              <input type="radio" name={shelfName} checked={shelf === 'read'} onChange={() => setShelf('read')} />
              Read
            </label>
          </fieldset>
          <div className="hp-form-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={leaveConfirm}
            >
              Not this book
            </button>
            <span className="hp-form-spacer" />
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="primary-btn" onClick={addScanned}>
              Add
            </button>
          </div>
        </section>
      ) : (
      <form className="manual-form" onSubmit={submit} noValidate>
        {canScan && (
          <>
            <button ref={scanRef} type="button" className="secondary-btn scan-btn" disabled={reading || scanLooking} onClick={openScanner}>
              <ScanBarcode size={18} aria-hidden="true" />
              Scan barcode
            </button>
            <p className="field-hint scan-or">Or type the ISBN below.</p>
          </>
        )}
        <div className="scan-status" role="status" aria-live="polite">
          {reading && <p className="field-hint">Reading the barcode…</p>}
          {!reading && scanNote && <p className="field-hint danger-text">{scanNote}</p>}
          {!reading && scanLooking && <p className="field-hint">Scanned {scanned}. Looking it up on Open Library…</p>}
          {!reading && scanDone && scanDone !== 'confirm' && (
            <p className="field-hint">Scanned {scanned}. Check the digits, search by title, or enter the book below.</p>
          )}
        </div>
        {scanDone && scanDone !== 'confirm' && onSearchTitle && (
          <button type="button" className="secondary-btn scan-btn" onClick={onSearchTitle}>
            Search by title
          </button>
        )}
        <label htmlFor={ids.isbn}>ISBN</label>
        <input
          id={ids.isbn}
          className={`text-field ${check.status === 'invalid' ? 'is-invalid' : ''}`}
          value={isbnText}
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={20}
          aria-invalid={check.status === 'invalid'}
          aria-describedby={ids.isbnHelp}
          onChange={(e) => {
            setIsbnText(e.target.value);
            setScanned(null);
            setScanNote(null);
            setError(null);
          }}
          onBlur={() => {
            if (validIsbn) setAskIsbn(validIsbn);
          }}
        />
        <p id={ids.isbnHelp} className={`field-hint ${check.status === 'invalid' ? 'danger-text' : ''}`} aria-live="polite">
          {isbnHint}
        </p>
        <label htmlFor={ids.title}>Title</label>
        <input id={ids.title} className="text-field" value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} />
        <label htmlFor={ids.author}>Author</label>
        <input id={ids.author} className="text-field" value={author} maxLength={200} onChange={(e) => setAuthor(e.target.value)} />
        <label htmlFor={ids.year}>Published Year</label>
        <input id={ids.year} className="text-field" value={year} inputMode="numeric" maxLength={4} onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} />
        <div className="add-markers" role="group" aria-label="Markers">
          <span className="add-marker">
            <ReadlistButton
              title="this book"
              on={onReadlist}
              onToggle={() => {
                const next = !onReadlist;
                setOnReadlist(next);
                if (!next) setFinished(false);
              }}
            />
            Readlist
          </span>
          <span className="add-marker">
            <FinishedButton
              title="this book"
              on={finished}
              onToggle={() => {
                const next = !finished;
                setFinished(next);
                if (next) setOnReadlist(true);
              }}
            />
            Finished
          </span>
        </div>
        {!onReadlist && <p className="field-hint">Turn on Readlist to add the book.</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="hp-form-actions">
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={!onReadlist}>
            Add
          </button>
        </div>
      </form>
      )}
    </ModalSheet>
    {/* Outside the sheet, which is out of the page while the camera is open, so the camera's fallback buttons can still open them. */}
    <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="visually-hidden" tabIndex={-1} aria-hidden="true" onChange={onPhoto} />
    <input ref={pickerInput} type="file" accept="image/*" className="visually-hidden" tabIndex={-1} aria-hidden="true" onChange={onPhoto} />
    {cameraOpen && (
      <BarcodeCameraScanner
        thresholds={SCAN_THRESHOLDS}
        hints={SCAN_HINTS}
        text={SCAN_TEXT}
        onClose={() => setCameraOpen(false)}
        onCapture={(photo) => {
          setCameraOpen(false);
          void readPhoto(photo);
        }}
        onUnavailable={(problem: CameraProblem) => {
          if (liveCameraLost(problem)) setLiveCameraOff(true);
        }}
        onUseCameraApp={() => fallbackTo(cameraInput)}
        onChoosePhoto={() => fallbackTo(pickerInput)}
        restoreFocusRef={scanRef}
      />
    )}
    </>
  );
}
