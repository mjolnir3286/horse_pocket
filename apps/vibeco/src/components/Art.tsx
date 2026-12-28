import { useState } from 'react';
import { EMBLEM_COLORS, EMBLEM_FRAMES, EMBLEM_GLYPHS, EMBLEM_SHAPES } from '../lib/config';
import { isHorsePocket, realApp } from '../lib/eggs';
import { COIN, hpIcon } from '../lib/icons';
import type { App, Emblem } from '../lib/types';

const SHAPES: Record<(typeof EMBLEM_SHAPES)[number], string> = {
  hex: 'M50 3 91 26v48L50 97 9 74V26Z',
  shield: 'M10 8h80v46c0 24-20 36-40 43-20-7-40-19-40-43Z',
  circle: 'M50 4a46 46 0 1 1-.1 0Z',
  diamond: 'M50 2 98 50 50 98 2 50Z',
  square: 'M18 6h64q12 0 12 12v64q0 12-12 12H18Q6 94 6 82V18Q6 6 18 6Z',
};
const GLYPHS: Record<(typeof EMBLEM_GLYPHS)[number], string> = {
  bolt: 'M56 20 32 56h16l-5 25 26-38H52Z',
  star: 'M50 24l8 17 18 2-13 13 4 19-17-10-17 10 4-19-13-13 18-2Z',
  terminal: 'M28 32l18 18-18 18-6-6 12-12-12-12ZM50 62h26v8H50Z',
  cube: 'M50 24l24 13v26L50 76 26 63V37Zm0 9L36 40l14 8 14-8Z',
  wave: 'M22 56q14-30 28-6t28-6v12q-14 30-28 6t-28 6Z',
  eye: 'M18 50q32-34 64 0-32 34-64 0Zm32-11a11 11 0 1 0 .1 0Z',
  leaf: 'M28 72q-6-44 46-44 2 48-38 46l-8 8-4-4Z',
  key: 'M40 34a16 16 0 1 1-1 32 16 16 0 0 1 1-32Zm14 12h24v18h-8v-9h-4v9h-7v-9h-5Z',
  ring: 'M50 25a25 25 0 1 1-.1 0Zm0 13a12 12 0 1 0 .1 0Z',
  crown: 'M24 68l-4-36 16 14 14-22 14 22 16-14-4 36Z',
};

export function EmblemArt({ emblem, size = 48 }: { emblem: Emblem; size?: number }) {
  const shape = SHAPES[EMBLEM_SHAPES[emblem.shape]!];
  const color = EMBLEM_COLORS[emblem.color]!;
  const frame = EMBLEM_FRAMES[emblem.frame]!;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <path d={shape} fill={EMBLEM_COLORS[emblem.back]} stroke={color} strokeWidth="4" strokeDasharray={frame === 'notched' ? '18 6' : undefined} />
      {frame === 'double' && <path d={shape} fill="none" stroke={color} strokeWidth="2" transform="translate(9 9) scale(.82)" opacity=".7" />}
      <path d={GLYPHS[EMBLEM_GLYPHS[emblem.glyph]!]} fill={color} fillRule="evenodd" />
    </svg>
  );
}

export function AppIcon({ app, size = 48 }: { app: Pick<App, 'name' | 'emblem'>; size?: number }) {
  const real = realApp(app.name);
  const src = real ? hpIcon(real) : undefined;
  return src ? <img src={src} width={size} height={size} alt="" /> : <EmblemArt emblem={app.emblem} size={size} />;
}

/** The studio mark. A studio called Horse Pocket gets the flippable coin. */
export function StudioMark({ name, emblem, size = 30 }: { name: string; emblem: Emblem; size?: number }) {
  const [tails, setTails] = useState(false);
  if (!isHorsePocket(name)) return <EmblemArt emblem={emblem} size={size} />;
  return (
    <button type="button" className={'coin' + (tails ? ' is-tails' : '')} aria-label="Flip coin" style={{ width: size, height: size }} onClick={() => setTails((t) => !t)}>
      <img src={COIN.heads} alt="" />
      <img src={COIN.tails} alt="" />
    </button>
  );
}

const BOT_COLORS = ['#fbbf24', '#2dd4bf', '#c084fc', '#f472b6', '#60a5fa', '#4ade80', '#f87171', '#e2e8f0'];
/** An 8x8 pixel bot. The tier adds shades, a wizard hat or a crown. */
export function BotSprite({ index, tier, size = 26, working = false }: { index: number; tier: number; size?: number; working?: boolean }) {
  const color = BOT_COLORS[index % BOT_COLORS.length]!;
  return (
    <svg className={working ? 'vc-bot-bob' : undefined} width={size} height={size} viewBox="0 -3 8 11" shapeRendering="crispEdges" aria-hidden="true">
      <path fill={color} d="M3 0h2v1H3zM1 1h6v5H1zM0 3h1v2H0zM7 3h1v2H7zM2 6h1v2H2zM5 6h1v2H5z" />
      <path fill="#0e1116" d={tier === 1 ? 'M1 2h6v1H6v1H5V3H3v1H2V3H1z' : 'M2 2h1v2H2zM5 2h1v2H5zM3 5h2v.5H3z'} />
      {tier === 2 && <path fill="#818cf8" d="M1 0h6v1H1zM2-1h4v1H2zM3-2h2v1H3zM4-3h1v1H4z" />}
      {tier === 3 && <path fill="#fde047" d="M1-2h1v1h1v1h1v-2h1v2h1v-1h1v-1h1v3H1z" />}
    </svg>
  );
}
