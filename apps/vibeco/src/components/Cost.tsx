import { Hexagon, MousePointer2, Share2 } from 'lucide-react';
import { formatNumber } from '../lib/economy';

/** A price with the same currency icons as the top bar. */
export function Cost({ clicks, shares, tokens }: { clicks?: number; shares?: number; tokens?: number }) {
  const parts = [
    { value: clicks, name: 'Clicks', Icon: MousePointer2, tone: 'c-clicks' },
    { value: shares, name: 'Shares', Icon: Share2, tone: 'c-shares' },
    { value: tokens, name: 'Tokens', Icon: Hexagon, tone: 'c-tokens' },
  ].filter((p) => p.value !== undefined);
  return (
    <span className="vc-cost">
      {parts.map(({ value, name, Icon, tone }, i) => (
        <span key={name}>
          {i > 0 && <span aria-hidden="true">+</span>}
          <Icon size={11} className={tone} aria-hidden="true" />
          {formatNumber(value!)}
          <span className="vc-sr"> {name}</span>
        </span>
      ))}
    </span>
  );
}
