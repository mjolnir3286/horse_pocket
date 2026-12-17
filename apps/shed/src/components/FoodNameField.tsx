import React, { useEffect, useId, useRef, useState } from 'react';
import { Camera, Loader2, ScanBarcode, Search, TriangleAlert } from 'lucide-react';
import { BarcodeCameraScanner, type CameraProblem } from '@hp/shared';
import { ACH } from '../lib/achievements';
import { foodLookup, FOOD_SEARCH_MOCK } from '../config/foodSearch';
import { canReadProductBarcodes, readProductBarcode } from '../lib/barcode';
import { brandOf, cleanQuery, LookupError, normalizeBarcode, QUERY_MAX, readableName, toFoodFields, type FdcFood, type FoodFields } from '../lib/foodSearch';
import { lookUpBarcode } from '../lib/foodBarcode';
import type { FoodItem } from '../lib/storage';
import { SCAN_THRESHOLDS } from '../config/scanThresholds';
import { createRequestLane } from '../lib/requestLane';
import { CAMERA_BLOCKED_NOTE, type CameraAccess } from '../lib/cameraAccess';

/** Wait this long after Search is pressed before asking the relay, so repeated taps send one request. */
export const SEARCH_DEBOUNCE_MS = 350;

/** Camera only (#260): no camera-app or photo fallbacks, so the problem text offers none. */
const BARCODE_TEXT = {
  problems: {
    denied: CAMERA_BLOCKED_NOTE,
    none: 'No camera was found.',
    busy: 'The camera is in use by another app. Close it and try again.',
    other: 'The camera couldn’t start. Try again.',
  },
} as const;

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
  /** Neither the saved foods nor USDA have this barcode (#196). The number is put in the form's Barcode field. */
  | { kind: 'miss' };

/** The second line under a result: its barcode, the serving size USDA lists and the package size. No dates. */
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
  name: string;
  onNameChange: (name: string) => void;
  nameRef: React.RefObject<HTMLInputElement | null>;
  /** Saved foods matching the typed name (no network), shown while typing. */
  savedMatches: readonly FoodItem[];
  /** The foods saved on this device. A scanned barcode is looked up here before the cache and USDA. */
  foods: readonly FoodItem[];
  /** Fills the form from a search or barcode result. Everything stays editable. */
  onPick: (fields: FoodFields) => void;
  /** A saved food was picked or matched a scanned barcode: open it. */
  onPickSaved: (food: FoodItem) => void;
  /** A barcode lookup started: any earlier unmatched code is forgotten. */
  onLookupStart: () => void;
  /** The barcode is in neither the saved foods nor USDA: the form keeps the number. */
  onMiss: (code: string) => void;
  /** The lookup found a food (saved or USDA). */
  onFound: () => void;
  camera: CameraAccess;
  /** Opens the label camera (the form owns label reading). */
  onScanLabel: () => void;
  labelBusy: boolean;
  /** Tells the sheet when the full-screen camera is open, so only one focus trap is live. */
  onCameraOpenChange?: (open: boolean, returnFocusTo: HTMLElement | null) => void;
  /** Achievements (#128): Food Finder after a search comes back, and Beep! when a barcode finds a food. */
  onEarn?: (id: string) => void;
  /** The label button, so focus can return to it after the label camera closes. */
  labelButtonRef: React.RefObject<HTMLButtonElement | null>;
}

/**
 * The food name, which doubles as the search (#260): Search looks it up in USDA FoodData Central through
 * the relay, on tap only. The barcode and label buttons open the camera, and are shown only when there is one.
 */
