/** A small round tag color dot. Nothing is drawn for a tag without a color. */
export function TagDot({ color }: { color: string | null }) {
  if (!color) return null;
  return <span className="tag-dot" style={{ background: `var(--avatar-${color})` }} aria-hidden="true" />;
}
