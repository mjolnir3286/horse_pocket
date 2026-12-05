import type { ComponentType } from 'react';
import { useTabSwipe } from '../hooks/useTabSwipe.ts';

export interface TabDef<T extends string> {
  key: T;
  label: string;
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}

export interface TabBarProps<T extends string> {
  tabs: readonly TabDef<T>[];
  active: T;
  onChange: (tab: T) => void;
  /** Swipe sideways to change tabs. Intended for phones. */
  swipe?: boolean;
  label?: string;
}

/** The primary navigation bar. */
export function TabBar<T extends string>({ tabs, active, onChange, swipe = false, label = 'Primary navigation' }: TabBarProps<T>) {
  const keys = tabs.map((t) => t.key);
  const handlers = useTabSwipe(keys, active, onChange, swipe);
  return (
    <nav className="primary-nav" aria-label={label} {...handlers}>
      <div className="primary-nav-inner">
        {tabs.map(({ key, label: text, icon: Icon }) => (
          <button
            key={key}
            type="button"
            className={`nav-tab ${active === key ? 'active' : ''}`}
            aria-current={active === key ? 'page' : undefined}
            onClick={() => onChange(key)}
          >
            <Icon size={19} aria-hidden="true" />
            <span>{text}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
