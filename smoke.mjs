import { fixture } from "./research.fixture.mjs";
import { artServer } from "./art-server.mjs";
import { chromium } from "playwright-core";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import {
  mkdtempSync,
  cpSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
// Programmatic injection has no user gesture to grant activeTab. Grant only the test host.
const dist = mkdtempSync(resolve(tmpdir(), "ink-fixture-"));
cpSync("dist", dist, { recursive: true });
const file = resolve(dist, "manifest.json");
const manifest = JSON.parse(readFileSync(file, "utf8"));
manifest.host_permissions = ["http://localhost/*", "http://127.0.0.1/*"];
writeFileSync(file, JSON.stringify(manifest));
const launch = () =>
  chromium.launchPersistentContext("", {
    executablePath: process.env.INK_CHROME,
    headless: true,
    args: ["--disable-extensions-except=" + dist, "--load-extension=" + dist],
  });
const article =
  "<title>How lighthouse lenses work</title><style>body{margin:6%;background:#fcf4e2;color:#162831}article{max-width:720px;font:22px/1.65 Georgia}h1{font-size:54px;line-height:1}</style><nav>COASTAL FIELD GUIDE</nav><article><h1>How lighthouse lenses work</h1><p>A small lamp can be seen far out at sea. The secret is in the way a stepped lens shapes its light.</p><h2>A light on the coast</h2><p>A lighthouse gives ships a visible reference point. Its beam marks dangerous shorelines.</p><p hidden>Do not include this private data in the response.</p><h2>A lens made of rings</h2><p>A Fresnel lens uses concentric rings to bend light in a common direction.</p><p>Different patterns of flashes help a captain identify a harbor.</p></article>";
let ctx, request;
const artCalls = [];
const illustrator = artServer(
  process.env.LIVE_ART
    ? undefined
    : async (input) => {
        artCalls.push(input);
        if (artCalls.length === 5) throw Error("Test art failure");
        if (artCalls.length === 6)
          await new Promise((resolve) => setTimeout(resolve, 350));
        return input.scenes.map((s, i) => ({
          alt: input.mode + " " + s.passage.slice(0, 25),
          kind: "diagram",
          guide: "captain",
          labels: [
            [90, 140, "Lens"],
            [210, 120, "Beam"],
          ],
          paths: [
            ["M10 230 L160 10 L310 230 Z", 2, 0, 3],
            ["M50 180 H270", -1, 0, 2],
          ],
        }));
      },
  process.env.LIVE_RESEARCH ? undefined : fixture(),
);
const server = createServer(async (req, res) => {
  if (req.url === "/api/page") {
    let str = "";
    for await (const chunk of req) str += chunk;
    request = JSON.parse(str);
    if (request.mode === "journal") {
      res.writeHead(429);
      res.end(JSON.stringify({ error: { message: "Test quota exhausted" } }));
      return;
    }
    res.write("root = Col([pages])\npages = MangaPage([");
    res.end('{title:"AI test",caption:"A focused beam",source:"p1"}])');
    return;
  }
  res.setHeader("Content-Type", "text/html");
  res.end(article);
});
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  await new Promise((resolve) => illustrator.listen(0, "127.0.0.1", resolve));
  const bg = resolve(dist, "background.js");
  writeFileSync(
    bg,
    readFileSync(bg, "utf8")
      .replace("127.0.0.1:3187", "127.0.0.1:" + illustrator.address().port)
      .replace("localhost:3000", "localhost:" + server.address().port),
  );
  ctx = await launch();
  const worker =
    ctx.serviceWorkers()[0] ||
    (await ctx.waitForEvent("serviceworker", { timeout: 8000 }));
  const page = await ctx.newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto("http://localhost:" + server.address().port);
  const original = await page.locator("article").innerHTML();
  const inject = () =>
    worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ url: "http://localhost/*" });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["ink.js"],
      });
    });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const check = async (mode) =>
    page
      .locator(".print." + mode)
      .first()
      .waitFor();
  for (const [width, height] of [
    [1440, 900],
    [768, 960],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await inject();
    await check("manga");
    assert.equal(await page.locator(".print").count(), 4);
    const toggle = page.getByRole("button", { name: "Color manga" });
    assert.equal(await toggle.getAttribute("aria-pressed"), "false");
    const first = page.locator(".print").first();
    const source = await first.getAttribute("data-source");
    await toggle.click();
    assert.equal(await page.locator(".print.colored").count(), 4);
    assert.equal(await first.getAttribute("data-source"), source);
    assert.match(
      await first
        .locator(".scene")
        .evaluate((el) => getComputedStyle(el).backgroundImage),
      /linear-gradient/,
    );
    await click("Fullscreen");
    await page.locator(".immersive").waitFor();
    await page.waitForFunction(
      () => document.fullscreenElement?.localName === "sensei-ink",
      null,
      { timeout: 3000 },
    );
    assert.equal(await page.locator(".line").isVisible(), false);
    await click("∞ Explore");
    await page
      .getByLabel("Next question")
      .fill("Why are sunsets blue on Mars?");
    await page.getByLabel("Research mode").selectOption("compare");
    await click("Research & add chapter →");
    await page
      .locator(".chapterbar,[role=alert]")
      .first()
      .waitFor({ timeout: process.env.LIVE_RESEARCH ? 90000 : 6000 });
    if (await page.locator("[role=alert]").count())
      throw Error(await page.locator("[role=alert]").first().innerText());
    for (const theme of ["Manga", "Journal"]) {
      await click(theme);
      await page
        .locator(".print." + theme.toLowerCase())
        .first()
        .waitFor();
      const portraits = await page
        .locator(".leaf .specialist")
        .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
      assert.equal(portraits.length, new Set(portraits).size);
      assert.ok(await page.locator(".evidence").count());
      assert.equal(await page.locator(".motif.rays").count(), 0);
      assert.ok(
        await page
          .locator(".sheet")
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
      if (!process.env.LIVE_RESEARCH) {
        assert.ok(await page.locator('[data-view="clip"]').count());
        assert.ok(await page.locator('[data-view="thread"]').count());
      }
      if (process.env.DESK_PREVIEW)
        await page.screenshot({
          path: "Desk" + theme + width + ".png",
          animations: "disabled",
        });
    }
    await click("Manga");
    await page.locator(".print .source").first().click();
    await page.locator(".explore a").waitFor({ timeout: 3000 });
    await page.locator(".dismiss").click();
    if (width === 1440) {
      await click("+ Next");
      await page
        .getByLabel("Next question")
        .fill("https://youtu.be/I78GvmIQpF0");
      await click("Research & add chapter →");
      await page
        .locator(".evidence a,[role=alert]")
        .first()
        .waitFor({ timeout: 90000 });
      if (await page.locator("[role=alert]").count())
        throw Error(await page.locator("[role=alert]").first().innerText());
      const times = await page
        .locator(".evidence a")
        .evaluateAll((els) => els.map((a) => a.href));
      assert.ok(
        times.length >= 4 && times.every((t) => t.includes("I78GvmIQpF0&t=")),
      );
      await page.locator(".chapterbar button").first().click();
    }
    await page.locator(".chapterbar button").first().click();
    await click("Journal");
    await page.locator(".journal.immersive").waitFor();
    assert.equal(await toggle.count(), 0);
    await click("Exit fullscreen");
    await page.waitForFunction(() => !document.fullscreenElement);
    await click("Manga");
    assert.equal(await toggle.getAttribute("aria-pressed"), "true");
    await toggle.click();
    assert.equal(await page.locator(".print.colored").count(), 0);
    if (process.env.INK_PREVIEW && width === 1440)
      await page.screenshot({ path: "preview.png", animations: "disabled" });
    const line = page.getByRole("slider");
    const rect = await line.boundingBox();
    await page.mouse.move(rect.x + 12, 220);
    await page.mouse.down();
    await page.mouse.move(100, 190, { steps: 8 });
    await page.mouse.up();
    assert.equal(await line.getAttribute("aria-valuenow"), "100");
    await line.press("Home");
    await click("Journal");
    await check("journal");
    await page.locator(".face").first().click();
    await page.locator(".detail").waitFor();
    await click("↖ Show source");
    await click("Ink companion");
    await click("In place");
    await page.locator("sensei-ink-note").first().waitFor();
    assert.equal(await page.locator("sensei-ink-note").count(), 4);
    assert.equal(await page.locator("article p").first().isVisible(), false);
    await click("Manga");
    await check("manga");
    await click("Ink companion");
    await click("Trace next passage ↗");
    await page.locator("article p").first().waitFor();
    await page.locator(".pointer").waitFor();
    await click("Split view");
    await page.keyboard.press("Escape");
    await page.locator("sensei-ink").waitFor({ state: "detached" });
    assert.equal(await page.locator("article").innerHTML(), original);
    console.log(
      width,
      "drag, keyboard, both editions, flip, trace, guide, inline and cleanup passed",
    );
  }
  const more = [
    "The lamp sits at the focus of the lens.",
    "Each ring bends a different portion of the light.",
    "The beam sweeps across the horizon as the lens rotates.",
    "Fog can scatter the light before it reaches a ship.",
    "Keepers once wound the clockwork by hand.",
    "The lamp also needs protection from sea spray.",
    "A prism redirects light from above the flame.",
    "A chart lists the pattern of flashes for each light.",
    "A red sector warns of nearby rocks.",
    "Modern beacons often use efficient LEDs.",
    "The lantern room encloses the entire assembly.",
    "Crews compare the signal to their chart.",
  ];
  await page.locator("article").evaluate(
    (el, texts) =>
      texts.forEach((text) => {
        const p = document.createElement("p");
        p.textContent = text;
        el.append(p);
      }),
    more,
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await inject();
  for (const edition of ["Manga", "Journal"]) {
    await click(edition);
    await page.getByRole("slider").press("Home");
    await page.locator('.binding[data-spread="2"]').waitFor();
    const ids = () =>
      page
        .locator(".leaf .print")
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.source));
    assert.equal((await ids()).length, 11);
    await page.evaluate(() => document.fonts.ready);
    if (process.env.INK_PREVIEW)
      await page.screenshot({ path: edition + ".png", animations: "disabled" });
    await page.locator(".forward").scrollIntoViewIfNeeded();
    const corner = await page.locator(".forward").boundingBox();
    await page.mouse.move(corner.x + 18, corner.y + 35);
    await page.mouse.down();
    await page.mouse.move(corner.x - 440, corner.y - 155, { steps: 8 });
    await page.locator(".reverse").waitFor();
    if (process.env.INK_PREVIEW)
      await page.screenshot({ path: edition + "-turn.png" });
    await page.mouse.up();
    await page.locator('.leaf [data-source="p12"]').waitFor();
    assert.deepEqual(await ids(), ["p12", "p13", "p14", "p15", "p16"]);
    await click("↖ Show source");
    await click("Ink companion");
    await page.locator('.leaf [data-source="p12"]').waitFor();
    await click("Previous page");
    await page.locator('.leaf [data-source="p1"]').waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.binding[data-spread="1"]').waitFor();
    assert.equal((await ids()).length, 6);
    await click("Next page");
    await page.locator('.leaf [data-source="p7"]').waitFor();
    await page
      .getByRole("button", { name: "Previous page" })
      .press("ArrowLeft");
    await page.locator('.leaf [data-source="p1"]').waitFor();
    await page.setViewportSize({ width: 1440, height: 1000 });
    console.log(
      edition,
      "spreads, pointer turn, source return, responsive repagination and keyboard passed",
    );
  }
  await inject();
  await page.reload();
  await page
    .locator("p")
    .first()
    .evaluate((p) => {
      const r = document.createRange();
      r.setStart(p.firstChild, 2);
      r.setEnd(p.firstChild, 12);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
    });
  await inject();
  await check("manga");
  assert.equal(await page.locator(".speech").innerText(), "small lamp");
  await inject();
  await page.locator("sensei-ink").waitFor({ state: "detached" });
  console.log("Selected text and toolbar toggle passed");
  await page.reload();
  await inject();
  await check("manga");
  for (const mode of ["Manga", "Journal"]) {
    await click(mode);
    await click("Illustrate");
    await click("Send & illustrate");
    const result = page.locator(".inkArt, [role=alert]").first();
    await result.waitFor({ timeout: 95000 });
    if (await page.locator("[role=alert]").count())
      throw Error(await page.locator("[role=alert]").innerText());
    await page
      .getByText("Illustrated ✓", { exact: true })
      .waitFor({ timeout: 95000 });
    assert.equal(await page.locator(".inkArt").count(), 4);
    assert.ok(await page.locator(".specialist").count());
    assert.ok(await page.locator(".legend").count());
    await click("Fullscreen");
    await page.locator(".immersive").waitFor();
    if (process.env.LIVE_ART)
      await page.screenshot({ path: mode + "-live.png" });
    await click("↖ Show source");
    await page.waitForFunction(() => !document.fullscreenElement);
    await click("Ink companion");
  }
  if (!process.env.LIVE_ART)
    assert.deepEqual(
      artCalls.map((a) => a.scenes.length),
      [3, 1, 3, 1],
    );
  console.log("Article artwork passed for both editions");
  await click("Manga");
  await click("AI rewrite ↗");
  await click("Send & rewrite");
  await page.getByText("A focused beam").waitFor();
  assert.equal(request.page.passages.length, 4);
  if (!process.env.LIVE_ART) {
    await click("Illustrate");
    await click("Send & illustrate");
    await page.locator("[role=alert]").waitFor();
    assert.match(
      await page.locator("[role=alert]").innerText(),
      /Test art failure/,
    );
    assert.equal(await page.locator(".scene .specialist").count(), 1);
    await click("Dismiss");
    await click("Illustrate");
    await click("Send & illustrate");
    await page.getByText("Drawing 1 of 1 ×").click();
    await page.getByText("Illustrate", { exact: true }).waitFor();
    console.log("Art failure fallback and cancellation passed");
  }
  await click("Journal");
  await click("AI rewrite ↗");
  await click("Send & rewrite");
  await page.getByText("Test quota exhausted").waitFor();
  assert.equal(await page.locator(".print.journal").count(), 4);
  console.log(
    "Mocked AI stream, source matching, error display and local fallback passed",
  );
} finally {
  await ctx?.close();
  server.close();
  illustrator.close();
  rmSync(dist, { recursive: true, force: true });
}
