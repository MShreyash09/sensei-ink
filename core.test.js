import test from "node:test";
import assert from "node:assert/strict";
import { edge, keyEdge, panels, localPanels, payload } from "./core.js";

const items = [
  {
    id: "p1",
    text: "A lens bends light. Ships can see the beam.",
    heading: "Optics",
    el: {},
  },
  { id: "p2", text: 'A sailor says "hello".', heading: "Life aboard" },
];
test("divider remains reachable on both edges", () => {
  for (const w of [320, 768, 1440]) {
    assert.equal(edge(-40, w), 24);
    assert.equal(edge(w + 500, w), w - 24);
    assert.equal(edge(90, w), 90);
  }
});
test("keyboard moves and folds the line", () => {
  for (const [key, x] of Object.entries({
    Home: 24,
    End: 976,
    ArrowLeft: 468,
    ArrowRight: 532,
    Escape: 500,
  }))
    assert.equal(keyEdge(key, 500, 1000), x);
});
test("local OpenUI chapter preserves source order, speech and quotes", () => {
  const rows = localPanels(items);
  assert.deepEqual(
    rows.map((r) => r.source),
    items,
  );
  assert.equal(rows[0].bubble, "A lens bends light.");
  assert.equal(rows[0].caption, "Ships can see the beam.");
  assert.equal(rows[1].caption, items[1].text);
});
test("OpenUI resolves referenced panels, ignoring unknown source IDs and executable links", () => {
  const rows = panels(
    'root = Col([m])\nm = MangaPage([a,b])\na = {source:"p2", title:"Ship",caption:"Boat", href:"https://example.com"}\nb = {source:"p44",title:"Fake",caption:"No"}',
    items,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].source, items[1]);
  assert.equal(rows[0].href, undefined);
});
test("empty and incomplete input cannot create phantom panels", () => {
  assert.deepEqual(localPanels([]), []);
  assert.deepEqual(panels("root = MangaPage([", items), []);
});
test("only title and selected text references enter the AI payload", () => {
  const data = payload(
    { title: "Article", url: "private", passages: items },
    "journal",
  );
  assert.deepEqual(data, {
    mode: "journal",
    page: {
      title: "Article",
      passages: items.map(({ id, text }) => ({ id, text })),
    },
  });
});
import { paginate, spreadAt } from "./pages.js";
test("chapter pagination preserves every passage in reading order", () => {
  for (let n = 1; n <= 100; n++) {
    const data = Array.from({ length: n }, (_, i) => i);
    const pages = paginate(data);
    assert.deepEqual(
      pages.flat().map((r) => r.item),
      data,
    );
    assert.ok(pages.every((p) => p.length <= 6 && (n < 8 || p.length >= 4)));
  }
});
test("spreads align on page pairs and clamp the last leaf", () => {
  assert.deepEqual(spreadAt(1, 3, 950), { start: 0, size: 2, end: 2 });
  assert.deepEqual(spreadAt(2, 3, 950), { start: 2, size: 2, end: 3 });
  assert.deepEqual(spreadAt(1, 3, 375), { start: 1, size: 1, end: 2 });
});
