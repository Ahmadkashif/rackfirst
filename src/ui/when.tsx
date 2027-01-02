import { dateIn } from "@/server/zone";
/** A date and time where the shop is. Written on the server, so that it is the same for everyone in the workspace. */
export const When = ({ ws, at, day = false }: { ws: { id: string }; at: string; day?: boolean }) => <time dateTime={at}>{dateIn(ws, at, day)}</time>;
