/** Redrawn stand-in for the client's logo. Replace with their original file when we have it. */
export function Logo({ ink = '#fff', height = 44 }: { ink?: string; height?: number }) {
  return (
    <svg viewBox="0 0 172 66" height={height} role="img" aria-label="Nathan Gold Silver">
      <defs><linearGradient id="nathan-n" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#c98a12" /><stop offset=".5" stopColor="#f3c343" /><stop offset="1" stopColor="#fff0a8" /></linearGradient></defs>
      <path d="M3 44c5 7 13 3 17-6L33 7c1 13 5 27 12 36 7-9 11-24 19-36 2-3 5-5 8-5" fill="none" stroke="url(#nathan-n)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <text x="61" y="44" fill={ink} fontFamily="Georgia, 'Times New Roman', serif" fontSize="36" textLength="108" lengthAdjust="spacingAndGlyphs">athan</text>
      <text x="82" y="61" fill={ink} fontFamily="'Plus Jakarta Sans Variable', Arial, sans-serif" fontSize="13.5" textLength="87" lengthAdjust="spacingAndGlyphs">Gold Silver</text>
    </svg>
  )
}
