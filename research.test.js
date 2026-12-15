import test from "node:test";
import assert from "node:assert/strict";
import { fixture, results, story } from "./research.fixture.mjs";
import { sources, chapter, researcher } from "./research.mjs";
test("discover, inspect, run, render and cache", async () => {
  const calls = [],
    ask = fixture(calls);
  const c = await ask("Mars?");
  assert.equal(c.items.length, 5);
  assert.equal(c.items[0].source.url, results[1].url);
  assert.deepEqual(c, await ask("Mars?"));
  assert.deepEqual(calls, ["discover", "inspect", "run", "completions"]);
});
test("reject duplicate and unsafe links", () =>
  assert.throws(() =>
    sources({
      results: [
        results[0],
        results[0],
        { url: "javascript:evil", content: "unsafe" },
      ],
    }),
  ));
test("no invented citations", () =>
  assert.throws(() =>
    chapter("Mars?", sources({ results }), {
      frames: story.frames.map((f) => ({ ...f, source: "missing" })),
    }),
  ));
test("block expensive tool before execution", async () => {
  const calls = [];
  await assert.rejects(fixture(calls, 0.06)("Mars?"));
  assert.deepEqual(calls, ["discover", "inspect"]);
});
test("missing credentials fail before network", async () =>
  await assert.rejects(researcher(null, {})("Mars?"), /MONID_API_KEY/));

import { safeSearch } from "./research.mjs";
test("live Monid nested body schema and tiered prices", () => {
  const rate = { type: "PER_CALL", amount: { value: 0.008, currency: "USD" } };
  const info = {
    input: { body: { properties: { query: { type: "string" } } } },
    price: { type: "TIERED", default: rate, tiers: [{ price: rate }] },
  };
  assert.equal(safeSearch(info), true);
  info.price.tiers[0].price = {
    ...rate,
    amount: { value: 0.1, currency: "USD" },
  };
  assert.equal(safeSearch(info), false);
});
test("unrecognized rates and missing schema stay blocked", () => {
  assert.equal(safeSearch({}), false);
  assert.equal(
    safeSearch({
      input: { body: { properties: { query: {} } } },
      price: { type: "TIERED" },
    }),
    false,
  );
});
import { parseStory } from "./research.mjs";
test("accept plain and fenced JSON without accepting arbitrary prose", () => {
  const json = JSON.stringify(story);
  assert.deepEqual(parseStory(json), story);
  assert.deepEqual(parseStory("```json\n" + json + "\n```"), story);
  assert.throws(() => parseStory("invalid " + json));
});

import { plan } from "./desk.js";
test("desk routes by intent and allows explicit web only", () => {
  assert.deepEqual(plan("compare opinions"), ["web", "reddit"]);
  assert.deepEqual(plan("how does light work?"), ["web", "youtube"]);
  assert.deepEqual(plan("how people react", "web"), ["web"]);
});
test("progress follows successful execution", async () => {
  const events = [];
  await fixture()("Mars?", null, (r) => events.push(r.state));
  assert.deepEqual(events, [
    "Discovering",
    "Inspecting",
    "Running",
    "Complete",
    "Writing",
  ]);
});

import { gather, keywords, socialRefs } from "./desk.js";
test("Reddit and YouTube use separate adapters and reject spoofed URLs", () => {
  assert.equal(keywords("Why are sunsets blue on Mars?"), "sunsets blue Mars");
  assert.equal(
    socialRefs("reddit", {
      posts: [{ title: "hi", url: "https://reddit.com.bad.com/" }],
    }).length,
    0,
  );
  assert.equal(
    socialRefs("youtube", {
      videos: [
        { title: "clip", url: "https://www.youtube.com/watch?v=x", views: 10 },
      ],
    })[0].views,
    10,
  );
});
test("parallel collection preserves healthy sources on a failed lane", async () => {
  const events = [];
  const refs = await gather(
    "test",
    "compare",
    async (lane) => {
      if (lane === "reddit") throw Error("offline");
      return {
        results,
        videos: [{ title: "video", url: "https://youtube.com/watch?v=x" }],
      };
    },
    sources,
    (...e) => events.push(e),
  );
  assert.equal(refs.length, 3);
  assert.equal(events[0][0], "reddit");
});

