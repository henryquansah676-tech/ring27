// Custom RING/27 mark: an annular eclipse — dark Moon disc inside a glowing ring of Sun.
export default function Logo({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="RING/27 logo">
      <defs>
        <radialGradient id="rg" cx="50%" cy="50%" r="50%">
          <stop offset="70%" stopColor="#ffb454" stopOpacity="0" /><stop offset="100%" stopColor="#ffb454" stopOpacity=".55" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#rg)" />
      <circle cx="32" cy="32" r="19" fill="none" stroke="#ffd58a" strokeWidth="5" />
      <circle cx="33.5" cy="31" r="16.5" fill="#050a1a" />
    </svg>
  );
}
