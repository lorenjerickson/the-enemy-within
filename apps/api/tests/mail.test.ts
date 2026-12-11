import { test } from "node:test";
import assert from "node:assert/strict";
import { invitationMail } from "../src/mail/invitation.ts";
import { ResendMailer } from "../src/mail/mailer.ts";

test("the invitation email names the GM and the roles, with the link (wording reviewed with the G2 list)", () => {
  const m = invitationMail({ to: "kim@example.test", gmName: "Loren", roles: ["player", "gm"], link: "http://localhost:3100/" });
  assert.equal(m.subject, "Loren invited you to play");
  assert.match(m.text, /^Loren has invited you to join their table on Wanderlust as a player and a GM\./);
  assert.match(m.text, /Sign in with this email address: http:\/\/localhost:3100\//);
  assert.match(m.text, /No password needed: we'll email you a code each time\./);
  assert.match(invitationMail({ to: "x@example.test", gmName: "<b>Eve</b>", roles: ["player"], link: "http://x/" }).html, /&#60;b&#62;Eve/, "names are escaped in HTML");
});

test("Resend gets the message with the key and the sender; a refusal throws", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const ok = new ResendMailer("re_test", "Wanderlust <invitations@example.test>", async (url, init) => {
    calls.push({ url: String(url), init: init! });
    return new Response(JSON.stringify({ id: "1" }), { status: 200 });
  });
  await ok.send({ to: "kim@example.test", subject: "s", text: "t", html: "h" });
  assert.equal(calls[0].url, "https://api.resend.com/emails");
  assert.equal((calls[0].init.headers as Record<string, string>).authorization, "Bearer re_test");
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), { from: "Wanderlust <invitations@example.test>", to: ["kim@example.test"], subject: "s", text: "t", html: "h" });
  const no = new ResendMailer("re_bad", "x@example.test", async () => new Response("{\"message\":\"invalid key\"}", { status: 401 }));
  await assert.rejects(no.send({ to: "a@example.test", subject: "s", text: "t", html: "h" }), /Resend refused the message \(401\)/);
});
