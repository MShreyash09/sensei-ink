import test from "node:test";
import assert from "node:assert/strict";
import { parseDrawings, artPrompt, drawingRequest } from "./art.js";
import { fold, commitTurn } from "./curl.js";
import { artServer } from "./art-server.mjs";

test("passage text and generated focus go to the correct edition without page DOM or URL", () => {
  const input = drawingRequest("journal", "Coast", [
    {
      source: { id: "p3", text: "Stripes", url: "http://private", el: {} },
      caption: "Red tower",
      bubble: "See?",
    },
  ]);
  assert.deepEqual(input, {
    mode: "journal",
    title: "Coast",
    scenes: [{ passage: "Stripes", focus: "See? Red tower" }],
  });
  assert.match(artPrompt("journal"), /Watercolor/);
  assert.match(artPrompt("manga"), /halftone/);
});
test("model paths are bounded numeric geometry, never raw SVG", () => {
  const paths = [
    ["M0 0 L20 30", 1, 0, 3],
    ["M1 1 H40", -1, 0, 2],
  ];
  const json = JSON.stringify({
    art: [
      {
        alt: "coast",
        paths: [
          ...paths,
          ["<image href='x'/>", 1, 0, 2],
          ["M1 1", 1, -1, Infinity],
          ["M1 1", "url(x)", 0, 1],
        ],
      },
    ],
  });
  assert.deepEqual(parseDrawings(json, 1)[0].paths, paths);
  assert.throws(() => parseDrawings(json, 2));
  assert.throws(() => parseDrawings('{"art":[{"paths":[]}]}', 1));
  assert.throws(() => parseDrawings('{"art":', 1));
});
test("dragged corner follows pointer and the fold preserves sheet distances in both directions", () => {
  for (const dir of [-1, 1])
    for (const p of [0.1, 0.4, 0.8, 1]) {
      const w = 500,
        h = 720;
      const {
        matrix: [a, b, c, d, e, f],
        x,
        y,
        d: cut,
      } = fold(w, h, dir, p, 50);
      const bx = dir === 1 ? 0 : w;
      const orig = w - bx;
      const dist = orig * x + h * y - cut;
      const near = (m, n) => assert.ok(Math.abs(m - n) < 0.00001);
      near(a * bx + c * h + e, orig - 2 * x * dist);
      near(b * bx + d * h + f, h - 2 * y * dist);
      near(a * d - b * c, 1);
      near(a * a + b * b, 1);
      near(a * bx + c * h + e, orig - dir * 2 * w * p);
      if (p === 1) {
        near(a, 1);
        near(d, 1);
        near(f, 0);
        near(e, -dir * w);
      }
    }
});
test("short pulls settle back, clicks and flicks advance, cancelled drags never advance", () => {
  assert.equal(commitTurn(10, 3, 0.2, false), false);
  assert.equal(commitTurn(0, 0, 0, false), true);
  assert.equal(commitTurn(21, 3, 0.9, false), true);
  assert.equal(commitTurn(80, 2, 0.1, false), true);
  assert.equal(commitTurn(90, 4, 1, true), false);
  assert.equal(commitTurn(-50, 5, 0.2, false), false);
});
test("local service rejects page origins and oversized batches before model use", async (t) => {
  let calls = 0;
  const server = artServer(async () => {
    calls++;
    return [];
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const send = (origin, n) =>
    fetch("http://127.0.0.1:" + server.address().port + "/illustrate", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "manga",
        title: "sea",
        scenes: Array(n).fill({ passage: "text", focus: "light" }),
      }),
    });
  const allowed = "chrome-extension://" + "a".repeat(32);
  assert.equal((await send("https://example.com", 1)).status, 403);
  assert.equal((await send(allowed, 4)).status, 400);
  assert.equal(calls, 0);
  assert.equal((await send(allowed, 1)).status, 200);
  assert.equal(calls, 1);
});
import { guideFor } from "./art.js";
test("local guides reflect article topics without forcing an unrelated specialist", () => {
  assert.equal(guideFor("ships sail toward the lighthouse"), "captain");
  assert.equal(guideFor("An algorithm in Python"), "programmer");
  assert.equal(guideFor("an ancient empire"), "historian");
  assert.equal(guideFor("a quiet afternoon"), undefined);
});
test("diagram markers are validated, spaced and safe to parse twice", () => {
  const image = {
    kind: "diagram",
    guide: "captain",
    paths: [
      ["M0 0 H20", 1, 0, 2],
      ["M1 1 V30", -1, 0, 1],
    ],
    labels: [
      [0, 0, "Star"],
      [1, 2, "Overlap"],
      [321, 0, "Outside"],
      [280, 180, "Light"],
      [23, 85, {}],
    ],
  };
  const parse = (i) => parseDrawings(JSON.stringify({ art: [i] }), 1)[0];
  const clean = parse(image);
  assert.deepEqual(clean.labels, [
    [14, 14, "Star"],
    [280, 180, "Light"],
  ]);
  assert.deepEqual(parse(clean), clean);
  assert.deepEqual(parse({ ...image, kind: "character" }).labels, []);
  assert.equal(parse({ ...image, guide: "untrusted" }).guide, "general");
});

test("color changes manga pigments only and restores the original screentone", async () => {
  const {palette} = await import("./palette.js");
  const bw = palette("manga", false, "panel");
  const color = palette("manga", true, "panel");
  assert.equal(bw[2], "url(#dotspanel)");
  assert.equal(color.length, bw.length);
  assert.equal(color[5], "#4093ed");
  assert.deepEqual(palette("journal", true), palette("journal", false));
  assert.deepEqual(palette("manga", false, "panel"), bw);
});
