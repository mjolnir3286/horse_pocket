import type { ReactNode } from 'react';

export interface ListControlsProps {
  /** Filter chips, or any other leading control. */
  filters?: ReactNode;
  /** The sort menu. */
  sort?: ReactNode;
  /** Extra controls on the trailing side, such as Hide watched. */
  extra?: ReactNode;
}

/** One row: chips on the left, sort menu and extra controls on the right. */
export function ListControls({ filters, sort, extra }: ListControlsProps) {
  const trailing = sort != null || extra != null;
  return (
    <div className="hp-list-controls">
      {filters}
      {trailing && (
        <div className="hp-list-controls-trailing">
          {sort}
          {extra}
        </div>
      )}
    </div>
  );
}
