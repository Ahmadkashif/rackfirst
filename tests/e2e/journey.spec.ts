import { expect, type Page, test } from "@playwright/test";
import { png, seen, sheet, W } from "../plate";
import { checkPage, lastMail, linkIn, newEmail, password, signIn, signUp } from "./helpers";

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});
/** A drawing as a shop's CAD would save it: a plate with rounded ends and two holes, in inches. */
const bracket = ["0", "SECTION", "2", "HEADER", "9", "$INSUNITS", "70", "1", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES",
  "0", "LWPOLYLINE", "8", "CUT", "90", "4", "70", "1", "10", "0", "20", "0", "10", "8", "20", "0", "42", "1", "10", "8", "20", "4", "10", "0", "20", "4", "42", "1",
  "0", "CIRCLE", "8", "CUT", "10", "0", "20", "2", "40", "0.5", "0", "CIRCLE", "8", "CUT", "10", "8", "20", "2", "40", "0.5", "0", "ENDSEC", "0", "EOF", ""].join("\n");
const menu = async (page: Page, name: string) => { await page.locator(".menu summary").click(); await page.locator(".menu").getByRole("link", { name }).click(); };
const saved = async (page: Page, name: string | RegExp) => { const d = page.waitForEvent("download"); await page.getByRole("link", { name, exact: typeof name === "string" }).first().click(); return (await d).suggestedFilename(); };

