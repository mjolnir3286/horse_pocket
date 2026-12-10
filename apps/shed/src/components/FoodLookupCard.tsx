import { ACH } from '../lib/achievements';
import React, { useEffect, useId, useRef, useState } from 'react';
import { Loader2, ScanBarcode, Search, TriangleAlert } from 'lucide-react';
import type { CameraProblem } from '@hp/shared';
import { foodLookup, FOOD_SEARCH_MOCK } from '../config/foodSearch';
import { canReadProductBarcodes, readProductBarcode } from '../lib/barcode';
import { brandOf, cleanQuery, LookupError, normalizeBarcode, QUERY_MAX, readableName, toFoodFields, type FdcFood, type FoodFields } from '../lib/foodSearch';
import { lookUpBarcode } from '../lib/foodBarcode';
import type { FoodItem } from '../lib/storage';
import { BarcodeCameraScanner } from '@hp/shared';
import { SCAN_THRESHOLDS } from '../config/scanThresholds';
import { createRequestLane } from '../lib/requestLane';

/** Wait this long after Search is pressed before asking the relay, so repeated taps send one request. */
export const SEARCH_DEBOUNCE_MS = 350;

/** Shed's camera-problem wording: it offers typing the barcode number, which the shared barcode preset doesn't mention. */
const BARCODE_TEXT = {
  problems: {
    denied: 'Camera access is off. You can type the barcode number.',
    none: 'No camera was found. You can choose a photo of the barcode or type the number.',
    busy: 'The camera is in use by another app. Close it and try again, or type the barcode number.',
    other: 'The camera couldn’t start. You can use your camera app or type the barcode number.',
  },
} as const;

const liveCameraApiAvailable = () =>
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;

function problemText(e: unknown, what: 'search' | 'barcode'): string {
  const p = e instanceof LookupError ? e.problem : 'unavailable';
  if (p === 'offline') return 'You’re offline. Food lookup needs a connection.';
  if (p === 'busy') return 'Too many lookups right now. Try again in a minute.';
  if (p === 'invalid') return what === 'search' ? 'Type 1 to 100 letters to search.' : 'A barcode has 8 to 14 digits.';
  return 'Food lookup isn’t working right now. Try again later, or scan the label.';
}

type Results =
  | { kind: 'idle' }
  /** `more` holds the results already on screen while another page loads. */
  | { kind: 'loading'; query: string; more: FdcFood[]; page: number; totalPages: number }
  | { kind: 'done'; query: string; foods: FdcFood[]; page: number; totalPages: number }
  /** `kept` holds results already on screen when a "More results" request fails. */
  | { kind: 'error'; message: string; kept?: { query: string; foods: FdcFood[]; page: number; totalPages: number } };

type Barcode =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'message'; text: string; warn: boolean }
  /** Neither the saved foods nor USDA have this barcode: offer to enter the food or search by name (#196). */
  | { kind: 'miss' };

/** The second line under a result: its barcode, the serving size USDA lists and the package size, so it can be compared with the package in hand. No dates. */
function resultCodeLine(f: FdcFood): string {
  const code = (f.gtinUpc && normalizeBarcode(f.gtinUpc)) || '';
  const size = f.servingSize != null && f.servingSizeUnit ? `${f.servingSize} ${f.servingSizeUnit.toLowerCase()}` : '';
  return [code ? `Barcode ${code}` : '', size ? `Serving size ${size}` : '', f.packageWeight ? `Package ${f.packageWeight}` : ''].filter(Boolean).join(' · ');
}

/** One line under a result: brand, serving, and calories. */
function resultMeta(f: FdcFood): string {
  const fields = toFoodFields(f);
  const brand = brandOf(f);
  const serving = fields.per100g ? 'per 100 g' : `per ${fields.servingSize || 'serving'} (${fields.servingGrams} g)`;
  const kcal = fields.per.calories != null ? `${fields.per.calories} kcal ` : '';
  return [brand, `${kcal}${serving}`].filter(Boolean).join(' · ');
}

