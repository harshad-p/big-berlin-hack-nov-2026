export function RamuBell({ animate = false }: { animate?: boolean }) {
  return <svg className={`ramu-bell${animate ? " is-greeting" : ""}`} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <g className="bell-body">
      <g className="bell-plunger"><rect x="29" y="10" width="6" height="11" rx="2" fill="currentColor" /><rect x="24" y="8" width="16" height="5" rx="2.5" fill="currentColor" /></g>
      <path d="M12 45V39C12 26 20 18 32 18S52 26 52 39V45Z" fill="var(--lime, #dceb85)" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="25" cy="35" r="1.8" fill="currentColor" /><circle cx="39" cy="35" r="1.8" fill="currentColor" />
    </g>
    <rect x="8" y="45" width="48" height="6" rx="3" fill="currentColor" /><rect x="5" y="54" width="54" height="4" rx="2" fill="currentColor" />
  </svg>;
}
