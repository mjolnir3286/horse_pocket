import React, { useState } from 'react';
import { ConfirmSheet, ItemManagerSheet, type NewManagedItem } from '@hp/shared';
import { HUE_PALETTE, hueCss } from '../lib/colors';
import {
  FIELD_KINDS,
  addField,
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
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldKind, setNewFieldKind] = useState<FieldKind>('short');
  const [newChoice, setNewChoice] = useState('');

  const items = journal.types.map((t) => ({
    id: t.id,
    name: t.name,
    color: String(t.hue),
    count: journal.entries.filter((e) => e.typeId === t.id).length,
  }));

  const applyTypes = (types: JournalType[]) => onChange({ ...journal, types, filter: journal.filter.filter((id) => types.some((t) => t.id === id)) });

  return (
    <>
      <ItemManagerSheet
        open={open && !editing}
        onClose={onClose}
        kicker="Menu"
        title="Journal types"
        itemNoun="type"
        items={items}
        colors={colorOptions}
        noneLabel={null}
        presentation="fullscreen"
        onAdd={(item: NewManagedItem) => {
          const hue = Number(item.color) || HUE_PALETTE[journal.types.length % HUE_PALETTE.length];
          const type: JournalType = { id: item.id, name: item.name, builtIn: false, trackByTitle: false, hue, fields: [] };
          onChange({ ...journal, types: [...journal.types, type], filter: [...journal.filter, type.id] });
        }}
        onChange={(item) => {
          applyTypes(
            journal.types.map((t) => (t.id === item.id ? { ...t, name: item.name, hue: Number(item.color) || t.hue } : t))
          );
        }}
        onDelete={(item) => {
          const type = journal.types.find((t) => t.id === item.id);
          if (type) setPendingType(type);
        }}
        rowActions={(item) => (
          <button
            type="button"
            className="ghost-btn"
            onClick={() => setEditing(journal.types.find((t) => t.id === item.id) ?? null)}
          >
            Edit
          </button>
        )}
      />

      {editing && (
        <ItemManagerSheet
          open
          onClose={() => setEditing(null)}
          kicker={editing.name}
          title="Fields"
          itemNoun="field"
          items={editing.fields.map((f) => ({ id: f.id, name: f.name }))}
          presentation="fullscreen"
          intro={
            <label className="check-field">
              <input
                type="checkbox"
                checked={editing.trackByTitle}
                onChange={(e) => {
                  const next = { ...editing, trackByTitle: e.target.checked };
                  setEditing(next);
                  applyTypes(journal.types.map((t) => (t.id === next.id ? next : t)));
                }}
              />
              <span>Track by title</span>
            </label>
          }
          toolbar={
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
                  const types = addField(journal.types, editing.id, field);
                  applyTypes(types);
                  setEditing(types.find((t) => t.id === editing.id) ?? null);
                  setNewFieldName('');
                }}
              >
                Add field
              </button>
            </div>
          }
          onAdd={(item: NewManagedItem) => {
            const field: JournalField = { id: item.id, name: item.name, kind: newFieldKind, options: [] };
            const types = addField(journal.types, editing.id, field);
            applyTypes(types);
            setEditing(types.find((t) => t.id === editing.id) ?? null);
          }}
          onChange={(item) => {
            const types = renameField(journal.types, editing.id, item.id, item.name);
            applyTypes(types);
            setEditing(types.find((t) => t.id === editing.id) ?? null);
          }}
          onDelete={(item) => {
            const field = editing.fields.find((f) => f.id === item.id);
            if (field) setPendingField({ type: editing, field });
          }}
          rowExtra={(item) => {
            const field = editing.fields.find((f) => f.id === item.id);
            if (!field || field.kind !== 'choice') return null;
            return (
              <div className="choice-editor">
                {field.options.map((opt) => (
                  <span key={opt} className="chip">
                    {opt}
                  </span>
                ))}
                <input className="input" placeholder="Add option" value={newChoice} onChange={(e) => setNewChoice(e.target.value)} />
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    const opt = newChoice.trim();
                    if (!opt) return;
                    const types = journal.types.map((t) =>
                      t.id === editing.id
                        ? { ...t, fields: t.fields.map((f) => (f.id === field.id ? { ...f, options: [...f.options, opt] } : f)) }
                        : t
                    );
                    applyTypes(types);
                    setEditing(types.find((t) => t.id === editing.id) ?? null);
                    setNewChoice('');
                  }}
                >
                  Add
                </button>
              </div>
            );
          }}
        />
      )}

      <ConfirmSheet
        open={pendingType !== null}
        title={pendingType ? `Delete ${pendingType.name}?` : ''}
        body={
          pendingType
            ? `${journal.entries.filter((e) => e.typeId === pendingType.id).length} entries will be deleted too.`
            : undefined
        }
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
