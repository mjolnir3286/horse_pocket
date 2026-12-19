import type { DieKind } from '../lib/dice';
import { HorseHeadFace, HorseTailFace } from './CoinFaces';

/**
 * A flat die drawn in SVG (#158): a coin for d2, a triangle for d4, a square for d6, a diamond for
 * d8, a kite for d10, a pentagon for d12, and a hexagon with facet lines for d20. A d100 is drawn
 * as two d10s by the caller. The text is sized so up to three digits fit inside the face.
 * In Heads/Tails mode the d2 coin shows the horse head (Heads) or horse tail (Tails) instead of the word.
 * The coin art's placement transform sits on an inner group, so the landing pop (a CSS transform) doesn't override it.
 */
const OUTLINES: Record<Exclude<DieKind, 'd100'>, string> = {
  d2: '',
  d4: 'M50 6 L95 88 L5 88 Z',
  d6: 'M22 8 H78 Q92 8 92 22 V78 Q92 92 78 92 H22 Q8 92 8 78 V22 Q8 8 22 8 Z',
  d8: 'M50 3 L97 50 L50 97 L3 50 Z',
  d10: 'M50 3 L95 42 L50 97 L5 42 Z',
  d12: 'M50 4 L95 37 L78 92 L22 92 L5 37 Z',
  d20: 'M50 3 L92 27 L92 73 L50 97 L8 73 L8 27 Z',
};

/** Where the number sits (the d4 and d10 faces are lower), and its size by digit count. */
const TEXT_Y: Partial<Record<DieKind, number>> = { d4: 63, d10: 47, d12: 53, d20: 51 };
const SMALL_FACE: Partial<Record<DieKind, boolean>> = { d4: true, d10: true, d20: true };

function fontSize(die: DieKind, text: string): number {
  const base = text.length >= 3 ? 26 : text.length === 2 ? 34 : 42;
  return SMALL_FACE[die] ? Math.round(base * 0.78) : base;
}

export interface DieShapeProps {
  die: Exclude<DieKind, 'd100'>;
  text: string;
  size: number;
  className?: string;
  /** Extra class on the number, for the landing pop. */
  textClassName?: string;
}

export function DieShape({ die, text, size, className, textClassName }: DieShapeProps) {
  const coinFace = die === 'd2' && (text === 'Heads' || text === 'Tails') ? text : null;
  const popClass = textClassName ? ` ${textClassName}` : '';
  return (
    <svg className={`die-shape${className ? ` ${className}` : ''}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      {die === 'd2' ? (
        <>
          <circle className="die-face" cx="50" cy="50" r="45" />
          <circle className="die-facet" cx="50" cy="50" r="36" />
        </>
      ) : (
        <path className="die-face" d={OUTLINES[die]} />
      )}
      {die === 'd20' && <path className="die-facet" d="M50 22 L74 64 L26 64 Z M50 22 L8 27 M50 22 L92 27 M74 64 L92 73 M74 64 L50 97 M26 64 L8 73 M26 64 L50 97" />}
      {coinFace ? (
        <g className={`coin-face${popClass}`}>
          <g transform={coinFace === 'Heads' ? 'translate(50 51) scale(0.86) translate(-33 -34)' : 'translate(50 50) translate(-33 -33)'}>
            {coinFace === 'Heads' ? <HorseHeadFace /> : <HorseTailFace />}
          </g>
        </g>
      ) : (
        <text
          className={`die-number${popClass}`}
          x="50"
          y={TEXT_Y[die] ?? 50}
          fontSize={fontSize(die, text)}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {text}
        </text>
      )}
    </svg>
  );
}
