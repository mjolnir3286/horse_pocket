import React, { useEffect, useId, useRef, useState } from 'react';
import { Loader2, ScanBarcode, Search, TriangleAlert } from 'lucide-react';
import type { CameraProblem } from '@hp/shared';
import { foodLookup, FOOD_SEARCH_MOCK } from '../config/foodSearch';
import { canReadBarcodes, readBarcode } from '../lib/barcode';
import { brandOf, cleanQuery, cleanUpc, LookupError, QUERY_MAX, readableName, toFoodFields, type FdcFood, type FoodFields } from '../lib/foodSearch';
import { BarcodeCamera } from './BarcodeCamera';

/** Wait this long after Search is pressed before asking the relay, so repeated taps send one request. */
export const SEARCH_DEBOUNCE_MS = 350;

const liveCameraApiAvailable = () =>
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;

const isAbort = (e: unknown) => (e as { name?: string } | null)?.name === 'AbortError';

function problemText(e: unknown, what: 'search' | 'barcode'): string {
  const p = e instanceof LookupError ? e.problem : 'unavailable';
  if (p === 'offline') return 'You’re offline. Food lookup needs a connection.';
  if (p === 'busy') return 'Too many lookups right now. Try again in a minute.';
  if (p === 'invalid') return what === 'search' ? 'Type 1 to 100 letters to search.' : 'A barcode has 8 to 14 digits.';
  return 'Food lookup isn’t working right now. Try again later, or scan the label.';
}

type Results =
  | { kind: 'idle' }
  | { kind: 'loading'; query: string; more: FdcFood[] }
  | { kind: 'done'; query: string; foods: FdcFood[]; page: number; totalPages: number }
  | { kind: 'error'; message: string };

type Barcode = { kind: 'idle' } | { kind: 'loading' } | { kind: 'message'; text: string; warn: boolean };

/** One line under a result: brand, serving, and calories. */
function resultMeta(f: FdcFood): string {
  const fields = toFoodFields(f);
  const brand = brandOf(f);
  const serving = fields.per100g ? 'per 100 g' : `per ${fields.servingSize || 'serving'} (${fields.servingGrams} g)`;
  const kcal = fields.per.calories != null ? `${fields.per.calories} kcal ` : '';
  return [brand, `${kcal}${serving}`].filter(Boolean).join(' · ');
}

interface Props {
  /** Fills the add form. Everything stays editable. */
  onPick: (fields: FoodFields) => void;
  /** Tells the sheet when the full-screen camera is open, so only one focus trap is live. */
  onCameraOpenChange?: (open: boolean, returnFocusTo: HTMLElement | null) => void;
}

