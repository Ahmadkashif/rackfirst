import { z } from "zod";
import { product } from "@config";
import { addressOf, answer, json } from "@/server/api";
import { sendMail } from "@/server/email";
import { env } from "@/server/env";
import { limit } from "@/server/limit";
import { Oops } from "@/server/errors";

const Message = z.object({ name: z.string().trim().min(1, "Tell us your name").max(100), email: z.email("Check the email address").max(200), message: z.string().trim().min(5, "Write a few words").max(5000) });
export const POST = (req: Request) => answer(req, async () => {
  limit(`contact:${addressOf(req.headers)}`, 5, 3600);
  const m = await json(req, Message, 20_000);
  const how = await sendMail({ to: env.named("CONTACT_EMAIL") ?? "contact@example.com", subject: `${product.name}: message from ${m.name.replace(/[\r\n]+/g, " ")}`, text: `${m.name} <${m.email}>\n\n${m.message}` });
  if (how === "failed") throw new Oops(502, "Your message could not be sent. Please try again later.");
});
