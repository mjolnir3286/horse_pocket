/** A hand air pump (T-bar handle, barrel, foot and hose to a nozzle), drawn like a Lucide icon. */
export function PumpIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 3h8" />
      <path d="M8 3v4" />
      <rect x="5" y="7" width="6" height="12" rx="1.5" />
      <path d="M3 21h10" />
      <path d="M11 15h4a2 2 0 0 0 2-2V8" />
      <path d="M15 5h4l-1 3h-2z" />
    </svg>
  );
}
