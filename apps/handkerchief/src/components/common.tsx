import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { FileUp, Home } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import { drawThumb } from '../lib/render';
import type { BuiltIn } from '../lib/catalog';
import { NAME_MAX, type Creation } from '../lib/data';
import { MAX_FILE_CHARS } from '../lib/share';

export function Thumb({ piece, size = 72 }: { piece: Creation | BuiltIn; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawThumb(ref.current, piece, size);
  }, [piece, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden="true" />;
}

export function ImportButton({ onText, label = 'Import' }: { onText: (text: string) => void; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onText(file.size > MAX_FILE_CHARS ? '' : await file.text().catch(() => ''));
  };
  return (
    <>
      <button type="button" className="secondary-btn hk-btn" onClick={() => input.current?.click()}>
        <FileUp size={17} aria-hidden="true" />
        <span>{label}</span>
      </button>
      <input ref={input} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={(e) => void pick(e)} />
    </>
  );
}

/** The small round way back to the start screen, left of a view's title. */
export function HomeButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="ghost-btn icon-btn hk-home" aria-label="Back to start screen" title="Start screen" onClick={onClick}>
      <Home size={18} aria-hidden="true" />
    </button>
  );
}

export interface NameRequest {
  title: string;
  value: string;
  save: (name: string) => void;
}

export function NameSheet({ request, onClose }: { request: NameRequest | null; onClose: () => void }) {
  return request ? <NameForm key={request.title + request.value} request={request} onClose={onClose} /> : null;
}

function NameForm({ request, onClose }: { request: NameRequest; onClose: () => void }) {
  const [name, setName] = useState(request.value);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    request.save(name.trim());
    onClose();
  };
  return (
    <ModalSheet open onClose={onClose} kicker="Handkerchief" title={request.title} showDismissButton={false}>
      <form onSubmit={submit}>
        <input className="hp-input hk-name" aria-label="Name" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} />
        <div className="sheet-actions">
          <button type="button" className="ghost-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn">
            Save
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