export const FoodNameField: React.FC<Props> = ({
  name,
  onNameChange,
  nameRef,
  savedMatches,
  foods,
  onPick,
  onPickSaved,
  onLookupStart,
  onMiss,
  onFound,
  camera,
  onScanLabel,
  labelBusy,
  onCameraOpenChange,
  onEarn,
  labelButtonRef,
}) => {
  const nameId = useId();
  const [results, setResults] = useState<Results>({ kind: 'idle' });
  const [barcode, setBarcode] = useState<Barcode>({ kind: 'idle' });
  const [canScan, setCanScan] = useState(false);
  const [cameraOpen, setCameraOpenState] = useState(false);
  /** Separate lanes: starting a search never cancels a barcode lookup, and the other way round. */
  const searchLane = useRef(createRequestLane());
  const barcodeLane = useRef(createRequestLane());
  const scanRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    void canReadProductBarcodes().then((ok) => active && setCanScan(ok));
    const search = searchLane.current;
    const lookups = barcodeLane.current;
    return () => {
      active = false;
      search.cancel();
      lookups.cancel();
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
        if (!out) return; // replaced by a newer search, or the form closed
        if (out.ok) {
          onEarn?.(ACH.foodFinder);
          const res = out.value;
          setResults({ kind: 'done', query: q, foods: [...before, ...res.foods], page: res.page, totalPages: res.totalPages });
        } else if (before.length > 0) {
          setResults({ kind: 'error', message: problemText(out.error, 'search'), kept: { query: q, foods: before, page: page - 1, totalPages } });
        } else {
          setResults({ kind: 'error', message: problemText(out.error, 'search') });
        }
      });
  };

  const search = () => {
    const q = cleanQuery(name).slice(0, QUERY_MAX);
    if (!q) {
      setResults({ kind: 'error', message: 'Type a food to search for.' });
      nameRef.current?.focus();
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
    setResults({ kind: 'idle' });
    const note = fields.per100g ? ' Values are for 100 g, so check the serving.' : ' Check the numbers before adding.';
    // The package size is shown, not saved, and kept out of the name (#208).
    const pack = f.packageWeight ? ` Package ${f.packageWeight}.` : '';
    setBarcode({ kind: 'message', text: `Filled in ${fields.name}.${pack}${note}`, warn: false });
  };

  const pickSaved = (food: FoodItem) => {
    setResults({ kind: 'idle' });
    setBarcode({ kind: 'idle' });
    onPickSaved(food);
  };

  const lookUp = (raw: string) => {
    const code = normalizeBarcode(raw);
    if (!code) {
      setBarcode({ kind: 'message', text: 'A barcode has 8 to 14 digits.', warn: true });
      return;
    }
    onLookupStart();
    setBarcode({ kind: 'loading' });
    // Saved foods first (no network, keeps the person's own corrections), then the device cache and USDA.
    void barcodeLane.current.run((signal) => lookUpBarcode(code, foods, foodLookup, signal)).then((out) => {
      if (!out) return;
      if (!out.ok) {
        setBarcode({ kind: 'message', text: problemText(out.error, 'barcode'), warn: true });
      } else if (out.value.source === 'saved') {
        onFound();
        setResults({ kind: 'idle' });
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
    barcodeLane.current.cancel();
    setBarcode({ kind: 'loading' });
    try {
      const code = await readProductBarcode(photo);
      if (code) lookUp(code);
      else setBarcode({ kind: 'message', text: 'Couldn’t read a barcode. Fill the frame with it and try again.', warn: true });
    } catch (e) {
      console.error(e);
      setBarcode({ kind: 'message', text: 'Couldn’t read a barcode. Fill the frame with it and try again.', warn: true });
    }
  };

  const openScanner = async () => {
    if (await camera.beforeOpen()) setCameraOpen(true);
  };
  const openLabel = async () => {
    if (await camera.beforeOpen()) onScanLabel();
  };

  const shown = results.kind === 'done' ? results.foods : results.kind === 'loading' ? results.more : results.kind === 'error' ? (results.kept?.foods ?? []) : [];
  const showSaved = savedMatches.length > 0 && shown.length === 0;

  return (
    <div className="food-name-field">
      <label className="field-label" htmlFor={nameId}>
        Food name
      </label>
      <div className="lookup-row">
        <input
          id={nameId}
          ref={nameRef}
          className="input"
          value={name}
          placeholder="e.g. Greek yogurt"
          autoComplete="off"
          enterKeyHint="search"
          onChange={(e) => onNameChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter searches rather than adding the food: the search runs on a tap or the keyboard's search key.
            if (e.key === 'Enter') {
              e.preventDefault();
              search();
            }
          }}
        />
        <button
          type="button"
          className="secondary-btn icon-only"
          aria-label="Search foods"
          title="Search foods"
          disabled={results.kind === 'loading' && results.more.length === 0}
          onClick={search}
        >
          <Search size={18} aria-hidden="true" />
        </button>
        {camera.available && canScan && (
          <button
            ref={scanRef}
            type="button"
            className="secondary-btn icon-only"
            aria-label="Scan barcode"
            title="Scan barcode"
            disabled={barcode.kind === 'loading'}
            onClick={() => void openScanner()}
          >
            <ScanBarcode size={18} aria-hidden="true" />
          </button>
        )}
        {camera.available && (
          <button
            ref={labelButtonRef}
            type="button"
            className="secondary-btn icon-only"
            aria-label="Scan Nutrition Facts label"
            title="Scan Nutrition Facts label"
            disabled={labelBusy}
            onClick={() => void openLabel()}
          >
            <Camera size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      <p className="muted small lookup-note">
        {FOOD_SEARCH_MOCK ? 'Sample foods for testing. Nothing is sent.' : 'From USDA FoodData Central. Only what you type or the barcode number is sent.'}
      </p>

      {camera.blocked && (
        <p className="scan-line text-danger" role="status">
          <TriangleAlert size={16} aria-hidden="true" /> {CAMERA_BLOCKED_NOTE}
        </p>
      )}

      <p className="visually-hidden" role="status">
        {showSaved ? `${savedMatches.length} saved ${savedMatches.length === 1 ? 'food matches' : 'foods match'}. Tab to choose one.` : ''}
      </p>
      {showSaved && (
        <ul className="suggest-list" aria-label="Saved foods that match">
          {savedMatches.map((f) => (
            <li key={f.id}>
              <button type="button" className="suggest-row" onClick={() => pickSaved(f)}>
                <span className="entry-name">{f.name}</span>
                <span className="entry-meta">{f.per.calories ?? '–'} kcal{f.servingSize ? ` per ${f.servingSize}` : ' per serving'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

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
          <p className="scan-line text-danger">
            <TriangleAlert size={16} aria-hidden="true" /> This barcode isn’t in the USDA database yet. Enter the food yourself, or search by name.
          </p>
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
            camera.report(problem);
            if (problem === 'denied' || problem === 'none') setCameraOpen(false);
          }}
          restoreFocusRef={scanRef}
        />
      )}
    </div>
  );
};