/** Search USDA FoodData Central by name or barcode, through the relay. */
export const FoodLookupCard: React.FC<Props> = ({ onPick, onCameraOpenChange }) => {
  const titleId = useId();
  const upcId = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Results>({ kind: 'idle' });
  const [upcText, setUpcText] = useState('');
  const [barcode, setBarcode] = useState<Barcode>({ kind: 'idle' });
  const [canScan, setCanScan] = useState(false);
  const [cameraOpen, setCameraOpenState] = useState(false);
  const [liveCameraOff, setLiveCameraOff] = useState(() => !liveCameraApiAvailable());
  const timer = useRef<number | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const scanRef = useRef<HTMLButtonElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const pickerInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void canReadBarcodes().then((ok) => active && setCanScan(ok));
    return () => {
      active = false;
      if (timer.current) window.clearTimeout(timer.current);
      ctrl.current?.abort();
    };
  }, []);

  const setCameraOpen = (open: boolean) => {
    setCameraOpenState(open);
    onCameraOpenChange?.(open, scanRef.current);
  };

  /** Starts a request, cancelling the one before it. */
  const begin = () => {
    if (timer.current) window.clearTimeout(timer.current);
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    return c;
  };

  const runSearch = (q: string, page: number, before: FdcFood[]) => {
    const c = begin();
    setResults({ kind: 'loading', query: q, more: before });
    timer.current = window.setTimeout(() => {
      foodLookup
        .search(q, page, c.signal)
        .then((res) => {
          if (c.signal.aborted) return;
          setResults({ kind: 'done', query: q, foods: [...before, ...res.foods], page: res.page, totalPages: res.totalPages });
        })
        .catch((e) => {
          if (isAbort(e) || c.signal.aborted) return;
          setResults({ kind: 'error', message: problemText(e, 'search') });
        });
    }, page === 1 ? SEARCH_DEBOUNCE_MS : 0);
  };

  const onSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const q = cleanQuery(query);
    if (!q) {
      setResults({ kind: 'error', message: 'Type a food to search for.' });
      return;
    }
    if (results.kind === 'done' && results.query === q) return; // already showing these
    runSearch(q, 1, []);
  };

  const pick = (f: FdcFood, how: 'search' | 'barcode') => {
    const fields = toFoodFields(f);
    onPick(fields);
    if (how === 'search') setResults({ kind: 'idle' });
    const note = fields.per100g ? ' Values are for 100 g, so check the serving.' : ' Check the numbers before adding.';
    setBarcode({ kind: 'message', text: `Filled in ${fields.name}.${note}`, warn: false });
  };

  const lookUp = (raw: string) => {
    const code = cleanUpc(raw);
    if (!code) {
      setBarcode({ kind: 'message', text: 'A barcode has 8 to 14 digits.', warn: true });
      return;
    }
    setUpcText(code);
    const c = begin();
    setBarcode({ kind: 'loading' });
    foodLookup
      .lookupUpc(code, c.signal)
      .then((food) => {
        if (c.signal.aborted) return;
        if (food) pick(food, 'barcode');
        else setBarcode({ kind: 'message', text: `No match for ${code}. Search by name, or scan the label.`, warn: true });
      })
      .catch((e) => {
        if (isAbort(e) || c.signal.aborted) return;
        setBarcode({ kind: 'message', text: problemText(e, 'barcode'), warn: true });
      });
  };

  const readPhoto = async (photo: Blob) => {
    setBarcode({ kind: 'loading' });
    try {
      const code = await readBarcode(photo);
      if (code) lookUp(code);
      else setBarcode({ kind: 'message', text: 'Couldn’t read a barcode. Fill the frame with it, or type the number.', warn: true });
    } catch (e) {
      console.error(e);
      setBarcode({ kind: 'message', text: 'Couldn’t read a barcode. Fill the frame with it, or type the number.', warn: true });
    }
  };

  const onPhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void readPhoto(file);
  };

  const openScanner = () => {
    if (liveCameraOff) cameraInput.current?.click();
    else setCameraOpen(true);
  };

  const fallbackTo = (input: React.RefObject<HTMLInputElement | null>) => {
    setCameraOpen(false);
    input.current?.click();
  };

  const shown = results.kind === 'done' ? results.foods : results.kind === 'loading' ? results.more : [];

  return (
    <section className="card lookup-card" aria-labelledby={titleId}>
      <div className="card-head">
        <h3 id={titleId} className="card-title">
          Search foods
        </h3>
      </div>
      <p className="muted small">
        {FOOD_SEARCH_MOCK
          ? 'Sample foods for testing. Nothing is sent.'
          : 'From USDA FoodData Central. Only what you type or the barcode number is sent.'}
      </p>

      <form className="lookup-row" role="search" onSubmit={onSearch}>
        <input
          className="input"
          type="search"
          enterKeyHint="search"
          aria-label="Food to search for"
          placeholder="e.g. Greek yogurt"
          maxLength={QUERY_MAX}
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" className="primary-btn" disabled={results.kind === 'loading' && results.more.length === 0}>
          <Search size={16} aria-hidden="true" /> Search
        </button>
      </form>

      <div className="lookup-status" role="status" aria-live="polite">
        {results.kind === 'loading' && results.more.length === 0 && (
          <p className="scan-line">
            <Loader2 size={16} className="spin" aria-hidden="true" /> Searching…
          </p>
        )}
        {results.kind === 'done' && results.foods.length === 0 && <p className="scan-line">No matches. Try fewer or different words.</p>}
        {results.kind === 'done' && results.foods.length > 0 && (
          <p className="visually-hidden">{`${results.foods.length} ${results.foods.length === 1 ? 'food' : 'foods'} found.`}</p>
        )}
        {results.kind === 'error' && (
          <p className="scan-line text-danger">
            <TriangleAlert size={16} aria-hidden="true" /> {results.message}
          </p>
        )}
      </div>

      {shown.length > 0 && (
        <>
          <ul className="suggest-list lookup-results" aria-label="Foods found">
            {shown.map((f) => (
              <li key={f.fdcId}>
                <button type="button" className="suggest-row" onClick={() => pick(f, 'search')}>
                  <span className="entry-name">{readableName(f.description)}</span>
                  <span className="entry-meta">{resultMeta(f)}</span>
                </button>
              </li>
            ))}
          </ul>
          {(results.kind === 'loading' || (results.kind === 'done' && results.page < results.totalPages)) && (
            <button
              type="button"
              className="ghost-btn lookup-more"
              disabled={results.kind === 'loading'}
              onClick={() => results.kind === 'done' && runSearch(results.query, results.page + 1, results.foods)}
            >
              {results.kind === 'loading' ? <Loader2 size={15} className="spin" aria-hidden="true" /> : null} More results
            </button>
          )}
        </>
      )}

      <form
        className="lookup-row lookup-barcode"
        onSubmit={(e) => {
          e.preventDefault();
          lookUp(upcText);
        }}
      >
        <label className={canScan ? 'visually-hidden' : 'field-label lookup-barcode-label'} htmlFor={upcId}>
          Type the barcode number
        </label>
        <input
          id={upcId}
          className="input"
          inputMode="numeric"
          enterKeyHint="go"
          placeholder="Type the barcode number"
          autoComplete="off"
          maxLength={20}
          value={upcText}
          onChange={(e) => setUpcText(e.target.value)}
        />
        <button type="submit" className="secondary-btn" disabled={barcode.kind === 'loading'}>
          Look up
        </button>
        {canScan && (
          <button
            ref={scanRef}
            type="button"
            className="secondary-btn icon-only"
            aria-label="Scan barcode"
            title="Scan barcode"
            disabled={barcode.kind === 'loading'}
            onClick={openScanner}
          >
            <ScanBarcode size={18} aria-hidden="true" />
          </button>
        )}
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="visually-hidden" tabIndex={-1} aria-hidden="true" onChange={onPhoto} />
        <input ref={pickerInput} type="file" accept="image/*" className="visually-hidden" tabIndex={-1} aria-hidden="true" onChange={onPhoto} />
      </form>

      <div className="lookup-status" role="status" aria-live="polite">
        {barcode.kind === 'loading' && (
          <p className="scan-line">
            <Loader2 size={16} className="spin" aria-hidden="true" /> Looking up…
          </p>
        )}
        {barcode.kind === 'message' && (
          <p className={`scan-line${barcode.warn ? ' text-danger' : ''}`}>
            {barcode.warn && <TriangleAlert size={16} aria-hidden="true" />} {barcode.text}
          </p>
        )}
      </div>

      {cameraOpen && (
        <BarcodeCamera
          onClose={() => setCameraOpen(false)}
          onCapture={(photo) => {
            setCameraOpen(false);
            void readPhoto(photo);
          }}
          onUnavailable={(problem: CameraProblem) => {
            if (problem === 'denied' || problem === 'none') setLiveCameraOff(true);
          }}
          onUseCameraApp={() => fallbackTo(cameraInput)}
          onChoosePhoto={() => fallbackTo(pickerInput)}
          restoreFocusRef={scanRef}
        />
      )}
    </section>
  );
};
