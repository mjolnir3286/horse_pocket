import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Contact, FileUp, Smartphone, UserPlus } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import { contactPicker, loadFromPhone, loadVcfFile, type ImportDefsArg } from '../lib/contactImport';
import type { ImportPreview } from '../lib/vcard';
import type { Person } from '../lib/people';

/** Where the + button's mini add card is: the Add chooser, or the Import contacts choices inside the same card. */
export type AddStep = 'choose' | 'import';

interface Props {
  step: AddStep;
  onStep: (step: AddStep) => void;
  onAddPerson: () => void;
  people: readonly Person[];
  tagNames: readonly string[];
  defs: ImportDefsArg;
  /** Contacts were read: close the card and open the review. */
  onPreview: (preview: ImportPreview) => void;
  onClose: () => void;
}

/** True while a popstate (Android Back, or the browser Back button) is being handled, so the card can tell Back from its X. */
let inPopState = false;
if (typeof window !== 'undefined') {
  window.addEventListener(
    'popstate',
    () => {
      inPopState = true;
      // Cleared after this task's microtasks, since the sheet's close can run in a microtask after popstate.
      setTimeout(() => {
        inPopState = false;
      }, 0);
    },
    true
  );
}

/** A `←` Back button moved into the card's pinned header, before the title (ModalSheet has no back slot of its own). */
function HeaderBack({ onBack }: { onBack: () => void }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [header, setHeader] = useState<Element | null>(null);
  useLayoutEffect(() => {
    setHeader(anchor.current?.closest('.modal-sheet')?.querySelector('.sheet-header') ?? null);
  }, []);
  return (
    <>
      <span ref={anchor} hidden />
      {header &&
        createPortal(
          <button type="button" className="ghost-btn icon-btn add-sheet-back" aria-label="Back" title="Back" onClick={onBack}>
            <ArrowLeft size={20} aria-hidden="true" />
          </button>,
          header
        )}
    </>
  );
}

/**
 * The + button's mini add card, like Shed's two-step one: Add person or Import contacts, then (for Import contacts)
 * From phone or Choose file in the same card. `←` and Back return to the chooser; the X, Escape, and a backdrop tap close it.
 */
export function AddSheet({ step, onStep, onAddPerson, people, tagNames, defs, onPreview, onClose }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const picker = contactPicker();

  if (step === 'choose') {
    return (
      <ModalSheet key={step} open onClose={onClose} kicker="Stable" title="Add" dismissStyle="x" className="add-sheet">
        <div className="add-choices" role="group" aria-label="What to add">
          <button type="button" className="card add-choice" onClick={onAddPerson}>
            <UserPlus size={22} aria-hidden="true" />
            <span>Add person</span>
          </button>
          <button type="button" className="card add-choice" onClick={() => onStep('import')}>
            <Contact size={22} aria-hidden="true" />
            <span>Import contacts</span>
          </button>
        </div>
      </ModalSheet>
    );
  }

  const back = () => onStep('choose');

  const finish = (result: Awaited<ReturnType<typeof loadVcfFile>>) => {
    if (result.kind === 'preview') onPreview(result.preview);
    else if (result.kind === 'error') setError(result.message);
    // Cancelled: stay on this step.
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      finish(await loadVcfFile(file, people, tagNames, defs));
    } finally {
      setBusy(false);
    }
  };

  const pick = async () => {
    if (!picker) return;
    setError('');
    finish(await loadFromPhone(picker, people, tagNames, defs));
  };

  return (
    <ModalSheet
      key={step}
      open
      // Back returns to the Add chooser; the X, Escape, and a backdrop tap close the whole card.
      onClose={() => (inPopState ? back() : onClose())}
      kicker="Stable"
      title="Import contacts"
      dismissStyle="x"
      className="add-sheet has-back"
    >
      <HeaderBack onBack={back} />
      <div className="add-choices" role="group" aria-label="Where to import from">
        {picker && (
          <button type="button" className="card add-choice" disabled={busy} onClick={() => void pick()}>
            <Smartphone size={22} aria-hidden="true" />
            <span>From phone</span>
          </button>
        )}
        <button type="button" className="card add-choice" disabled={busy} onClick={() => fileRef.current?.click()}>
          <FileUp size={22} aria-hidden="true" />
          <span>Choose file</span>
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".vcf,.vcard,text/vcard,text/x-vcard"
        hidden
        onChange={(e) => {
          void readFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error && (
        <p className="hp-form-error add-sheet-error" role="alert">
          {error}
        </p>
      )}
    </ModalSheet>
  );
}
