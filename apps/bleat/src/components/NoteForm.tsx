import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { useSyncExternalStore } from 'react';
import { Bold, Code, IndentDecrease, IndentIncrease, List, ListChecks, ListOrdered, Mic, Plus, Square, TriangleAlert } from 'lucide-react';
import { FullScreenView, ProgressRing, TrashDeleteButton, newId, progressOf } from '@hp/shared';
import { TAG_NAME_MAX, TEXT_MAX, TITLE_MAX, findTagByName, firstLine, type Note, type Tag } from '../lib/data';
import { appendDictation } from '../lib/dictation';
import { continueListOnEnter, indentLines, outdentLines, toggleBold, toggleCode, toggleLineFormat, type Edit } from '../lib/format';
import { useLiveListening } from '../speech/useLiveListening';
import { MIC_BLOCKED_NOTE } from '../config/text';
import { TagDot } from './TagDot';

export interface NoteDraft {
  title: string;
  text: string;
  tags: string[];
}

interface NoteFormProps {
  /** The note being edited, or null for a new one. */
  note: Note | null;
  /** Starts the form filled in (a note that was just transcribed). */
  initial?: NoteDraft;
  tags: readonly Tag[];
  /** Disabled when the device can't do speech-to-text or has no mic. */
  micAvailable: boolean;
  /** `dictated` is true when dictation in the form added text to the note. */
  onSave: (draft: NoteDraft, newTags: Tag[], dictated: boolean) => void;
  onDelete?: (note: Note) => void;
  onCancel: () => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Add or edit a note: a full-screen view on every size, with Shed's form buttons. The title is optional: the first line
 * is the title until the user sets one. Tags can be picked or created here, but not renamed or deleted.
 * The mic button dictates straight into the note field (#329).
 * A slim formatting bar sits under the note field (#336): checklists, lists, bold, indent and code.
 * While the on-screen keyboard is open, the bar moves to sit just above it.
 */
export function NoteForm({ note, initial, tags, micAvailable, onSave, onDelete, onCancel, restoreFocusRef }: NoteFormProps) {
  const fieldId = useId();
  const [draft, setDraftState] = useState<NoteDraft>(() => initial ?? { title: note?.title ?? '', text: note?.text ?? '', tags: note?.tags ?? [] });
  const draftRef = useRef(draft);
  const setDraft = (update: (d: NoteDraft) => NoteDraft) => {
    draftRef.current = update(draftRef.current);
    setDraftState(draftRef.current);
  };
  const [newTags, setNewTags] = useState<Tag[]>([]);
  const [tagName, setTagName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dictated = useRef(false);
  const closing = useRef(false);

  const listeningState = useLiveListening({
    onText: (text) => {
      if (text.trim() !== '') dictated.current = true;
      setDraft((d) => ({ ...d, text: appendDictation(d.text, text, TEXT_MAX) }));
    },
    onFinished: () => undefined,
    onError: setError,
  });
  const { phase, level, blockedNote } = listeningState;

  const allTags = [...tags, ...newTags];
  const toggle = (id: string) =>
    setDraft((d) => ({ ...d, tags: d.tags.includes(id) ? d.tags.filter((t) => t !== id) : [...d.tags, id] }));

  const addTag = () => {
    const name = tagName.trim().replace(/\s+/g, ' ');
    if (!name) return;
    const existing = findTagByName(allTags, name);
    const tag = existing ?? { id: newId(), name, color: null };
    if (!existing) setNewTags((t) => [...t, tag]);
    setDraft((d) => (d.tags.includes(tag.id) ? d : { ...d, tags: [...d.tags, tag.id] }));
    setTagName('');
  };

  const usedNewTags = () => newTags.filter((t) => draftRef.current.tags.includes(t.id));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (closing.current) return;
    closing.current = true;
    // Listening stops and the last words are transcribed before saving, so none are lost.
    await listeningState.stopForClose();
    onSave(draftRef.current, usedNewTags(), dictated.current);
  };

  const cancel = async () => {
    if (closing.current) return;
    closing.current = true;
    listeningState.cancelWork();
    onCancel();
  };

  const remove = (target: Note) => {
    if (closing.current) return;
    closing.current = true;
    listeningState.cancelWork();
    onDelete?.(target);
  };

  // ---- Formatting bar and smart Enter (#336) ----
  const textRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelection = useRef<{ start: number; end: number } | null>(null);
  const [bodyFocused, setBodyFocused] = useState(false);
  const keyboardInset = useKeyboardInset(bodyFocused);

  const applyEdit = (edit: Edit | null) => {
    if (!edit) return;
    if (edit.text.length > TEXT_MAX) return;
    setDraft((d) => ({ ...d, text: edit.text }));
    pendingSelection.current = { start: edit.start, end: edit.end };
  };

  useLayoutEffect(() => {
    const sel = pendingSelection.current;
    const el = textRef.current;
    if (!sel || !el) return;
    pendingSelection.current = null;
    el.focus({ preventScroll: true });
    el.setSelectionRange(sel.start, sel.end);
  });

  const withSelection = (fn: (text: string, start: number, end: number) => Edit | null) => {
    const el = textRef.current;
    const text = draftRef.current.text;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    applyEdit(fn(text, start, end));
  };

  const onBodyKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.nativeEvent.isComposing) return;
    const el = e.currentTarget;
    const next = continueListOnEnter(draftRef.current.text, el.selectionStart, el.selectionEnd);
    if (!next) return;
    e.preventDefault();
    applyEdit(next);
  };

  const tools: { label: string; icon: ReactNode; run: (text: string, start: number, end: number) => Edit }[] = [
    { label: 'Checklist', icon: <ListChecks size={18} aria-hidden="true" />, run: (t, s, e) => toggleLineFormat(t, s, e, 'check') },
    { label: 'Bullet list', icon: <List size={18} aria-hidden="true" />, run: (t, s, e) => toggleLineFormat(t, s, e, 'bullet') },
    { label: 'Numbered list', icon: <ListOrdered size={18} aria-hidden="true" />, run: (t, s, e) => toggleLineFormat(t, s, e, 'number') },
    { label: 'Bold', icon: <Bold size={18} aria-hidden="true" />, run: toggleBold },
    { label: 'Indent', icon: <IndentIncrease size={18} aria-hidden="true" />, run: indentLines },
    { label: 'Outdent', icon: <IndentDecrease size={18} aria-hidden="true" />, run: outdentLines },
    { label: 'Code', icon: <Code size={18} aria-hidden="true" />, run: toggleCode },
  ];

  const listening = phase.kind === 'listening';
  const preparing = phase.kind === 'downloading' || phase.kind === 'loading';
  const micLabel = listening ? 'Stop dictating' : 'Dictate into this note';

  return (
    // The shared full-screen view (#404): pinned back arrow on top, pinned Delete / Cancel / Save below.
    <FullScreenView
      open
      onClose={() => void cancel()}
      kicker={note ? 'Edit' : 'New'}
      title="Note"
      className="note-screen note-form-screen"
      restoreFocusRef={restoreFocusRef}
      footer={
        <div className="hp-form-actions">
          {note && onDelete && <TrashDeleteButton label="Delete note" onClick={() => remove(note)} />}
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={() => void cancel()}>
            Cancel
          </button>
          <button type="submit" form={fieldId} className="primary-btn">
            Save
          </button>
        </div>
      }
    >
      <form id={fieldId} className="note-form" onSubmit={(e) => void submit(e)} noValidate>
          <label className="hp-field">
            <span className="hp-field-label">Title</span>
            <input
              className="hp-input"
              value={draft.title}
              maxLength={TITLE_MAX}
              placeholder={firstLine(draft.text) || 'First line of the note'}
              autoComplete="off"
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            />
          </label>

          <div className="hp-field note-text-field">
            <div className="note-text-head">
              <label className="hp-field-label" htmlFor={`${fieldId}-text`}>
                Note
              </label>
              <button
                type="button"
                className={`ghost-btn icon-btn note-mic${listening ? ' is-listening' : ''}`}
                style={{ '--level': String(level) } as CSSProperties}
                aria-label={micLabel}
                title={micLabel}
                aria-pressed={listening}
                disabled={!micAvailable}
                aria-disabled={preparing || phase.kind === 'finishing' || undefined}
                onClick={() => {
                  // Getting ready or finishing: ignore taps, but keep the progress ring at full strength.
                  if (preparing || phase.kind === 'finishing') return;
                  if (listening) listeningState.stopListening();
                  else {
                    setError(null);
                    void listeningState.startListening();
                  }
                }}
              >
                {phase.kind === 'downloading' ? (
                  <ProgressRing value={progressOf(phase.progress.loaded, phase.progress.total)} label="Downloading the speech model" size={34} icon={<Mic size={16} />} />
                ) : preparing ? (
                  <ProgressRing value={null} label="Getting speech-to-text ready" size={34} icon={<Mic size={16} />} />
                ) : phase.kind === 'finishing' ? (
                  <ProgressRing value={null} label="Finishing the last words" size={34} icon={<Square size={12} />} />
                ) : (
                  <>
                    {listening && <span className="level-glow" aria-hidden="true" />}
                    {listening ? <Square size={16} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
                  </>
                )}
              </button>
            </div>
            {(error || blockedNote) && (
              <p className="voice-warning note-mic-warning" role="alert">
                <TriangleAlert size={16} aria-hidden="true" /> {blockedNote ? MIC_BLOCKED_NOTE : error}
              </p>
            )}
            <textarea
              id={`${fieldId}-text`}
              className="hp-input note-text"
              value={draft.text}
              maxLength={TEXT_MAX}
              ref={textRef}
              onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
              onKeyDown={onBodyKeyDown}
              onFocus={() => setBodyFocused(true)}
              onBlur={() => setBodyFocused(false)}
            />
            <div
              className={`note-toolbar${keyboardInset > 0 ? ' is-floating' : ''}`}
              style={keyboardInset > 0 ? { bottom: keyboardInset } : undefined}
              role="toolbar"
              aria-label="Formatting"
              aria-controls={`${fieldId}-text`}
            >
              {tools.map((tool) => (
                <button
                  key={tool.label}
                  type="button"
                  className="ghost-btn icon-btn note-tool"
                  aria-label={tool.label}
                  title={tool.label}
                  // Keeps focus and the selection in the note field, and the on-screen keyboard open.
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => withSelection(tool.run)}
                >
                  {tool.icon}
                </button>
              ))}
            </div>
          </div>

          <fieldset className="hp-field tag-picker">
            <legend className="hp-field-label">Tags</legend>
            {allTags.length > 0 && (
              <div className="hp-chip-scroll tag-choices" role="group" aria-label="Tags">
                {allTags.map((tag) => {
                  const on = draft.tags.includes(tag.id);
                  return (
                    <button key={tag.id} type="button" className={on ? 'filter-chip active' : 'filter-chip'} aria-pressed={on} onClick={() => toggle(tag.id)}>
                      <TagDot color={tag.color} />
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="tag-new">
              <input
                className="hp-input"
                value={tagName}
                maxLength={TAG_NAME_MAX}
                placeholder="New tag"
                aria-label="New tag"
                autoComplete="off"
                onChange={(e) => setTagName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
              />
              <button type="button" className="secondary-btn" onClick={addTag} disabled={!tagName.trim()}>
                <Plus size={16} aria-hidden="true" /> Add
              </button>
            </div>
          </fieldset>

      </form>
    </FullScreenView>
  );
}

/**
 * How many pixels of the layout bottom are covered by the on-screen keyboard, from the visual viewport.
 * 0 when no keyboard is open (or the browser has no visual viewport).
 */
function subscribeViewport(onChange: () => void): () => void {
  const vv = window.visualViewport;
  if (!vv) return () => undefined;
  vv.addEventListener('resize', onChange);
  vv.addEventListener('scroll', onChange);
  return () => {
    vv.removeEventListener('resize', onChange);
    vv.removeEventListener('scroll', onChange);
  };
}

function readKeyboardInset(): number {
  const vv = window.visualViewport;
  if (!vv) return 0;
  const covered = window.innerHeight - vv.height - vv.offsetTop;
  // Small differences come from browser bars, not a keyboard.
  return covered > 120 ? Math.round(covered) : 0;
}

/**
 * How many pixels of the layout bottom are covered by the on-screen keyboard, from the visual viewport.
 * 0 when the note field isn't focused, no keyboard is open, or the browser has no visual viewport.
 */
function useKeyboardInset(active: boolean): number {
  const inset = useSyncExternalStore(subscribeViewport, readKeyboardInset, () => 0);
  return active ? inset : 0;
}
