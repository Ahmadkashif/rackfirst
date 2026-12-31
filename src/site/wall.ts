import data from "./wall.json";
export type WallPiece = { code: string; w: number; h: number; plate: string; bad: string[]; back: string[]; parts: string[] };
export const wall: WallPiece[] = data;
