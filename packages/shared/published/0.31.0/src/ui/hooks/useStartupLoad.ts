import { useEffect, useRef, useState } from 'react';
import { StorageUnavailableError } from '../../core/appDatabase.ts';

export type StartupState<T> =
  | { status: 'loading' }
  | { status: 'ready'; value: T }
  /** `unavailable` is true when the browser's database is missing or blocked. */
  | { status: 'failed'; unavailable: boolean };

/**
 * Runs the app's startup load once: open the database, move old data (`migrateFromLocalStorage`),
 * read the records. Throw from `load` for anything that must stop the app, including a migration
 * that returned `'failed'`: starting on an empty database would let a later retry overwrite new edits.
 * While it runs, show `StartupScreen`.
 */
export function useStartupLoad<T>(load: () => Promise<T>): StartupState<T> {
  const [state, setState] = useState<StartupState<T>>({ status: 'loading' });
  const loadRef = useRef(load);
  useEffect(() => {
    let current = true;
    loadRef.current().then(
      (value) => {
        if (current) setState({ status: 'ready', value });
      },
      (error: unknown) => {
        if (current) setState({ status: 'failed', unavailable: error instanceof StorageUnavailableError });
      }
    );
    return () => {
      current = false;
    };
  }, []);
  return state;
}
