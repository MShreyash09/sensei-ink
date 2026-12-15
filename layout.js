import { paginate } from "./pages.js";
export const cast = {
  web: ["Sensei", "scientist", "Research"],
  reddit: ["Kimi", "naturalist", "Community"],
  youtube: ["Sora", "engineer", "Video"],
  transcript: ["Sora", "engineer", "Transcript"],
};
export function compose(items, mode) {
  return paginate(items).flatMap((leaf, page) => {
    const used = new Set(),
      motifs = new Set();
    return leaf.map(({ item, index }) => {
      const actor = cast[item.source.kind];
      const role = actor?.[1] || item.guide;
      const guide = role && !used.has(role) ? role : null;
      if (guide) used.add(guide);
      const text = item.title + " " + item.caption;
      const choices =
        mode === "journal"
          ? [
              /sky|planet|space|star|mars/i,
              /writing|notes|language/i,
              /flower|garden/i,
              /light|coast|ocean/i,
              /place|travel|world/i,
              /study|book/i,
              /direction|navigate/i,
              /animal|nature/i,
              /flight|idea/i,
            ]
          : [
              /discover|watch/i,
              /read|learn/i,
              /observe/i,
              /research|library/i,
              /write/i,
              /design|draw/i,
              /why/i,
              /look/i,
              /sky|sun/i,
            ];
      const order =
        mode === "journal" ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [1, 3, 5, 8, 6, 4];
      const available = order.filter((n) => !used.has(n));
      const slot =
        available.find((n) => choices[n].test(text)) ??
        available[(index + page) % available.length] ??
        0;
      if (!guide && !item.image) used.add(slot);
      const motif = actor && !guide ? selectMotif(item, motifs) : null;
      if (motif) motifs.add(motif);
      return { ...item, guide, slot, actor, motif };
    });
  });
}
export function displayFor(item) {
  const { source, display } = item;
  if (source.kind === "reddit") return "thread";
  if (source.kind === "youtube") return "clip";
  if (source.kind === "transcript") return "moment";
  if (source.kind === "web")
    return ["scene", "takeaway", "citation"].includes(display)
      ? display
      : "citation";
  return "scene";
}

export function selectMotif(item, used) {
  const text = item.title + " " + item.caption;
  const options = [
    ["orbit", /space|planet|mars|orbit|moon|astronom|rover/i],
    ["rays", /scatter|sun|light|optics|color|photon/i],
    ["signal", /sound|audio|wave|frequency|music|beat/i],
    ["year", /\b(1[0-9]{3}|20[0-9]{2})\b/],
    ["time", item.source.time ? /./ : null],
    ["idea", item.display === "takeaway" ? /./ : null],
  ];
  return (
    options.find(([key, re]) => !used.has(key) && re?.test(text))?.[0] ||
    "title"
  );
}
