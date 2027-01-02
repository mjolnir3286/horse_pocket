import React, { useEffect, useState } from 'react';
import { ConfirmSheet, FullScreenView, ReorderableList, TrashDeleteButton } from '@hp/shared';
import { Check, Palette, Pencil, Plus, Save } from 'lucide-react';
import { HUE_PALETTE, hueCss, nextUnusedHue, parseHue } from '../lib/colors';
import {
  FIELD_KINDS,
  addField,
  countedFields,
  MAX_CUSTOM_FIELDS,
  assignMissingTitleColors,
  countFieldValues,
  deleteField,
  deleteType,
  renameField,
  renameType,
  type FieldKind,
  type JournalData,
  type JournalField,
  type JournalType,
} from '../lib/journal';
import { newId } from '@hp/shared/ids';

interface JournalTypesSheetProps {
  open: boolean;
  journal: JournalData;
  onChange: (journal: JournalData) => void;
  onClose: () => void;
}

const colorOptions = HUE_PALETTE.map((hue, i) => ({
  value: String(hue),
  label: `Color ${i + 1}`,
  color: hueCss(hue),
}));

export const JournalTypesSheet: React.FC<JournalTypesSheetProps> = ({ open, journal, onChange, onClose }) => {
  const [editing, setEditing] = useState<JournalType | null>(null);
  const [pendingType, setPendingType] = useState<JournalType | null>(null);
  const [pendingField, setPendingField] = useState<{ type: JournalType; field: JournalField } | null>(null);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeHue, setNewTypeHue] = useState<string | null>(null);
  const [newColorOpen, setNewColorOpen] = useState(false);
  const [colorPick, setColorPick] = useState<string | null>(null);
  const [addingField, setAddingField] = useState(false);
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldKind, setNewFieldKind] = useState<FieldKind>('short');
  const [choiceDrafts, setChoiceDrafts] = useState<Record<string, string>>({});
  const [typeNameDrafts, setTypeNameDrafts] = useState<Record<string, string>>({});
  const [fieldNameDrafts, setFieldNameDrafts] = useState<Record<string, string>>({});

  const closeAll = () => {
    setEditing(null);
    setPendingType(null);
    setPendingField(null);
    onClose();
  };

  const liveEditing = open && editing ? journal.types.find((t) => t.id === editing.id) ?? editing : null;

  useEffect(() => {
    if (!open || !editing) return;
    const closeEverything = () => {
      setEditing(null);
      setPendingType(null);
      setPendingField(null);
      onClose();
    };
    const leaveEditor = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      if (target.closest('.primary-nav .nav-tab')) return true;
      const item = target.closest('.drawer-panel .drawer-item, .drawer-panel .drawer-data-btn, .drawer-panel .menu-setting');
      return Boolean(item && !item.classList.contains('drawer-portal-link'));
    };
    const onClick = (event: MouseEvent) => {
      if (leaveEditor(event.target)) closeEverything();
    };
    const onPointerUp = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('.primary-nav')) window.setTimeout(closeEverything, 0);
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointerup', onPointerUp);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerup', onPointerUp);
    };
  }, [open, editing, onClose]);

  const applyTypes = (types: JournalType[], extra: Partial<JournalData> = {}) =>
    onChange({
      ...journal,
      ...extra,
      types,
      filter: (extra.filter ?? journal.filter).filter((id) => types.some((t) => t.id === id)),
    });

  return (
    <>
      <FullScreenView
        open={open && !liveEditing}
        onClose={closeAll}
        kicker="Menu"
        title="Journal types"
        className="hp-item-manager hp-item-manager-full hp-tag-manager"
        layout="chrome"
      >
        <div className="hp-item-manager-add">
          <div className="hp-item-manager-line">
            <input className="hp-input" placeholder="New type" aria-label="New type" value={newTypeName} onChange={(e) => setNewTypeName(e.target.value)} />
            <button type="button" className="ghost-btn icon-btn hp-tag-manager-new-color" aria-label="Color of the new type" title="Color" aria-expanded={newColorOpen} onClick={() => setNewColorOpen((v) => !v)}>
              {newTypeHue ? <span className="hp-tag-manager-dot" style={{ background: hueCss(Number(newTypeHue)) }} /> : <Palette size={18} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="secondary-btn hp-item-manager-add-btn"
              onClick={() => {
                const name = newTypeName.trim();
                if (!name) return;
                if (journal.types.some((t) => t.name.trim().toLowerCase() === name.toLowerCase())) return;
                const hue = newTypeHue ? parseHue(newTypeHue, nextUnusedHue(journal.types.map((t) => t.hue))) : nextUnusedHue(journal.types.map((t) => t.hue));
                const type: JournalType = { id: newId(), name, builtIn: false, trackByTitle: false, logAgain: false, hue, fields: [] };
                onChange({ ...journal, types: [...journal.types, type], filter: [...journal.filter, type.id] });
                setNewTypeName('');
                setNewTypeHue(null);
                setNewColorOpen(false);
              }}
            >
              <Plus size={16} aria-hidden="true" /> Add
            </button>
          </div>
          {newColorOpen && (
            <div className="hp-tag-manager-new-swatches">
            <div className="hp-tag-swatches" role="group" aria-label="Color of the new type">
              {colorOptions.map((c) => (
                <button key={c.value} type="button" className={`hp-tag-swatch${newTypeHue === c.value ? ' selected' : ''}`} style={{ background: c.color }} aria-label={c.label} onClick={() => { setNewTypeHue(c.value); setNewColorOpen(false); }} />
              ))}
            </div>
            </div>
          )}
        </div>
        <ReorderableList
          label="Journal types"
          items={journal.types}
          getId={(type) => type.id}
          onReorder={(types) => applyTypes(types.map((t, i) => ({ ...t, order: i })))}
          renderRow={(type, reordering) => (
            <div className="hp-item-manager-row hp-tag-manager-row">
              <div className="hp-item-manager-line hp-tag-manager-line">
                <span className="hp-tag-manager-dot" style={{ background: hueCss(type.hue) }} aria-hidden="true" />
                <span className="hp-tag-manager-name">{type.name}</span>
                <span className="muted small hp-item-manager-count">{journal.entries.filter((e) => e.typeId === type.id).length}</span>
                {!reordering && (
                  <>
                    <button type="button" className="ghost-btn icon-btn" aria-label={`Edit ${type.name}`} title="Edit" onClick={() => setEditing(type)}>
                      <Pencil size={17} aria-hidden="true" />
                    </button>
                    <button type="button" className={`ghost-btn icon-btn hp-tag-manager-color-btn${colorPick === type.id ? ' active' : ''}`} aria-label={`Color of ${type.name}`} title="Color" aria-expanded={colorPick === type.id} onClick={() => setColorPick(colorPick === type.id ? null : type.id)}>
                      <Palette size={17} aria-hidden="true" />
                    </button>
                    <TrashDeleteButton className="row-delete" label={`Delete ${type.name}`} disabled={journal.types.length <= 1} onClick={() => journal.types.length > 1 && setPendingType(type)} />
                  </>
                )}
              </div>
              {!reordering && colorPick === type.id && (
                <div className="hp-tag-swatches" role="group" aria-label={`Color of ${type.name}`}>
                  {colorOptions.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      className={`hp-tag-swatch${String(type.hue) === c.value ? ' selected' : ''}`}
                      style={{ background: c.color }}
                      aria-label={c.label}
                      onClick={() => {
                        applyTypes(journal.types.map((t) => (t.id === type.id ? { ...t, hue: parseHue(c.value, t.hue) } : t)));
                        setColorPick(null);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        />
      </FullScreenView>

      {open && liveEditing && (
        <FullScreenView
          open
          onClose={() => setEditing(null)}
          title={liveEditing.name}
          className="hp-item-manager hp-item-manager-full"
          layout="chrome"
          headerActions={
            <button
              type="button"
              className="ghost-btn icon-btn"
              aria-label="Save"
              title="Save"
              onClick={() => {
                const draft = typeNameDrafts[liveEditing.id] ?? liveEditing.name;
                let types = renameType(journal.types, liveEditing.id, draft);
                for (const field of liveEditing.fields) {
                  const name = fieldNameDrafts[field.id];
                  if (name != null) types = renameField(types, liveEditing.id, field.id, name);
                }
                applyTypes(types);
                setEditing(types.find((t) => t.id === liveEditing.id) ?? null);
              }}
            >
              <Save size={18} aria-hidden="true" />
            </button>
          }
        >
          <label className="field">
            <span className="field-label">Name</span>
            <input
              className="input"
              value={typeNameDrafts[liveEditing.id] ?? liveEditing.name}
              aria-label={`Rename ${liveEditing.name}`}
              onChange={(e) => setTypeNameDrafts((d) => ({ ...d, [liveEditing.id]: e.target.value }))}
              onBlur={() => {
                const draft = typeNameDrafts[liveEditing.id] ?? liveEditing.name;
                const types = renameType(journal.types, liveEditing.id, draft);
                applyTypes(types);
                setEditing(types.find((t) => t.id === liveEditing.id) ?? null);
              }}
            />
          </label>
          <div className="type-switch-row">
            <span>At-a-glance tracking</span>
            <label className="macro-switch">
              <input
                type="checkbox"
                role="switch"
                checked={liveEditing.trackByTitle}
                aria-label="At-a-glance tracking"
                onChange={(e) => {
                  const next = { ...liveEditing, trackByTitle: e.target.checked };
                  const types = journal.types.map((t) => (t.id === next.id ? next : t));
                  const titleColors = next.trackByTitle ? assignMissingTitleColors(types, journal.entries, journal.titleColors) : journal.titleColors;
                  setEditing(next);
                  applyTypes(types, { titleColors });
                }}
              />
            </label>
          </div>
          <div className="type-switch-row">
            <span>Log again quick action</span>
            <label className="macro-switch">
              <input
                type="checkbox"
                role="switch"
                checked={liveEditing.logAgain}
                aria-label="Log again quick action"
                onChange={(e) => {
                  const next = { ...liveEditing, logAgain: e.target.checked };
                  setEditing(next);
                  applyTypes(journal.types.map((t) => (t.id === next.id ? next : t)));
                }}
              />
            </label>
          </div>
          <ReorderableList
            label="Fields"
            toolbar={(reorderButton) => (
              <>
              <div className="fields-section-head">
                <h3 className="card-title">Fields</h3>
                <button
                  type="button"
                  className="ghost-btn icon-btn"
                  aria-label="Add field"
                  title="Add field"
                  disabled={countedFields(liveEditing.fields) >= MAX_CUSTOM_FIELDS}
                  onClick={() => setAddingField(true)}
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
                {reorderButton}
              </div>
          {addingField && (
            <div className="field-add-row">
              <input className="input" placeholder="New field" aria-label="New field" value={newFieldName} onChange={(e) => setNewFieldName(e.target.value)} />
              <select className="input" value={newFieldKind} onChange={(e) => setNewFieldKind(e.target.value as FieldKind)} aria-label="Field kind">
                {FIELD_KINDS.map((k) => (
                  <option key={k.key} value={k.key}>
                    {k.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="ghost-btn icon-btn"
                aria-label="Confirm field"
                title="Confirm field"
                onClick={() => {
                  const name = newFieldName.trim();
                  if (!name) return;
                  const field: JournalField = { id: newId(), name, kind: newFieldKind, options: [] };
                  const types = addField(journal.types, liveEditing.id, field);
                  applyTypes(types);
                  setEditing(types.find((t) => t.id === liveEditing.id) ?? null);
                  setNewFieldName('');
                  setAddingField(false);
                }}
              >
                <Check size={18} aria-hidden="true" />
              </button>
            </div>
          )}
              </>
            )}
            items={liveEditing.fields}
            getId={(field) => field.id}
            onReorder={(fields) => {
              const types = journal.types.map((t) => (t.id === liveEditing.id ? { ...t, fields } : t));
              applyTypes(types);
              setEditing(types.find((t) => t.id === liveEditing.id) ?? null);
            }}
            renderRow={(field, reordering) => (
              <div className="journal-field-block">
                <div className="hp-item-manager-row">
                <input
                  className="input"
                  value={fieldNameDrafts[field.id] ?? field.name}
                  aria-label={`Rename ${field.name}`}
                  onChange={(e) => setFieldNameDrafts((d) => ({ ...d, [field.id]: e.target.value }))}
                  onBlur={() => {
                    const draft = fieldNameDrafts[field.id] ?? field.name;
                    const types = renameField(journal.types, liveEditing.id, field.id, draft);
                    applyTypes(types);
                    setEditing(types.find((t) => t.id === liveEditing.id) ?? null);
                    setFieldNameDrafts((d) => {
                      const next = { ...d };
                      delete next[field.id];
                      return next;
                    });
                  }}
                />
                <span className="muted small journal-field-kind">{FIELD_KINDS.find((k) => k.key === field.kind)?.label}</span>
                {!reordering && <TrashDeleteButton label={`Delete ${field.name}`} onClick={() => setPendingField({ type: liveEditing, field })} />}
                </div>
                {!reordering && field.kind === 'choice' && (
                  <div className="choice-editor">
                    {field.options.map((opt) => (
                      <span key={opt} className="chip">
                        {opt}
                        <button
                          type="button"
                          className="ghost-btn"
                          aria-label={`Remove ${opt}`}
                          onClick={() => {
                            const types = journal.types.map((t) =>
                              t.id === liveEditing.id
                                ? { ...t, fields: t.fields.map((f) => (f.id === field.id ? { ...f, options: f.options.filter((o) => o !== opt) } : f)) }
                                : t
                            );
                            applyTypes(types);
                            setEditing(types.find((t) => t.id === liveEditing.id) ?? null);
                          }}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <input
                      className="input"
                      placeholder="Add option"
                      value={choiceDrafts[field.id] ?? ''}
                      onChange={(e) => setChoiceDrafts((d) => ({ ...d, [field.id]: e.target.value }))}
                    />
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => {
                        const opt = (choiceDrafts[field.id] ?? '').trim();
                        if (!opt) return;
                        if (field.options.some((o) => o.toLowerCase() === opt.toLowerCase())) return;
                        const types = journal.types.map((t) =>
                          t.id === liveEditing.id
                            ? { ...t, fields: t.fields.map((f) => (f.id === field.id ? { ...f, options: [...f.options, opt] } : f)) }
                            : t
                        );
                        applyTypes(types);
                        setEditing(types.find((t) => t.id === liveEditing.id) ?? null);
                        setChoiceDrafts((d) => ({ ...d, [field.id]: '' }));
                      }}
                    >
                      Add
                    </button>
                  </div>
                )}
              </div>
            )}
          />
        </FullScreenView>
      )}

      <ConfirmSheet
        open={pendingType !== null}
        title={pendingType ? `Delete ${pendingType.name}?` : ''}
        body={pendingType ? `${journal.entries.filter((e) => e.typeId === pendingType.id).length} entries will be deleted too.` : undefined}
        onCancel={() => setPendingType(null)}
        onConfirm={() => {
          if (!pendingType) return;
          onChange(deleteType(journal, pendingType.id).data);
          setPendingType(null);
          setEditing(null);
        }}
      />
      <ConfirmSheet
        open={pendingField !== null}
        title={pendingField ? `Remove ${pendingField.field.name}?` : ''}
        body={
          pendingField
            ? `The field's values will be removed from ${countFieldValues(journal.entries, pendingField.type.id, pendingField.field.id)} existing entries.`
            : undefined
        }
        onCancel={() => setPendingField(null)}
        onConfirm={() => {
          if (!pendingField) return;
          const result = deleteField(journal.types, journal.entries, pendingField.type.id, pendingField.field.id);
          onChange({ ...journal, types: result.types, entries: result.entries });
          setEditing(result.types.find((t) => t.id === pendingField.type.id) ?? null);
          setPendingField(null);
        }}
      />
    </>
  );
};
