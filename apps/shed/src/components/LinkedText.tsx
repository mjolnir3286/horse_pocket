import React from 'react';
import { safeHttpUrl } from '@hp/shared';

/** Show a value as a tappable link when it is an http(s) URL. */
export const LinkedText: React.FC<{ value: string }> = ({ value }) => {
  const href = safeHttpUrl(value.trim());
  if (!href) return <>{value}</>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {value}
    </a>
  );
};
