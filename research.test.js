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
