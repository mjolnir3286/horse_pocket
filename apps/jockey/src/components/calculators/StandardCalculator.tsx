import { useState } from 'react';
import { Delete, FlaskConical, Trash2 } from 'lucide-react';
import { HISTORY_MAX, type HistoryEntry } from '../../lib/data';
import { MAX_EXPRESSION, evaluate, resultText } from '../../lib/expr';
import { fmt } from '../../lib/format';
import type { CalculatorProps } from '../types';
import { CopyButton } from '../ui';

interface Key {
  label: string;
  /** Text added to the expression. */
  add?: string;
  action?: 'clear' | 'back' | 'equals' | 'angle';
  name?: string;
  kind?: 'op' | 'equals';
}

const k = (label: string, add = label, kind?: Key['kind'], name?: string): Key => ({ label, add, kind, name });
const SCIENCE: Key[] = [
  k('sin', 'sin('), k('cos', 'cos('), k('tan', 'tan('), k('ln', 'ln('), k('log', 'log('),
  k('sin⁻¹', 'asin(', undefined, 'inverse sine'), k('cos⁻¹', 'acos(', undefined, 'inverse cosine'), k('tan⁻¹', 'atan(', undefined, 'inverse tangent'), k('√', '√('), k('∛', '∛('),
  k('xʸ', '^', undefined, 'power'), k('x²', '²', undefined, 'squared'), k('n!', '!', undefined, 'factorial'), k('%'), k('EE', 'E', undefined, 'exponent'),
  k('π'), k('e'), k('ANS'), { label: 'DEG', action: 'angle', name: 'Angle unit' },
];
const BASIC: Key[] = [
  { label: 'C', action: 'clear', name: 'Clear' }, k('('), k(')'), k('÷', '÷', 'op', 'divide'),
  k('7'), k('8'), k('9'), k('×', '×', 'op', 'multiply'),
  k('4'), k('5'), k('6'), k('−', '−', 'op', 'minus'),
  k('1'), k('2'), k('3'), k('+', '+', 'op', 'plus'),
  { label: '⌫', action: 'back', name: 'Backspace' }, k('0'), k('.'), { label: '=', action: 'equals', kind: 'equals', name: 'Equals' },
];
const CONTINUES = /^[+−×÷^²%!*/-]/;
/** Backspace removes a whole function name. */
const TOKEN_END = /(asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|ln\(|log\(|√\(|∛\(|ANS|.)$/;

export function StandardCalculator({ data, update, award, showToast }: CalculatorProps) {
  const saved = data.inputs.standard ?? {};
  const expr = saved.expr ?? '';
  const [science, setScience] = useState(saved.science === '1');
  const [error, setError] = useState('');
  // Set after "=", so the next digit starts a new expression.
  const [fresh, setFresh] = useState(false);
  const last = data.history[0];
  const ans = last ? Number(last.result) : 0;
  const preview = expr ? evaluate(expr, { degrees: data.degrees, ans }) : null;

  const setInput = (patch: Record<string, string>) =>
    update((d) => ({ ...d, inputs: { ...d.inputs, standard: { ...d.inputs.standard, ...patch } } }));
  const setExpr = (next: string) => {
    setError('');
    setFresh(false);
    setInput({ expr: next.slice(0, MAX_EXPRESSION) });
  };

  const equals = () => {
    if (!expr) return;
    const result = evaluate(expr, { degrees: data.degrees, ans });
    if (!result.ok) return setError(result.error);
    const text = resultText(result.value);
    if (text !== expr) {
      update((d) => ({ ...d, history: [{ expr, result: text }, ...d.history].slice(0, HISTORY_MAX) }));
      award('first-calc');
    }
    setExpr(text);
    setFresh(true);
  };

  const press = (key: Key) => {
    if (key.action === 'clear') return setExpr('');
    if (key.action === 'back') return setExpr(expr.replace(TOKEN_END, ''));
    if (key.action === 'equals') return equals();
    if (key.action === 'angle') return update((d) => ({ ...d, degrees: !d.degrees }));
    const add = key.add ?? '';
    setExpr((fresh && !CONTINUES.test(add) ? '' : expr) + add);
  };

  const clearHistory = () => {
    const removed: HistoryEntry[] = data.history;
    update((d) => ({ ...d, history: [] }));
    showToast('Cleared history.', { action: { label: 'Undo', onAction: () => update((d) => ({ ...d, history: removed })) } });
  };

  const button = (key: Key) => (
    <button
      key={key.label}
      type="button"
      className={`key${key.kind ? ` key-${key.kind}` : ''}`}
      aria-label={key.name}
      onClick={() => press(key)}
    >
      {key.action === 'back' ? <Delete size={20} aria-hidden="true" /> : key.action === 'angle' ? (data.degrees ? 'DEG' : 'RAD') : key.label}
    </button>
  );

  return (
    <div className="keypad-wrap">
      <div className="card display">
        <input
          className="display-expr"
          aria-label="Expression"
          inputMode="none"
          autoComplete="off"
          spellCheck={false}
          placeholder="0"
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === '=') {
              e.preventDefault();
              equals();
            }
          }}
        />
        <div className="display-line">
          <button
            type="button"
            className={`ghost-btn icon-btn${science ? ' is-on' : ''}`}
            aria-label="Scientific keys"
            title="Scientific keys"
            aria-pressed={science}
            onClick={() => {
              setScience(!science);
              setInput({ science: science ? '0' : '1' });
            }}
          >
            <FlaskConical size={17} aria-hidden="true" />
          </button>
          <output className={`display-result${error ? ' text-danger' : ''}`} aria-live="polite">
            {error || (preview?.ok ? `= ${fmt(preview.value, 12)}` : '')}
          </output>
          {preview?.ok && <CopyButton text={resultText(preview.value)} showToast={showToast} />}
        </div>
      </div>
      {science && <div className="keys keys-science">{SCIENCE.map(button)}</div>}
      <div className="keys">{BASIC.map(button)}</div>
      {data.history.length > 0 && (
        <div className="card history">
          <div className="card-head">
            <h3 className="card-title">History</h3>
            <button type="button" className="ghost-btn icon-btn" aria-label="Clear history" title="Clear history" onClick={clearHistory}>
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
          <ul>
            {data.history.map((h, i) => (
              <li key={i}>
                <button type="button" className="history-row" onClick={() => setExpr((fresh ? '' : expr) + h.result)}>
                  <span className="muted">{h.expr}</span>
                  <strong>{fmt(Number(h.result), 12)}</strong>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
