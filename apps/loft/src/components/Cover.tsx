import { useState } from 'react';
import { safeHttpUrl } from '@hp/shared';
import { coverUrl } from '../lib/openLibrary';

interface CoverProps {
  coverId: number | null;
  title: string;
  size?: 'S' | 'M' | 'L';
  className?: string;
}

/** A book cover from Open Library, or a plain placeholder when there is none or it can't load. */
export function Cover({ coverId, title, size = 'M', className = '' }: CoverProps) {
  const [failed, setFailed] = useState(false);
  const src = safeHttpUrl(coverUrl(coverId, size));
  return (
    <span className={`cover ${className}`}>
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <span className="cover-placeholder" aria-hidden="true">
          {title.slice(0, 2).toUpperCase()}
        </span>
      )}
    </span>
  );
}
