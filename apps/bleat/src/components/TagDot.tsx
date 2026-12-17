/** A tag's color, as a small dot. No dot for a tag without a color. */
export function TagDot({ color }: { color: string | null }) {
  if (!color) return null;
  return <span className="tag-dot" style={{ background: color }} aria-hidden="true" />;
}