import { compose } from "./layout.js";
test("distinct researchers with a different visual per panel in both editions", () => {
  const items = ["web", "reddit", "youtube", "web", "web", "web"].map(
    (kind) => ({ source: { kind }, title: "Mars", caption: "sky" }),
  );
  for (const mode of ["journal", "manga"]) {
    const cards = compose(items, mode);
    assert.deepEqual(
      cards.slice(0, 3).map((c) => c.actor[0]),
      ["Sensei", "Kimi", "Sora"],
    );
    assert.equal(new Set(cards.map((c) => c.guide || c.slot)).size, 6);
  }
});
test("missing social perspective gets a source card without an invented quote", () => {
  const c = chapter(
    "Mars?",
    [
      ...sources({ results }),
      { kind: "reddit", id: "reddit0", heading: "Mars discussion" },
    ],
    story,
  );
  assert.equal(c.items.at(-1).caption, "Mars discussion");
});

import { videoId, stamps } from "./desk.js";
test("YouTube routing strips trackers and excludes lookalike domains", () => {
  assert.equal(videoId("https://youtu.be/I78GvmIQpF0?si=abc"), "I78GvmIQpF0");
  assert.equal(videoId("https://youtube.com.fake/watch?v=I78GvmIQpF0"), null);
  assert.deepEqual(plan("https://www.youtube.com/shorts/I78GvmIQpF0"), [
    "transcript",
  ]);
});
test("timed captions map to chronological source links and fail closed", () => {
  const videoId = "I78GvmIQpF0";
  const refs = stamps(
    {
      videoId,
      segments: [
        { startMs: 61000, text: "end" },
        { startMs: 0, text: "start" },
      ],
    },
    videoId,
  );
  assert.equal(refs[1].time, "1:01");
  assert.match(refs[1].url, /t=61s$/);
  assert.throws(() => stamps({ videoId }, videoId));
});

import { displayFor } from "./layout.js";
test("OpenUI displays survive parsing but source kind governs trusted controls", () => {
  const refs = sources({ results }).map((s) => ({ ...s, kind: "web" }));
  const c = chapter("Mars?", refs, {
    frames: story.frames.map((f) => ({ ...f, display: "takeaway" })),
  });
  assert.equal(displayFor(c.items[0]), "takeaway");
  assert.equal(
    displayFor({ source: { kind: "web" }, display: "clip" }),
    "citation",
  );
  assert.equal(
    displayFor({ source: { kind: "reddit" }, display: "scene" }),
    "thread",
  );
  assert.equal(displayFor({ source: { kind: "transcript" } }), "moment");
});

test("research panels never fall back to unrelated scenic art", () => {
  for (const mode of ["manga", "journal"]) {
    const page = compose(
      ["Mars", "Planet orbit", "Scattered light", "2015 rover", "Dust"].map(
        (title) => ({ title, caption: title, source: { kind: "web" } }),
      ),
      mode,
    );
    assert.deepEqual(
      page.map((p) => p.motif),
      [null, "orbit", "rays", "year", "title"],
    );
  }
});

test("mixed chapter includes both social cards even when model only cites web", async () => {
  const c = await fixture()(
    "Compare Mars sunsets",
    undefined,
    () => {},
    "compare",
  );
  assert.deepEqual(
    new Set(c.items.map((x) => x.source.kind)),
    new Set(["web", "youtube", "reddit"]),
  );
});
test("transcript only mode keeps its search budget separate from web", async () => {
  const calls = [];
  const c = await fixture(calls)("https://youtu.be/I78GvmIQpF0");
  assert.equal(c.items[2].source.time, "0:20");
  assert.equal(calls.filter((x) => x === "run").length, 1);
});
