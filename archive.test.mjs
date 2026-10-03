import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { chromium } from "playwright";
import { createArchiveServer } from "./serve.mjs";

const context = vm.createContext({ window: {} });
vm.runInContext(await readFile(new URL("./data.js", import.meta.url), "utf8"), context);
const archive = context.window.ARCHIVE;

test("every album track has unique, complete, attributable research", () => {
  assert.equal(archive.tracks.length, 14);
  assert.equal(new Set(archive.tracks.map(track => track.id)).size, 14);
  assert.equal(new Set(archive.tracks.flatMap(track => track.references.map(ref => ref.id))).size, 19);
  const ids = new Set(archive.tracks.map(track => track.id));
  for (const [index, track] of archive.tracks.entries()) {
    assert.equal(track.number, index + 1);
    assert.match(track.duration, /^\d:\d{2}$/);
    assert.ok(track.summary && track.room && track.teaser && track.producer);
    assert.ok(track.themes.length >= 2);
    assert.equal(archive.sources[track.sources[0]].type, "artist");
    for (const ref of track.references) {
      assert.ok(["direct", "strong", "open"].includes(ref.confidence));
      assert.ok(ref.limit && ref.mechanism && ref.evidence && ref.meaning);
      assert.ok(ref.sources.length >= 1);
      for (const id of ref.sources) assert.ok(archive.sources[id], "Missing source: " + id);
    }
    for (const id of track.sources) assert.ok(archive.sources[id]);
  }
  for (const thread of archive.threads) for (const id of thread.tracks) assert.ok(ids.has(id));
  for (const source of Object.values(archive.sources)) assert.equal(new URL(source.url).protocol, "https:");
  assert.equal(archive.album.artistConfirmedInspirationStatements, 0);
});

