import type { CalculatorSchema, ComputeResult, FieldValues } from '../registry/types';
import type { ShowToast } from './types';
import { CopyButton, Row, SelectField, TextField } from './ui';

/** Every field's text, with the schema's defaults filled in. */
function withDefaults(schema: CalculatorSchema, typed: FieldValues): FieldValues {
  const values: FieldValues = {};
  for (const f of schema.fields) values[f.key] = typed[f.key] ?? f.default ?? '';
  return values;
}

/** The declarative calculator renderer: fields in, output cards out. */
export function SchemaCalculator(props: {
  schema: CalculatorSchema;
  values: FieldValues;
  onChange: (values: FieldValues, result: ComputeResult) => void;
  showToast: ShowToast;
}) {
  const { schema, values: typed, showToast } = props;
  const values = withDefaults(schema, typed);
  const result = schema.compute(values);
  const set = (key: string, value: string) => {
    const next = { ...typed, [key]: value };
    props.onChange(next, schema.compute(withDefaults(schema, next)));
  };

  return (
    <>
      <div className="card form-grid">
        {schema.fields
          .filter((f) => !f.showIf || f.showIf(values))
          .map((f) =>
            f.type === 'select' ? (
              <SelectField key={f.key} label={f.label} value={values[f.key]} options={f.options ?? []} onChange={(v) => set(f.key, v)} />
            ) : (
              <TextField
                key={f.key}
                label={f.label}
                unit={f.unit}
                placeholder={f.placeholder}
                numeric={f.type === 'number'}
                value={values[f.key]}
                onChange={(v) => set(f.key, v)}
              />
            )
          )}
      </div>
      <div className="results" aria-live="polite">
        {result === null && <p className="muted small">Fill in the fields to see the answer.</p>}
        {result?.ok === false && (
          <p className="hp-form-error" role="alert">
            {result.error}
          </p>
        )}
        {result?.ok &&
          result.cards.map((card, i) => (
            <div key={i} className="card out-card">
              {card.title && <h3 className="card-title">{card.title}</h3>}
              {card.rows.map((row) =>
                row.primary ? (
                  <div key={row.label} className="out-primary">
                    <span className="out-label">{row.label}</span>
                    <div className="out-primary-line">
                      <strong className="out-big">{row.value}</strong>
                      <CopyButton text={row.value} showToast={showToast} />
                    </div>
                  </div>
                ) : (
                  <Row key={row.label} label={row.label} wide={row.wide}>
                    {row.value}
                  </Row>
                )
              )}
            </div>
          ))}
      </div>
    </>
  );
}
