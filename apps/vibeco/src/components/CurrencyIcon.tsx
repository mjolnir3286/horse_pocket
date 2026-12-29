import { ArrowUpFromLine, Bug, CodeXml, GitCommitHorizontal, Hammer, Rocket } from 'lucide-react';
import { CURRENCY_LABELS } from '../lib/config';
import { formatHud } from '../lib/economy';

const ICONS = [CodeXml, GitCommitHorizontal, ArrowUpFromLine, Hammer, Bug, Rocket] as const;

export function CurrencyIcon({ index, size = 12 }: { index: number; size?: number }) {
  const Icon = ICONS[index]!;
  const name = CURRENCY_LABELS[index]!;
  return <Icon className={`vc-cur vc-cur-${index}`} size={size} role="img" aria-label={name} />;
}

export function CurrencyAmount({ index, amount, prefix = '', size }: { index: number; amount: number; prefix?: string; size?: number }) {
  return (
    <span className="vc-cur-amt">
      {prefix}{formatAmount(amount)}
      <CurrencyIcon index={index} size={size} />
    </span>
  );
}

function formatAmount(amount: number): string {
  return formatHud(amount);
}