test("local server serves only intended public files", async () => {
  const server = createArchiveServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    for (const file of ["/", "/styles.css", "/data.js", "/app.js", "/research.md"]) {
      assert.equal((await fetch(base + file)).status, 200, file);
    }
    const head = await fetch(base + "/", { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");
    assert.equal((await fetch(base + "/%ZZ")).status, 400);
    assert.equal((await fetch(base + "/package.json")).status, 404);
    assert.equal((await fetch(base + "/.openai/hosting.json")).status, 404);
    assert.equal((await fetch(base + "/%2E%2E/%2E%2E/etc/passwd")).status, 404);
    assert.equal((await fetch(base + "/", { method: "POST" })).status, 405);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test("desktop discovery, organized research, snow, keyboard and mobile layout work", { timeout: 120000 }, async t => {
  const server = createArchiveServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 1024 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error" && !message.text().includes("net::") && !message.text().includes("Failed to load resource")) errors.push(message.text());
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".track-card");
    assert.equal(await page.locator(".track-card").count(), 14);
    assert.equal(await page.locator("#weather-toggle").getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator("#weather").isVisible(), true);
    assert.equal(await page.locator("#notebook-open, [data-pin], #personal-note").count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

    await t.test("search understands title punctuation and reference titles", async () => {
      const input = page.locator("#archive-search");
      await input.fill("dixon_steele");
      assert.equal(await page.locator(".track-card").count(), 1);
      await input.fill("resident evil");
      assert.equal(await page.locator(".track-card").count(), 1);
      assert.match(await page.locator(".track-card").innerText(), /uroboros/);
      await input.fill("notareferencezzz");
      assert.equal(await page.locator(".track-card").count(), 0);
      assert.equal(await page.locator("#empty-state").isVisible(), true);
      await page.locator("#reset-search").click();
      assert.equal(await page.locator(".track-card").count(), 14);
    });

    await t.test("confidence filtering and map view remain consistent", async () => {
      await page.locator('[data-filter="direct"]').click();
      assert.equal(await page.locator(".track-card").count(), archive.tracks.filter(track => track.references.some(ref => ref.confidence === "direct")).length);
      await page.locator('[data-filter="all"]').click();
      await page.locator("#house-view").click();
      assert.equal(await page.locator("#track-grid").evaluate(el => el.classList.contains("house-mode")), true);
      assert.equal(await page.locator("#house-note").isVisible(), true);
      await page.screenshot({ path: "preview-desktop-house.png", fullPage: true });
      await page.locator("#grid-view").click();
    });

    await t.test("every file opens with evidence, source links and safe external links", async () => {
      for (const track of archive.tracks) {
        await page.locator('.track-card [data-open="' + track.id + '"]').click();
        assert.equal(await page.locator("#dossier-title").innerText(), track.title);
        assert.equal(await page.locator("#dossier .reference-card").count(), track.references.length);
        assert.equal(await page.locator(".track-section .reference-card").count(), track.references.filter(ref => ref.confidence !== "open").length);
        assert.equal(await page.locator(".possible-connections .reference-card").count(), track.references.filter(ref => ref.confidence === "open").length);
        assert.equal(await page.locator("#dossier details[open]").count(), 0);
        assert.match(await page.locator(".case-label").first().innerText(), /references in the song/);
        assert.match(await page.locator(".case-label").nth(1).innerText(), /themes/);
        assert.ok(await page.locator("#dossier .source-links a").count() >= 1);
        assert.equal(await page.locator('#dossier a[target="_blank"]').evaluateAll(links => links.every(link => link.rel.includes("noopener"))), true);
        await page.keyboard.press("Escape");
        await page.waitForFunction(id => document.activeElement?.dataset.open === id, track.id);
      }
      assert.equal(await page.locator("#visited-count").innerText(), "14");
    });

    await t.test("evidence, comparisons and research notes open independently", async () => {
      await page.locator('.track-card [data-open="dixon-steele"]').click();
      const evidence = page.locator(".track-section .evidence-details").first();
      assert.equal(await evidence.locator(".source-links a").first().isVisible(), false);
      await evidence.locator("summary").click();
      assert.equal(await evidence.locator(".source-links a").first().isVisible(), true);
      const possible = page.locator(".possible-connections");
      assert.equal(await possible.locator(".reference-card").first().isVisible(), false);
      await possible.locator(":scope > summary").click();
      assert.equal(await possible.locator(".reference-card").first().isVisible(), true);
      assert.match(await possible.innerText(), /Peaky Blinders/);
      assert.equal(await page.locator(".research-notes").evaluate(el => el.open), false);
      await page.keyboard.press("Escape");
      await page.locator('.track-card [data-open="pigeon-hole"]').click();
      await page.locator(".research-notes > summary").click();
      assert.match(await page.locator(".research-notes").innerText(), /26 counts the narrator’s friends killed/);
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => location.hash === "#archive");
    });

    await t.test("snow starts on, preserves visited songs and remembers explicit settings", async () => {
      const legacy = { visited: ["what-if", "what-if", "missing-track"], pins: ["lonely-place"], note: "Earlier private notes", snow: false };
      await page.evaluate(value => {
        localStorage.removeItem("sewerperson.house-of-references.v2");
        localStorage.setItem("sewerperson.house-of-references.v1", JSON.stringify(value));
      }, legacy);
      await page.goto(base, { waitUntil: "domcontentloaded" });
      assert.equal(await page.locator("#weather-toggle").getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator("#visited-count").innerText(), "01");
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("sewerperson.house-of-references.v2")));
      assert.deepEqual(stored, { visited: ["what-if"], snow: true });
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("sewerperson.house-of-references.v1"))), legacy);
      await page.locator("#weather-toggle").click();
      assert.equal(await page.locator("#weather").isVisible(), false);
      await page.reload({ waitUntil: "domcontentloaded" });
      assert.equal(await page.locator("#weather-toggle").getAttribute("aria-pressed"), "false");
      assert.equal(await page.locator("#visited-count").innerText(), "01");
      await page.locator("#weather-toggle").click();
      await page.reload({ waitUntil: "domcontentloaded" });
      assert.equal(await page.locator("#weather-toggle").getAttribute("aria-pressed"), "true");
    });

    await t.test("source cabinet, deep links, trails and original Easter egg work", async () => {
      await page.locator("#sources-open").click();
      assert.equal(await page.locator(".source-item").count(), Object.keys(archive.sources).length);
      await page.keyboard.press("Escape");
      await page.goto(base + "/#track/house-of-moss", { waitUntil: "domcontentloaded" });
      assert.equal(await page.locator("#dossier-title").innerText(), "house of moss");
      await page.evaluate(() => { location.hash = "#track/%"; });
      await page.waitForFunction(() => !document.querySelector("#dossier").open);
      await page.evaluate(() => { location.hash = "#track/not-a-song"; });
      await page.waitForFunction(() => location.hash === "#track/not-a-song");
      assert.equal(await page.locator("#dossier").isVisible(), false);
      await page.evaluate(() => { location.hash = "#track/house-of-moss"; });
      await page.waitForFunction(() => document.querySelector("#dossier").open);
      await page.keyboard.press("ArrowRight");
      assert.equal(await page.locator("#dossier-title").innerText(), "baby jane");
      await page.keyboard.press("Escape");
      await page.locator('[data-thread="bodies"] > summary').click();
      await page.locator('[data-route="bodies"][data-open="angel-wings"]').click();
      await page.keyboard.press("ArrowRight");
      assert.equal(await page.locator("#dossier-title").innerText(), "man of scrap");
      await page.keyboard.press("Escape");
      await page.locator("#secret-door").click();
      assert.match(await page.locator("#cabinet").innerText(), /doormat/);
      await page.keyboard.press("Escape");
    });

    await t.test("phone layout has no horizontal overflow, including long dossiers", async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(base, { waitUntil: "domcontentloaded" });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.locator('.track-card [data-open="man-of-scrap"]').click();
      assert.equal(await page.locator("#dossier").evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
      assert.equal(await page.locator(".dossier-main").evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
      await page.screenshot({ path: "preview-mobile-file.png", fullPage: false });
      await page.keyboard.press("Escape");
      await page.screenshot({ path: "preview-mobile.png", fullPage: true });
      await page.locator("#house-view").click();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    });

    // Check live media changes before opening a separate file-URL browser context.
    await t.test("reduced motion disables decorative snow", async () => {
      await page.bringToFront();
      if (await page.locator("#weather-toggle").getAttribute("aria-pressed") === "false") await page.locator("#weather-toggle").click();
      assert.equal(await page.locator("#weather-toggle").getAttribute("aria-pressed"), "true");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForFunction(() => document.querySelector("#weather-toggle").getAttribute("aria-pressed") === "false", null, { timeout: 5000 });
      assert.equal(await page.locator("#weather-toggle").getAttribute("aria-pressed"), "false");
      assert.equal(await page.locator("#weather").isVisible(), false);
      assert.equal(await page.locator("#weather-toggle").isDisabled(), true);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.waitForFunction(() => document.querySelector("#weather-toggle").getAttribute("aria-pressed") === "true");
      assert.equal(await page.locator("#weather").isVisible(), true);
      await page.emulateMedia({ reducedMotion: "reduce" });
    });

    await t.test("direct file opening and click-to-load music work", async () => {
      const diskPage = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
      const diskErrors = [];
      diskPage.on("pageerror", error => diskErrors.push(error.message));
      await diskPage.route("https://w.soundcloud.com/**", route => route.fulfill({ status: 200, contentType: "text/html", body: "<p>Provider test fixture</p>" }));
      try {
        await diskPage.goto(new URL("./index.html", import.meta.url).href + "#track/angel-wings", { waitUntil: "domcontentloaded" });
        assert.equal(await diskPage.locator(".track-card").count(), 14);
        assert.equal(await diskPage.locator("#weather-toggle").getAttribute("aria-pressed"), "false");
        assert.equal(await diskPage.locator("#weather").isVisible(), false);
        assert.equal(await diskPage.locator("#dossier-title").innerText(), "angel wings");
        assert.equal(await diskPage.locator("#sample-player iframe").count(), 0);
        await diskPage.locator('[data-listen="angel-wings"]').click();
        const playerUrl = new URL(await diskPage.locator("#sample-player iframe").getAttribute("src"));
        assert.equal(playerUrl.origin, "https://w.soundcloud.com");
        assert.equal(playerUrl.searchParams.get("auto_play"), "false");
        assert.equal(playerUrl.searchParams.get("url"), archive.sources.sc5.url);
        await diskPage.keyboard.press("Escape");
        await diskPage.locator("#archive-search").fill("psycho");
        assert.equal(await diskPage.locator(".track-card").count(), 1);
        assert.match(await diskPage.locator(".track-card").innerText(), /what if/);
        assert.deepEqual(diskErrors, []);
      } finally { await diskPage.close(); }
    });

    // Capture the default appearance in this isolated test browser.
    await page.evaluate(() => localStorage.clear());
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1440, height: 1024 });
    await page.goto(base, { waitUntil: "networkidle" });
    await page.screenshot({ path: "preview-desktop.png", fullPage: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: "preview-desktop-hero.png", fullPage: false });
    await page.locator('.track-card [data-open="dixon-steele"]').click();
    await page.screenshot({ path: "preview-desktop-file.png", fullPage: false });
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
