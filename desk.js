export const lanes = {
  web: [
    "Tavily search live web for ranked results with content and URLs",
    "tavily",
    "/search",
    "Published evidence",
  ],
  reddit: [
    "reddit search posts",
    "sft",
    "/free/reddit/search",
    "Community experiences",
  ],
  youtube: [
    "youtube search videos",
    "sft",
    "/free/youtube/search",
    "Video explainers",
  ],
  transcript: [
    "youtube transcript timestamps",
    "sft",
    "/free/youtube/transcript",
    "Timed captions",
  ],
};
export function plan(q, mode = "auto") {
  if (videoId(q)) return ["transcript"];
  if (mode === "web") return ["web"];
  if (mode === "compare") return ["web", "reddit", "youtube"];
  const routes = ["web"];
  if (
    /opinion|review|experience|compare|reddit|people|debate|versus|recommend/i.test(
      q,
    )
  )
    routes.push("reddit");
  if (/video|watch|youtube|explain|how|why|tutorial/i.test(q))
    routes.push("youtube");
  return routes;
}
export function keywords(q) {
  const words = q.match(/[\p{L}\p{N}]+/gu) || [];
  return (
    words
      .filter(
        (w) =>
          ![
            "why",
            "are",
            "how",
            "what",
            "the",
            "does",
            "do",
            "is",
            "in",
            "on",
            "a",
            "to",
            "of",
            "and",
            "people",
            "explain",
            "about",
            "for",
          ].includes(w.toLowerCase()),
      )
      .slice(0, 4)
      .join(" ") || q
  );
}
export function socialRefs(lane, output) {
  const list = lane === "reddit" ? output.posts : output.videos;
  const refs = [];
  for (const row of list || []) {
    try {
      let url = new URL(row.url);
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        !row.title
      )
        continue;
      if (
        lane === "reddit"
          ? !/^(www\.)?reddit\.com$/.test(url.hostname)
          : !["www.youtube.com", "youtube.com"].includes(url.hostname)
      )
        continue;
      refs.push({
        id: lane + refs.length,
        kind: lane,
        url: url.href,
        heading: String(row.title).slice(0, 120),
        text: [row.title, row.text].filter(Boolean).join(" — ").slice(0, 540),
        by: lane === "reddit" ? "r/" + row.subreddit : row.channel?.name,
        comments: row.comments,
        views: row.views,
        duration: row.durationSeconds,
      });
    } catch {}
  }
  return refs.slice(0, 3);
}
export async function gather(question, mode, execute, web, report) {
  const id = videoId(question);
  if (id) return stamps(await execute("transcript", { video: id }), id);
  const batches = await Promise.all(
    plan(question, mode).map(async (lane) => {
      try {
        if (lane === "web")
          return web(
            await execute(lane, {
              query: question,
              max_results: 5,
              search_depth: "basic",
            }),
          ).map((r) => ({ ...r, kind: lane }));
        const data = await execute(
          lane,
          lane === "reddit"
            ? { query: keywords(question), limit: 5, postedWithin: "all-time" }
            : { query: question, limit: 4 },
        );
        const refs = socialRefs(lane, data);
        if (!refs.length) report(lane, "No results");
        return refs;
      } catch (e) {
        report(lane, "Unavailable");
        return e;
      }
    }),
  );
  if (batches.length === 1 && batches[0] instanceof Error) throw batches[0];
  const refs = batches.filter(Array.isArray).flat();
  if (refs.length < 2)
    throw Error(
      "Not enough sources. Check the Research Desk or try a different question.",
    );
  return refs;
}

export function videoId(value) {
  try {
    const u = new URL(value);
    if (!["https:", "http:"].includes(u.protocol)) return null;
    const id =
      u.hostname === "youtu.be"
        ? u.pathname.slice(1)
        : ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(
              u.hostname,
            )
          ? u.pathname === "/watch"
            ? u.searchParams.get("v")
            : u.pathname.match(/^\/(?:shorts|embed)\/([^/]+)/)?.[1]
          : null;
    return /^[a-zA-Z0-9_-]{11}$/.test(id || "") ? id : null;
  } catch {
    return null;
  }
}
export function stamps(data, video) {
  const lines = (data.segments || [])
    .filter(
      (l) =>
        Number.isFinite(l.startMs) &&
        l.startMs >= 0 &&
        typeof l.text === "string" &&
        l.text.trim(),
    )
    .sort((a, b) => a.startMs - b.startMs);
  if (lines.length < 2 || data.videoId !== video)
    throw Error("No usable timed captions. Try another video.");
  const count = Math.min(14, lines.length);
  return Array.from({ length: count }, (_, i) => {
    const group = lines.slice(
      Math.floor((i * lines.length) / count),
      Math.floor(((i + 1) * lines.length) / count),
    );
    const seconds = Math.floor(group[0].startMs / 1000);
    const time =
      Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
    return {
      id: "t" + i,
      kind: "transcript",
      heading: "Watch at " + time,
      time,
      seconds,
      url: "https://www.youtube.com/watch?v=" + video + "&t=" + seconds + "s",
      text: group
        .map((l) => l.text)
        .join(" ")
        .slice(0, 700),
    };
  });
}
