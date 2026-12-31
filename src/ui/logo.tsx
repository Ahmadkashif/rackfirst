/** The mark: an odd piece of metal standing on a shelf, with one part already scribed on it. Drawn by hand, see brand/. */
export const Mark = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="mark"><path className="m1" d="M3 3h13v8h13v14H3z" /><path className="m2" d="M7 21v-8l8 8z" /><path className="m3" d="M1 29h30" /></svg>
);
export const Logo = () => <span className="logo"><Mark /><span>Rackfirst</span></span>;
