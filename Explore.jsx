import React, { useState, useRef, useEffect } from "react";
import { Guide } from "./Illustration";
import { roles } from "./art";
import { videoId, plan, lanes } from "./desk";
function Desk({ rows }) {
  return (
    <details className="desk" open>
      <summary>Research Desk · Monid</summary>
      {Object.entries(Object.groupBy(rows, (r) => r.lane)).map(
        ([name, events]) => {
          const last = events.at(-1);
          const found = events.find((e) => e.candidates);
          return (
            <div key={name}>
              <strong>
                {name} · {last.state}
              </strong>{" "}
              {last.ms != null && (last.ms / 1000).toFixed(1) + "s"}
              <br />
              {lanes[name]?.[3] || "OpenUI chapter"} {last.provider}{" "}
              {last.endpoint}{" "}
              {last.cost != null
                ? " · $" + last.cost
                : last.quote != null
                  ? " · quoted $" + last.quote
                  : ""}
              {found && (
                <small>
                  {found.count} matches · {found.candidates.join(", ")}
                </small>
              )}
              <small>{events.map((e) => e.state).join(" → ")}</small>
            </div>
          );
        },
      )}
    </details>
  );
}
export function Explore({
  title,
  video,
  chapters,
  index,
  choose,
  append,
  source: original,
  close,
}) {
  const [picked, pick] = useState(null);
  const source = picked || original;
  const [follow, followUp] = useState(false);
  const [q, set] = useState(video || ""),
    [error, fail] = useState(""),
    [pending, start] = useState(false);
  const [route, routeTo] = useState("auto");
  const [rows, update] = useState([]);
  const ref = useRef(null);
  useEffect(() => () => ref.current?.disconnect(), []);
  const subject = title.split(/[|?]/)[0].slice(0, 78);
  const options =
    chapters[index]?.questions ||
    (/\bsky\b|\blight\b|sunset/i.test(title)
      ? [
          "Why are sunsets blue on Mars?",
          "Why do clouds look white?",
          "How does a rainbow form?",
        ]
      : [
          "What is a surprising example related to " + subject + "?",
          "What is the latest research on " + subject + "?",
        ]);
  function run(e) {
    e.preventDefault();
    if (pending || q.trim().length < 4) return;
    update([]);
    start(true);
    fail("");
    const port = (ref.current = chrome.runtime.connect({
      name: "ink-research",
    }));
    port.onDisconnect.addListener(() => {
      if (ref.current === port) {
        start(false);
        fail("Service disconnected. Start npm run art.");
      }
    });
    port.onMessage.addListener(({ chapter, error, progress }) => {
      if (progress) return update((old) => [...old, progress]);
      ref.current = null;
      port.disconnect();
      start(false);
      if (error) return fail(error);
      append(chapter);
    });
    port.postMessage({ mode: route, question: q.trim() });
  }
  return (
    <div className="veil" onClick={close}>
      <form
        role="dialog"
        aria-label="Infinite Manga"
        className="explore"
        onClick={(e) => e.stopPropagation()}
        onSubmit={run}
      >
        <button type="button" className="dismiss" onClick={close}>
          ×
        </button>
        <small>∞ INFINITE MANGA　 /　 MONID</small>
        {source && !follow ? (
          <>
            <div className="sources">
              {chapters[index]?.references?.map((r, i) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={source.id === r.id}
                  onClick={() => pick(r)}
                >
                  {r.time || r.kind} {i + 1}
                </button>
              ))}
            </div>
            <h2>{source.heading}</h2>
            <small>
              {source.kind === "reddit"
                ? "COMMUNITY OPINION"
                : source.kind === "youtube"
                  ? "VIDEO DESCRIPTION"
                  : source.kind === "transcript"
                    ? "TIMED CAPTIONS"
                    : "SEARCH EXCERPT"}
            </small>
            <p className="excerpt">{source.text}</p>
            <a href={source.url} target="_blank" rel="noopener noreferrer">
              {source.time
                ? "Watch at " + source.time
                : "Read on " + new URL(source.url).hostname}{" "}
              ↗
            </a>
            {source.kind === "youtube" && (
              <button
                type="button"
                onClick={() => {
                  set(source.url);
                  followUp(true);
                }}
              >
                Turn video into manga
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                set(
                  (
                    "What else should I know about " +
                    source.heading +
                    "?"
                  ).slice(0, 160),
                );
                followUp(true);
              }}
            >
              Ask about this source →
            </button>
          </>
        ) : (
          <>
            <Guide item={{ guide: roles[0] }} />
            <h2>{videoId(q) ? "Video to manga" : "Where to next?"}</h2>
            {chapters.length > 1 && (
              <select
                aria-label="Chapter"
                value={index}
                onChange={(e) => choose(Number(e.target.value))}
              >
                {chapters.map((c, i) => (
                  <option key={i} value={i}>
                    {i + 1}. {c?.question || title}
                  </option>
                ))}
              </select>
            )}
            {!pending &&
              !videoId(q) &&
              options.map((v) => (
                <button
                  type="button"
                  key={v}
                  onClick={() => set(v)}
                  disabled={pending}
                >
                  {v}
                </button>
              ))}
            <input
              aria-label="Next question"
              maxLength={160}
              placeholder="Ask Sensei or paste a YouTube URL…"
              value={q}
              disabled={pending}
              onChange={(e) => set(e.target.value)}
            />
            <select
              aria-label="Research mode"
              disabled={pending || !!videoId(q)}
              value={route}
              onChange={(e) => routeTo(e.target.value)}
            >
              <option value="auto">Auto · choose by question</option>
              <option value="compare">Parallel perspectives</option>
              <option value="web">Web only</option>
            </select>
            <p>
              {videoId(q)
                ? "Send the video ID to Monid for captions"
                : "Send your question through Monid to " +
                  plan(q, route).join(" + ")}{" "}
              and results to OpenUI for a new chapter. Search quote capped at
              $0.05. Model usage may apply.
            </p>
            {rows.length > 0 ? (
              <Desk rows={rows} />
            ) : (
              chapters[index]?.desk && <Desk rows={chapters[index].desk} />
            )}{" "}
            {error && <p role="alert">{error}</p>}
            <button className="go" disabled={pending || q.trim().length < 4}>
              {pending ? "Researching with Monid…" : "Research & add chapter →"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
