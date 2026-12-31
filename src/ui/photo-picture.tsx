/** Drawn by hand: a plate seen at an angle with paper on it, the taps, and the outline that comes out. A drawing, not a photo. */
export const PhotoPicture = () => (
  <svg viewBox="0 0 720 420" role="img" aria-label="Left: a leftover plate photographed at an angle with a sheet of paper on it, corners marked. Right: the same plate as a flat outline with its sizes.">
    <rect width="390" height="420" fill="#c4cacc" /><path d="M0 330L390 250V420H0Z" fill="#b3babd" />
    <path d="M62 318L108 96L262 78L276 170L352 178L346 330Z" fill="#25307a" /><path d="M150 252L162 176L232 172L238 246Z" fill="#fff" />
    <g fill="none" stroke="#fff" strokeWidth="2.5"><path d="M62 318L108 96L262 78L276 170L352 178L346 330Z" /></g><path d="M150 252L162 176L232 172L238 246Z" fill="none" stroke="#f2c21a" strokeWidth="3" />
    <g fill="#25307a" stroke="#fff" strokeWidth="3">{[[62, 318], [108, 96], [262, 78], [276, 170], [352, 178], [346, 330]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" />)}</g>
    <g fill="#fff" stroke="#f2c21a" strokeWidth="4">{[[150, 252], [162, 176], [232, 172], [238, 246]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" />)}</g>
    <path d="M450 330V110H590V210H680V330Z" fill="#25307a" /><path d="M430 350H700" stroke="#f2c21a" strokeWidth="8" />
    <g fill="#171c36" fontWeight="700" fontSize="17" textAnchor="middle"><text x="565" y="385">60&quot;</text><text x="520" y="98">36 1/2&quot;</text><text x="424" y="226">48&quot;</text><text x="636" y="198">23 1/2&quot;</text></g>
  </svg>
);
