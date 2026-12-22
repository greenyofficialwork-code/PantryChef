/** A plain cloth-bound cover in the app's own colours. */
const CLOTH = [["#3f5d3a", "#e9dfc6"], ["#a4502f", "#f3e3c8"], ["#c08a1e", "#fff6df"], ["#5d6b43", "#efe7d2"], ["#7c3418", "#f0dcc0"], ["#2f4a43", "#e6dcc2"]];
export function BookArt({ seed, className }: { seed: string; className?: string }) {
  const n = [...seed].reduce((a, c) => a + c.charCodeAt(0), 0);
  const [cloth, foil] = CLOTH[n % CLOTH.length];
  const petals = 5 + (n % 4);
  return (
    <svg viewBox="0 0 96 128" aria-hidden className={className}>
      <rect width="96" height="128" rx="6" fill={cloth} /><rect width="9" height="128" rx="4" fill="#000" opacity=".16" />
      <rect x="18" y="12" width="68" height="104" rx="3" fill="none" stroke={foil} strokeWidth="1.5" opacity=".75" />
      <g transform="translate(52 56)" fill="none" stroke={foil} strokeWidth="1.8">{Array.from({ length: petals }, (_, i) => <ellipse key={i} cy="-13" rx="5.5" ry="12" transform={`rotate(${(360 / petals) * i})`} />)}<circle r="4" fill={foil} /></g>
      <path d="M36 98h32" stroke={foil} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
