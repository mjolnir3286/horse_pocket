import React, { useState } from 'react';
import { ConfirmSheet, FullScreenView, TrashDeleteButton } from '@hp/shared';
import { HUE_PALETTE, hueCss, parseHue } from '../lib/colors';
import {
  FIELD_KINDS,
  addField,
  assignMissingTitleColors,
  countFieldValues,
  deleteField,
  deleteType,
  renameField,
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
  const [newTypeHue, setNewTypeHue] = useState(String(HUE_PALETTE[0]));
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldKind, setNewFieldKind] = useState<FieldKind>('short');
  const [choiceDrafts, setChoiceDrafts] = useState<Record<string, string>>({});

  const closeAll = () => {
    setEditing(null);
    setPendingType(null);
    setPendingField(null);
    onClose();
  };

  const applyTypes = (types: JournalType[], extra: Partial<JournalData> = {}) =>
    onChange({
      ...journal,
      ...extra,
      types,
      filter: (extra.filter ?? journal.filter).filter((id) => types.some((t) => t.id === id)),
    });

  const liveEditing = open && editing ? journal.types.find((t) => t.id === editing.id) ?? editing : null;

  return (
    <>
      <FullScreenView
        open={open && !liveEditing}
        onClose={closeAll}
        kicker="Menu"
        title="Journal types"
        className="hp-item-manager hp-item-manager-full"
        layout="chrome"
      >
        <div className="field-row">
          <input className="input" placeholder="New type" value={newTypeName} onChange={(e) => setNewTypeName(e.target.value)} />
          <select className="input" aria-label="Type color" value={newTypeHue} onChange={(e) => setNewTypeHue(e.target.value)}>
            {colorOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              const name = newTypeName.trim();
              if (!name) return;
              const hue = parseHue(newTypeHue, HUE_PALETTE[journal.types.length % HUE_PALETTE.length]);
              const type: JournalType = { id: newId(), name, builtIn: false, trackByTitle: false, hue, fields: [] };
              onChange({ ...journal, types: [...journal.types, type], filter: [...journal.filter, type.id] });
              setNewTypeName('');
            }}
          >
            Add
          </button>
        </div>
        <ul className="hp-item-manager-list">
          {journal.types.map((type) => (
            <li key={type.id} className="hp-item-manager-row">
              <input
                className="input"
                value={type.name}
                aria-label={`Rename ${type.name}`}
                onChange={(e) => applyTypes(journal.types.map((t) => (t.id === type.id ? { ...t, name: e.target.value } : t)))}
              />
              <select
                className="input"
                aria-label={`Color for ${type.name}`}
                value={String(type.hue)}
                onChange={(e) => applyTypes(journal.types.map((t) => (t.id === type.id ? { ...t, hue: parseHue(e.target.value, t.hue) } : t)))}
              >
                {!colorOptions.some((o) => o.value === String(type.hue)) && <option value={String(type.hue)}>Current color</option>}
                {colorOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <span className="jr-dot" style={{ background: hueCss(type.hue) }} aria-hidden="true" />
              <button type="button" className="ghost-btn" onClick={() => setEditing(type)}>
                Edit
              </button>
              <TrashDeleteButton label={`Delete ${type.name}`} onClick={() => setPendingType(type)} />
            </li>
          ))}
        </ul>
      </FullScreenView>

      {open && liveEditing && (
        <FullScreenView
          open
          onClose={() => setEditing(null)}
          kicker={liveEditing.name}
          title="Fields"
          className="hp-item-manager hp-item-manager-full"
          layout="chrome"
        >
          <label className="check-field">
            <input
              type="checkbox"
              checked={liveEditing.trackByTitle}
              onChange={(e) => {
                const next = { ...liveEditing, trackByTitle: e.target.checked };
                const types = journal.types.map((t) => (t.id === next.id ? next : t));
                const titleColors = next.trackByTitle ? assignMissingTitleColors(types, journal.entries, journal.titleColors) : journal.titleColors;
                setEditing(next);
                applyTypes(types, { titleColors });
              }}
            />
            <span>Track by title</span>
          </label>
          <div className="field-row">
            <input className="input" placeholder="New field" value={newFieldName} onChange={(e) => setNewFieldName(e.target.value)} />
            <select className="input" value={newFieldKind} onChange={(e) => setNewFieldKind(e.target.value as FieldKind)} aria-label="Field kind">
              {FIELD_KINDS.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                const name = newFieldName.trim();
                if (!name) return;
                const field: JournalField = { id: newId(), name, kind: newFieldKind, options: [] };
                const types = addField(journal.types, liveEditing.id, field);
                applyTypes(types);
                setEditing(types.find((t) => t.id === liveEditing.id) ?? null);
                setNewFieldName('');
              }}
            >
              Add field
            </button>
          </div>
          <ul className="hp-item-manager-list">
            {liveEditing.fields.map((field) => (
              <li key={field.id} className="hp-item-manager-row">
                <input
                  className="input"
                  value={field.name}
                  aria-label={`Rename ${field.name}`}
                  onChange={(e) => {
                    const types = renameField(journal.types, liveEditing.id, field.id, e.target.value);
                    applyTypes(types);
                    setEditing(types.find((t) => t.id === liveEditing.id) ?? null);
                  }}
                />
                <span className="muted small">{FIELD_KINDS.find((k) => k.key === field.kind)?.label}</span>
                <TrashDeleteButton label={`Delete ${field.name}`} onClick={() => setPendingField({ type: liveEditing, field })} />
                {field.kind === 'choice' && (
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
              </li>
            ))}
          </ul>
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
