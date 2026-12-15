import { createParser } from "@openuidev/lang-core";
import schema from "./schema.json" with { type: "json" };

// Only this small enum is generative. All links and metrics come from verified source records.
export const displays = [
  "scene",
  "thread",
  "clip",
  "moment",
  "citation",
  "takeaway",
];
schema.$defs.MangaPage.properties.panels.items.properties.display = {
  type: "string",
  enum: displays,
};
const parser = createParser(schema);
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const edge = (x, width) => clamp(x, 24, width - 24);
export function keyEdge(key, x, width) {
  return edge(
    { ArrowLeft: x - 32, ArrowRight: x + 32, Home: 24, End: width - 24 }[key] ??
      x,
    width,
  );
}
export function readPage(doc) {
  const selected = doc.getSelection();
  const range =
    selected?.rangeCount && !selected.isCollapsed
      ? selected.getRangeAt(0)
      : null;
  const regions = [...doc.querySelectorAll("article,main,[role=main]")].filter(
    (el) => el.checkVisibility(),
  );
  const root = range
    ? doc.body
    : regions.sort((a, b) => b.innerText.length - a.innerText.length)[0] ||
      doc.body;
  const blocks = new Map();
  const walker = doc.createTreeWalker(root, 4);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (
      !p ||
      !n.textContent.trim() ||
      p.closest(
        "nav,footer,aside,form,input,textarea,button,script,style,noscript,svg,[role=navigation],[role=dialog],[hidden],[aria-hidden=true],[contenteditable]:not([contenteditable=false]),#sensei-root,sensei-ink",
      ) ||
      !p.checkVisibility({ visibilityProperty: true, opacityProperty: true })
    )
      continue;
    if (range && !range.intersectsNode(n)) continue;
    let text = n.textContent;
    if (range?.endContainer === n) text = text.slice(0, range.endOffset);
    if (range?.startContainer === n) text = text.slice(range.startOffset);
    const block =
      p.closest(
        "h1,h2,h3,h4,h5,h6,p,li,blockquote,div,section,figcaption,pre,td,dd",
      ) || p;
    blocks.set(block, (blocks.get(block) || "") + text + " ");
  }
  let heading = "",
    left = 24000;
  const passages = [];
  for (const [el, raw] of blocks) {
    const text = raw.replace(/\s+/g, " ").trim();
    if (!range && /^H\d$/.test(el.tagName)) {
      heading = text;
      continue;
    }
    if (!range && text.length < 18) continue;
    for (
      let start = 0;
      start < text.length && left > 0 && passages.length < 100;
    ) {
      let end = Math.min(start + 900, start + left, text.length);
      if (end < text.length && text.lastIndexOf(" ", end) > start + 450)
        end = text.lastIndexOf(" ", end);
      const part = text.slice(start, end).trim();
      if (part)
        passages.push({
          id: "p" + (passages.length + 1),
          text: part,
          el,
          heading,
        });
      left -= end - start;
      start = end;
    }
  }
  return {
    title: range ? "Selected passage" : doc.title,
    passages,
    selection: !!range,
  };
}

// Render text and known source references only. Never execute model actions or load remote art.
export function panels(program, passages) {
  const lang = program
    .split(/\x60{3}openui-lang/)
    .at(-1)
    .split(/\x60{3}/)[0];
  const root = parser.parse(lang).root;
  const byId = new Map(passages.map((p) => [p.id, p]));
  const result = [];
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (node.typeName === "MangaPage" && Array.isArray(node.props?.panels)) {
      for (const item of node.props.panels) {
        const source = byId.get(item?.source);
        if (!source || typeof item.caption !== "string" || !item.caption.trim())
          continue;
        const str = (v) => (typeof v === "string" ? v.slice(0, 900) : "");
        result.push({
          source,
          ...(displays.includes(item.display) ? { display: item.display } : {}),
          title: str(item.title) || source.heading,
          caption: str(item.caption),
          bubble: str(item.bubble),
          extra: str(item.example) || str(item.simple),
        });
      }
    }
    if (Array.isArray(node.props?.children)) node.props.children.forEach(visit);
  }
  visit(root);
  return result;
}

export function localPanels(passages) {
  const items = passages.map((p) => {
    const sentences = [
      ...new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(
        p.text,
      ),
    ].map((s) => s.segment.trim());
    const title = p.heading || p.text.split(/\s+/).slice(0, 5).join(" ");
    const quote = sentences.length > 1 && sentences[0].length < 110;
    return {
      source: p.id,
      title: title.slice(0, 85),
      bubble: quote ? sentences.shift() : "",
      caption: sentences.join(" "),
    };
  });
  return panels("root = MangaPage(" + JSON.stringify(items) + ", 2)", passages);
}
export function payload(page, mode) {
  return {
    mode,
    page: {
      title: page.title.slice(0, 200),
      passages: page.passages.map(({ id, text }) => ({ id, text })),
    },
  };
}
