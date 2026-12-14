import React, { useState, useRef, useEffect } from "react";
import { Guide } from "./Illustration";
import { roles } from "./art";
export function Explore({
  title,
  chapters,
  index,
  choose,
  append,
  source,
  close,
}) {
  const [follow, followUp] = useState(false);
  const [q, set] = useState(""),
    [error, fail] = useState(""),
    [pending, start] = useState(false);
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
    port.onMessage.addListener(({ chapter, error }) => {
      ref.current = null;
      port.disconnect();
      start(false);
      if (error) return fail(error);
      append(chapter);
    });
    port.postMessage({ question: q.trim() });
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
            <h2>{source.heading}</h2>
            <p>{source.text}</p>
            <a href={source.url} target="_blank" rel="noopener noreferrer">
              Read on {new URL(source.url).hostname} ↗
            </a>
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
            <h2>Where to next?</h2>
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
            {options.map((v) => (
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
              placeholder="Ask Sensei your own question…"
              value={q}
              disabled={pending}
              onChange={(e) => set(e.target.value)}
            />
            <p>
              Send this question to Monid for web search and the results to
              OpenUI for a new chapter. Search quote capped at $0.05. Model
              usage may apply.
            </p>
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
