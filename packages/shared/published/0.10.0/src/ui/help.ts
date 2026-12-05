import { createElement, type ReactNode } from 'react';
import type { HelpData } from '../vite/helpMd.mjs';
import type { HelpSection } from './components/HelpSheet.tsx';

export type { HelpData };

/** Turn `inline code` into <code> elements. Everything else stays plain text. */
function withInlineCode(text: string): ReactNode {
  const parts = text.split('`');
  if (parts.length < 3) return text;
  return parts.map((part, i) => (i % 2 === 1 ? createElement('code', { key: i }, part) : part));
}

/**
 * Prepare HELP.md data for `HelpSheet`. `icons` maps each icon name used in HELP.md to the
 * element to show, such as `{ Camera: <Camera size={18} /> }`. An unknown name throws.
 */
export function resolveHelp(
  data: HelpData,
  icons: Record<string, ReactNode> = {},
): { intro: ReactNode; sections: HelpSection[] } {
  return {
    intro: withInlineCode(data.intro),
    sections: data.sections.map((section) => ({
      title: section.title,
      items: section.items.map((item) => {
        if (item.icon !== undefined && !Object.hasOwn(icons, item.icon)) {
          throw new Error(`HELP.md uses the icon "${item.icon}", which is not in the app's icon map.`);
        }
        return {
          label: item.label,
          text: withInlineCode(item.text),
          ...(item.icon !== undefined ? { icon: icons[item.icon] } : {}),
        };
      }),
    })),
  };
}
