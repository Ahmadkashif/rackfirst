"use client";
import { Field, Form } from "./form";
import { send } from "./send";
export function ContactForm() {
  return <Form button="Send message" action={async (v, f) => { await send("/api/contact", v); f.reset(); return "Thank you. Your message is on its way, and the answer comes by email."; }}>
    <Field label="Your name" name="name" autoComplete="name" maxLength={100} /><Field label="Email" name="email" type="email" autoComplete="email" maxLength={200} />
    <p data-part="field"><label htmlFor="message">Message</label><textarea id="message" name="message" required maxLength={5000} /></p>
  </Form>;
}