test("one week: materials, rack, photo, drawing, plan, tickets, cut, undo, and next week", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const email = await signUp(page, "Owner", "Corner Fab");

  // the first screen leads through the steps
  await expect(page.getByRole("heading", { name: "Welcome, Owner" })).toBeVisible();
  await page.getByRole("link", { name: "Add materials" }).click();
  await page.getByLabel("Material", { exact: true }).fill("3/16 A36");
  await page.getByLabel("Price, USD").fill("$248");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByText('3/16 A36 96" x 48" at $248')).toBeVisible();

  // a typed L shape
  await page.goto("/app/rack/add");
  await page.getByLabel("Shape").selectOption("corner");
  for (const [l, v] of [["Width, in", "40"], ["Height, in", "30 1/2"], ["Missing width, in", "20"], ["Missing height, in", "12"]]) await page.getByLabel(l, { exact: true }).fill(v);
  await page.getByLabel("Where it is").fill("Rack A, slot 2");
  await page.getByRole("button", { name: "Put on the rack" }).click();
  await expect(page.getByText("Added R-0001.")).toBeVisible();

  // a pasted list
  await page.getByRole("link", { name: "Paste a list" }).click();
  await page.getByLabel("Your list").fill("material\twidth\theight\tqty\tlocation\n3/16 A36\t24\t18\t2\tRack B\n14 ga steel\t30\t20\t1\tRack B\n3/16 A36\tten\t4\t1\t\n");
  await page.getByRole("button", { name: "Check the list" }).click();
  await expect(page.getByRole("heading", { name: "3 pieces found" })).toBeVisible();
  await expect(page.getByText("These lines are left out")).toBeVisible();
  await page.getByRole("button", { name: "Put 3 on the rack" }).click();
  await expect(page.getByText("4 pieces,")).toBeVisible();

  // a photo, with taps that miss by some pixels
  await page.goto("/app/rack/add?by=photo");
  await page.getByLabel("Photo of the piece").setInputFiles({ name: "plate.png", mimeType: "image/png", buffer: png() });
  await expect(page.getByText("Tap the paper's corners. 4 to go.")).toBeVisible();
  const shot = page.locator(".shot");
  for (const [i, [x, y]] of [...sheet, ...seen].entries()) { await shot.scrollIntoViewIfNeeded(); const b = (await shot.boundingBox())!, k = b.width / W; await shot.click({ position: { x: (x + (i % 2 ? 6 : -5)) * k, y: (y + (i % 3 ? 5 : -6)) * k } }); }
  await page.getByRole("button", { name: "Find the edges" }).click();
  await expect(page.getByText("Edges found.")).toBeVisible();
  await expect(page.getByRole("row", { name: /A to B 36"/ })).toBeVisible();
  await page.getByLabel("By tape, in").fill("33");
  await expect(page.getByText(/off your tape/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Put on the rack" })).toHaveCount(0);
  await page.getByLabel("By tape, in").fill("36");
  await expect(page.getByText(/The photo was within .* of your tape/)).toBeVisible();
  await checkPage(page);
  await page.getByLabel("Material").selectOption({ label: "3/16 A36" });
  await page.getByRole("button", { name: "Put on the rack" }).click();
  await expect(page.getByText("Added R-0005.")).toBeVisible();
  expect(await saved(page, "Print its label")).toMatch(/\.pdf$/);

  // a job with a drawing and a typed part
  await page.getByRole("link", { name: "Jobs", exact: true }).click();
  await page.getByLabel("Job", { exact: true }).fill("2241 stair");
  await page.getByLabel("Due").fill("2030-01-15");
  await page.getByRole("button", { name: "Add job" }).click();
  await expect(page.getByRole("heading", { name: "2241 stair" })).toBeVisible();
  await page.getByLabel("DXF files").setInputFiles({ name: "bracket.dxf", mimeType: "application/dxf", buffer: Buffer.from(bracket) });
  await expect(page.getByText('12" x 4"').first()).toBeVisible();
  await page.getByLabel("Quantity").fill("6");
  await page.getByLabel("Material").last().selectOption({ label: "3/16 A36" });
  await page.getByRole("button", { name: "Add to the job" }).click();
  await expect(page.getByRole("heading", { name: "6 x bracket" })).toBeVisible();
  await page.getByRole("button", { name: "Type sizes" }).click();
  await page.getByLabel("Width, in").fill("50"); await page.getByLabel("Height, in").fill("30"); await page.getByLabel("Part name").last().fill("Landing");
  await page.getByLabel("Material").last().selectOption({ label: "3/16 A36" });
  await page.getByRole("button", { name: "Add to the job" }).click();
  await expect(page.getByRole("heading", { name: "1 x Landing" })).toBeVisible();
  await checkPage(page);

  // the plan
  await page.getByRole("button", { name: "Plan the week" }).click();
  await expect(page.getByRole("heading", { name: "Buy 1 sheet for $248" })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText(/6 of 7 parts come off the rack/)).toBeVisible();
  await checkPage(page);
  expect(await saved(page, "Print cut tickets")).toMatch(/\.pdf$/);
  expect(await saved(page, "Download DXF files")).toMatch(/\.zip$/);
  expect(await saved(page, "as CSV")).toMatch(/\.csv$/);

  // cut one layout, undo it, cut it again
  const code = /R-\d{4}/.exec(await page.locator(".layouts h3 a", { hasText: "R-" }).first().innerText())![0];
  await page.getByRole("link", { name: "Rack", exact: true }).click();
  await expect(page.locator(".shelf b", { hasText: code })).toHaveCount(1);
  await page.goBack();
  await page.locator(".layouts h3 a", { hasText: code }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(code);
  await checkPage(page);
  await page.getByRole("button", { name: "Mark as cut" }).click();
  await expect(page.getByRole("heading", { name: "Cut", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Yes, undo" }).click();
  await page.getByRole("button", { name: "Mark as cut" }).click();
  await expect(page.getByRole("heading", { name: "Cut", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Rack", exact: true }).click();
  await expect(page.locator(".shelf b", { hasText: code })).toHaveCount(0);

  // a colleague joins from the message and sees the same rack
  const guest = newEmail("guest");
  await menu(page, "Workspace and people");
  // The zone came from the browser when the workspace was made.
  const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles"); await checkPage(page);
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByRole("heading", { name: guest })).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Corner Fab" })).toBeVisible();
  await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest");
  await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await expect(theirs.getByRole("heading", { name: "Buy 1 sheet for $248" })).toBeVisible();
  await theirs.goto("/app/settings");
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await expect(theirs.getByText("Pacific. An owner can change it.")).toBeVisible(); await expect(theirs.getByRole("combobox", { name: "Time zone" })).toHaveCount(0);
  await other.close();

  // tomorrow: forgot the password, and everything is still there
  await page.locator(".menu summary").click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/");
  await page.goto("/forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  await expect(page.getByRole("heading", { name: "Buy 1 sheet for $248" })).toBeVisible();
  await page.goto("/app/history");
  await expect(page.getByText(`Owner undid the cut of ${code}`)).toBeVisible();
  await expect(page.getByText(/Owner changed the time zone to America\/Los_Angeles/)).toBeVisible();
  await page.goto("/app/settings");
  expect(await saved(page, "Download everything")).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
  expect(errors).toEqual([]);
});

test("look around the sample without an account, by keyboard", async ({ page }) => {
  test.setTimeout(180_000); // 14 screens, each with a full axe scan
  await page.goto("/");
  await page.getByRole("button", { name: "Look around a sample shop" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/app", { timeout: 60_000 });
  await expect(page.getByText("This is a made-up sample shop.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Buy/);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  const paths = ["/app", "/app/rack", "/app/rack/add", "/app/rack/add?by=photo", "/app/rack/add?by=list", "/app/rack/add?by=drawing", "/app/jobs", "/app/shop", "/app/plans", "/app/history", "/app/settings"];
  for (const from of ["/app", "/app/rack", "/app/jobs"]) { await page.goto(from); paths.push((await page.locator(".layouts h3 a, .shelf a, .jobs a").first().getAttribute("href"))!); }
  for (const p of paths) { await page.goto(p); await checkPage(page); }
  // corners of a photo can be set without a mouse
  await page.goto("/app/rack/add?by=photo");
  await page.getByLabel("Photo of the piece").setInputFiles({ name: "plate.png", mimeType: "image/png", buffer: png() });
  await page.getByRole("button", { name: "Add a point to move with the arrow keys" }).click();
  const dot = page.getByRole("button", { name: /Paper corner 1/ }), was = await dot.getAttribute("style");
  await dot.focus(); await page.keyboard.press("Shift+ArrowLeft");
  expect(await dot.getAttribute("style")).not.toBe(was);
});

test("a leftover with a round bite is typed in, and a narrow strip doesn't count in its size", async ({ page }) => {
  await page.goto("/"); await page.getByRole("button", { name: /sample/i }).first().click(); await page.waitForURL("**/app");
  await page.goto("/app/rack/add"); await page.getByLabel("Shape").selectOption({ label: "A round bite out of one side" });
  for (const [l, v] of [["Width, in", "58"], ["Height, in", "34"], ["Width of the bite, in", "28"], ["Depth of the bite, in", "15"], ["Bite starts, from the left, in", "16"]]) await page.getByLabel(l, { exact: true }).fill(v);
  await expect(page.getByText("A round bite is at most half as deep as it is wide.")).toBeVisible(); await page.getByLabel("Depth of the bite, in", { exact: true }).fill("14");
  await expect(page.getByRole("img", { name: "The shape you typed" })).toBeVisible(); await checkPage(page); await page.getByRole("button", { name: "Put on the rack" }).click(); await expect(page.getByText(/Added R-\d+\./)).toBeVisible();
  const made = (await page.getByText(/Added R-\d+\./).textContent())!.match(/R-\d+/)![0]; await page.goto("/app/rack"); await page.getByRole("link", { name: new RegExp(made) }).click(); await expect(page.getByText('58" x 34"', { exact: true })).toBeVisible(); await expect(page.getByText("Typed sizes")).toBeVisible();
  // an L with a strip of 3/16
  await page.goto("/app/rack/add"); await page.getByLabel("Shape").selectOption("corner"); for (const [l, v] of [["Width, in", "28 3/16"], ["Height, in", "48"], ["Missing width, in", "28"], ["Missing height, in", "22"]]) await page.getByLabel(l, { exact: true }).fill(v);
  await page.getByRole("button", { name: "Put on the rack" }).click(); await expect(page.getByText(/Added R-\d+\./)).toBeVisible(); await page.goto("/app/rack"); await expect(page.getByText('28 3/16" x 48" overall, 28 3/16" x 26" without the narrow strip')).toBeVisible(); await checkPage(page);
});

test("a message from the contact page lands in the outbox", async ({ page }) => {
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Sam");
  await page.getByLabel("Email").fill("sam@example.com");
  await page.getByLabel("Message").fill("Can it read my drawings?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Thank you.")).toBeVisible();
  expect(lastMail("contact@example.com")).toContain("Can it read my drawings?");
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every open page is accessible and fits the screen", async ({ page }) => {
  test.setTimeout(240_000);
  for (const path of ["/", "/how-it-works", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(path); await page.waitForTimeout(path === "/" ? 3000 : 0); await checkPage(page); }
  await signUp(page);
  for (const path of ["/app", "/app/rack", "/app/jobs", "/app/shop", "/app/plans", "/app/settings", "/app/account"]) { await page.goto(path); await checkPage(page); }
});

test("a visitor can change the leftover on the home page and the job is fitted again", async ({ page }) => {
  await page.goto("/");
  const grip = page.getByRole("button", { name: /^Missing corner, 28 by 18 inches/ }), says = page.locator(".readout b");
  await expect(says).toHaveText("15 of 20 parts fit");
  await grip.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Shift+ArrowRight");
  await expect(page.getByRole("button", { name: /^Missing corner, 10 by 18 inches/ })).toBeVisible();
  await expect(says).toHaveText(/^(1[5-9]|20) of 20 parts fit$/, { timeout: 20_000 });
});

test("the pricing page works out how long one saved sheet pays for", async ({ page }) => {
  await page.goto("/pricing");
  await page.getByLabel("What did your last full sheet cost?").fill("390");
  await expect(page.getByText("10 months")).toBeVisible();
});
