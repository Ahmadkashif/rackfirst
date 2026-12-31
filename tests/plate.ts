/** A made-up phone photo of an L-shaped plate, 36 x 24 in with a 12 x 10 in corner missing, letter paper on it, taken at a slant. */
import { deflateSync } from "node:zlib";
import type { Pt } from "../src/engine/geom.ts";

export const W = 1600, H = 1200, IN = 25.4;
export const piece: Pt[] = [[0, 0], [36, 0], [36, 14], [24, 14], [24, 24], [0, 24]].map(([x, y]) => [x * IN, y * IN]);
const paper: Pt[] = [[8, 5], [19, 5], [19, 13.5], [8, 13.5]].map(([x, y]) => [x * IN, y * IN]);
/** A camera tilted by 23 degrees. `lens` 1200 is a normal phone lens (26 mm); 1650 is the same phone zoomed in, from further away. */
export const see = (lens = 1200) => ([x, y]: Pt): Pt => { const t = 0.4, X = x - 18 * IN, Y = y - 12 * IN, z = lens * 0.88 + Y * Math.sin(t); return [W / 2 + lens * X / z, H / 2 - lens * Y * Math.cos(t) / z]; };
export const seen = piece.map(see()), sheet = paper.map(see());
export const zoomed = { lens: 1650 / Math.hypot(W, H) * 43.27, piece: piece.map(see(1650)), paper: paper.map(see(1650)) };
const inside = (p: Pt, r: Pt[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
export function grey(sheetAt = sheet, pieceAt = seen) {
  const data = new Float32Array(W * H); let k = 7;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { k = (k * 16807) % 2147483647; let s = 0; for (const [a, b] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { const q: Pt = [x + a - 0.5, y + b - 0.5]; s += inside(q, sheetAt) ? 225 : inside(q, pieceAt) ? 128 : 62; } data[y * W + x] = s / 4 + (k % 13) - 6; }
  return { data, width: W, height: H };
}
/** The same photo as a PNG file. */
export function png(): Buffer {
  const g = grey(), raw = Buffer.alloc((W + 1) * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) raw[y * (W + 1) + 1 + x] = g.data[y * W + x];
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }), crc = (b: Buffer) => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const part = (type: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(type), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(raw)), part("IEND", Buffer.alloc(0))]);
}
