interface ColumnGridProps {
  /** The cipher cut into column chunks, or null when the count doesn't fill evenly. */
  chunks: readonly string[] | null;
  arrangement: readonly number[];
  letters: number;
  cols: number;
  selected: number | null;
  /** Tap a column, then another, to swap them. Leave it out once solved. */
  onPick?: (column: number) => void;
}

/** The column grid: the intercept written down in columns. Swap columns until the rows read. */
export function ColumnGrid({ chunks, arrangement, letters, cols, selected, onPick }: ColumnGridProps) {
  if (!chunks) {
    return (
      <p className="grid-note small muted">
        {letters} letters don’t fill {cols} columns evenly.
      </p>
    );
  }
  const rows = chunks[0]?.length ?? 0;
  return (
    <div className="column-grid" style={{ gridTemplateColumns: 'repeat(' + cols + ', minmax(0, 46px))' }} role="group" aria-label="Column grid">
      {arrangement.map((chunk, c) => (
        <button
          type="button"
          key={c}
          className={'grid-col' + (selected === c ? ' is-selected' : '')}
          aria-pressed={selected === c}
          aria-label={'Column ' + (c + 1) + ': ' + chunks[chunk]}
          disabled={!onPick}
          onClick={() => onPick?.(c)}
        >
          {Array.from({ length: rows }, (_, r) => (
            <span className="grid-cell" key={r}>
              {chunks[chunk][r]}
            </span>
          ))}
        </button>
      ))}
    </div>
  );
}
