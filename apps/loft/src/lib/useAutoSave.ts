import { useEffect, useRef } from 'react';

/** Calls `save` whenever `value` changes after the first render. The loaded data is already stored, so it is not saved again. */
export function useAutoSave<T>(value: T, save: (value: T) => Promise<unknown>): void {
  const previous = useRef(value);
  useEffect(() => {
    if (Object.is(previous.current, value)) return;
    previous.current = value;
    void save(value);
  });
}