interface Props {
  /** The foods saved on this device. A scanned barcode is looked up here before the cache and USDA. */
  foods: readonly FoodItem[];
  /** Fills the add form. Everything stays editable. */
  onPick: (fields: FoodFields) => void;
  /** A scanned or typed barcode matched a saved food: open it, as picking it from the name suggestions does. */
  onPickSaved: (food: FoodItem) => void;
  /** A barcode lookup started: any earlier unmatched code is forgotten. */
  onLookupStart: () => void;
  /** The barcode is in neither the saved foods nor USDA. The form remembers it for the "scanned code wins" rule. */
  onMiss: (code: string) => void;
  /** The lookup found a food (saved or USDA). Any earlier unmatched code is forgotten. */
  onFound: () => void;
  /** "Enter it myself": move to the food form. */
  onEnterYourself: () => void;
  /** Tells the sheet when the full-screen camera is open, so only one focus trap is live. */
  onCameraOpenChange?: (open: boolean, returnFocusTo: HTMLElement | null) => void;
  /** Achievements (#128): Food Finder after a search comes back, and Beep! when a barcode finds a food. */
  onEarn?: (id: string) => void;
}

/** Search USDA FoodData Central by name or barcode, through the relay. */
export const FoodLookupCard: React.FC<Props> = ({ foods, onPick, onPickSaved, onLookupStart, onMiss, onFound, onEnterYourself, onCameraOpenChange, onEarn }) => {
  const titleId = useId();
  const upcId = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Results>({ kind: 'idle' });
  const [upcText, setUpcText] = useState('');
  const [barcode, setBarcode] = useState<Barcode>({ kind: 'idle' });
  const [canScan, setCanScan] = useState(false);
  const [cameraOpen, setCameraOpenState] = useState(false);
  const [liveCameraOff, setLiveCameraOff] = useState(() => !liveCameraApiAvailable());
  /** Separate lanes: starting a search never cancels a barcode lookup, and the other way round. */
  const searchLane = useRef(createRequestLane());
  const barcodeLane = useRef(createRequestLane());
  const scanRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const pickerInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void canReadProductBarcodes().then((ok) => active && setCanScan(ok));
    return () => {
      active = false;
      searchLane.current.cancel();
      barcodeLane.current.cancel();
    };
  }, []);

  const setCameraOpen = (open: boolean) => {
    setCameraOpenState(open);
    onCameraOpenChange?.(open, scanRef.current);
  };

  const runSearch = (q: string, page: number, before: FdcFood[], totalPages: number) => {
    setResults({ kind: 'loading', query: q, more: before, page: page - 1, totalPages });
    void searchLane.current
      .run((signal) => foodLookup.search(q, page, signal), page === 1 ? SEARCH_DEBOUNCE_MS : 0)
      .then((out) => {
        if (!out) return; // replaced by a newer search, or the card closed
        if (out.ok) {
          onEarn?.(ACH.foodFinder);
          const res = out.value;
          setResults({ kind: 'done', query: q, foods: [...before, ...res.foods], page: res.page, totalPages: res.totalPages });
        } else if (before.length > 0) {
          // A failed "More results" keeps the pages already on screen.
          setResults({ kind: 'error', message: problemText(out.error, 'search'), kept: { query: q, foods: before, page: page - 1, totalPages } });
        } else {
          setResults({ kind: 'error', message: problemText(out.error, 'search') });
        }
      });
  };

  const onSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const q = cleanQuery(query);
    if (!q) {
      setResults({ kind: 'error', message: 'Type a food to search for.' });
      return;
    }
    const shownQuery = results.kind === 'done' ? results.query : results.kind === 'error' ? results.kept?.query : undefined;
    if (shownQuery === q) return; // already showing these; after a failed "More results", that button retries
    runSearch(q, 1, [], 1);
  };

  const pick = (f: FdcFood, how: 'search' | 'barcode') => {
    const fields = toFoodFields(f);
    onPick(fields);
    if (how === 'barcode') onEarn?.(ACH.beep);
    if (how === 'search') setResults({ kind: 'idle' });
    const note = fields.per100g ? ' Values are for 100 g, so check the serving.' : ' Check the numbers before adding.';
    // The package size is shown, not saved, and kept out of the name (#208).
    const pack = f.packageWeight ? ` Package ${f.packageWeight}.` : '';
    setBarcode({ kind: 'message', text: `Filled in ${fields.name}.${pack}${note}`, warn: false });
  };

  const lookUp = (raw: string) => {
    const code = normalizeBarcode(raw);
    if (!code) {
      setBarcode({ kind: 'message', text: 'A barcode has 8 to 14 digits.', warn: true });
      return;
    }
    setUpcText(code);
    onLookupStart();
    setBarcode({ kind: 'loading' });
    // Saved foods first (no network), then the device cache and USDA.
    void barcodeLane.current.run((signal) => lookUpBarcode(code, foods, foodLookup, signal)).then((out) => {
      if (!out) return; // replaced by a newer lookup, or the card closed
      if (!out.ok) {
        setBarcode({ kind: 'message', text: problemText(out.error, 'barcode'), warn: true });
      } else if (out.value.source === 'saved') {
        onFound();
        onPickSaved(out.value.food);
        setBarcode({ kind: 'message', text: `Found ${out.value.food.name} in your saved foods.`, warn: false });
      } else if (out.value.source === 'usda') {
        onFound();
        pick(out.value.food, 'barcode');
      } else {
        onMiss(code);
        setBarcode({ kind: 'miss' });
      }
    });
  };

  const readPhoto = async (photo: Blob) => {
    barcodeLane.current.cancel(); // a photo replaces a typed lookup still in flight
    setBarcode({ kind: 'loading' });
    try {
      const code = await readProductBarcode(photo);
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

  const shown = results.kind === 'done' ? results.foods : results.kind === 'loading' ? results.more : results.kind === 'error' ? results.kept?.foods ?? [] : [];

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
          ref={searchRef}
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
        {results.kind === 'error' && !results.kept && (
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
                  {resultCodeLine(f) && <span className="entry-meta">{resultCodeLine(f)}</span>}
                </button>
              </li>
            ))}
          </ul>
          {(results.kind === 'loading' && results.more.length > 0) ||
          (results.kind === 'done' && results.page < results.totalPages) ||
          (results.kind === 'error' && results.kept && results.kept.page < results.kept.totalPages) ? (
            <button
              type="button"
              className="ghost-btn lookup-more"
              disabled={results.kind === 'loading'}
              onClick={() => {
                const r = results.kind === 'done' ? results : results.kind === 'error' ? results.kept : undefined;
                if (r) runSearch(r.query, r.page + 1, r.foods, r.totalPages);
              }}
            >
              {results.kind === 'loading' ? <Loader2 size={15} className="spin" aria-hidden="true" /> : null} More results
            </button>
          ) : null}
          {results.kind === 'error' && results.kept && (
            <p className="scan-line text-danger lookup-more-error" role="status">
              <TriangleAlert size={16} aria-hidden="true" /> {results.message}
            </p>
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
          placeholder="e.g. 012345678905"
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
        {barcode.kind === 'miss' && (
          <>
            <p className="scan-line text-danger">
              <TriangleAlert size={16} aria-hidden="true" /> This barcode isn’t in the USDA database yet.
            </p>
            <p className="muted small">Enter the food yourself, or search by name.</p>
            <div className="lookup-miss-actions">
              <button type="button" className="secondary-btn" onClick={onEnterYourself}>
                Enter it myself
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  searchRef.current?.focus();
                  searchRef.current?.scrollIntoView({ block: 'center' });
                }}
              >
                Search by name
              </button>
            </div>
          </>
        )}
      </div>

      {cameraOpen && (
        <BarcodeCameraScanner
          thresholds={SCAN_THRESHOLDS}
          text={BARCODE_TEXT}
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
