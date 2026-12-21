import { EMBLEMS, starPoints, type EmblemId, type EmblemPart } from '../lib/emblems';

/** A timeline emblem: a small one-color geometric silhouette (lib/emblems.ts). Decorative: hidden from screen readers. */
export function Emblem({ id, size = 28, className }: { id: EmblemId; size?: number; className?: string }) {
  return (
    <svg className={`emblem${className ? ` ${className}` : ''}`} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {(EMBLEMS[id] as readonly EmblemPart[]).map((part, i) => {
        if ('fill' in part) return <path key={i} d={part.fill} fill="currentColor" fillRule="evenodd" />;
        if ('stroke' in part)
          return (
            <path
              key={i}
              d={part.stroke}
              fill="none"
              stroke="currentColor"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={part.dash ? '0.1 4.5' : undefined}
            />
          );
        if ('circle' in part) return <circle key={i} cx={part.circle[0]} cy={part.circle[1]} r={part.circle[2]} fill="currentColor" />;
        if ('ring' in part) return <circle key={i} cx={part.ring[0]} cy={part.ring[1]} r={part.ring[2]} fill="none" stroke="currentColor" strokeWidth={2.6} />;
        return <polygon key={i} points={starPoints(part.star[0], part.star[1], part.star[2])} fill="currentColor" />;
      })}
    </svg>
  );
}
