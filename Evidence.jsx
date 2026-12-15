import React from "react";
import { displayFor } from "./layout";
export function Evidence({ item, trace }) {
  const s = item.source;
  if (!item.actor)
    return (
      <button className="source" onClick={() => trace(item)}>
        ↖ Show source
      </button>
    );
  const view = displayFor(item);
  const [name, , role] = item.actor;
  const labels = {
    thread:
      "Discussion · " +
      s.by +
      (Number.isFinite(s.comments) ? " · " + s.comments + " replies" : ""),
    clip:
      "▶ " +
      (s.by || "YouTube") +
      (Number.isFinite(s.views)
        ? " · " +
          new Intl.NumberFormat("en", { notation: "compact" }).format(s.views) +
          " views"
        : ""),
    moment: "▶ " + s.time + " · Watch original",
    citation: "↗ " + new URL(s.url).hostname,
    scene: role + " · Show source",
    takeaway: "✦ Key idea · Check evidence",
  };
  return (
    <div className="evidence" data-view={view}>
      <button
        className="source"
        aria-label="↖ Show source"
        title={s.heading}
        onClick={() => trace(item)}
      >
        <strong>{name}</strong>
        <span>{labels[view]}</span>
      </button>
      {s.time && (
        <a target="_blank" rel="noopener noreferrer" href={s.url}>
          Play ↗
        </a>
      )}
    </div>
  );
}
export function Motif({ item }) {
  const m = item.motif;
  const date = (item.title + " " + item.caption).match(
    /\b(1[0-9]{3}|20[0-9]{2})\b/,
  )?.[0];
  return (
    <span className={"motif motif-" + m}>
      {m === "orbit" ? (
        <svg viewBox="0 0 180 98" aria-hidden="true">
          <g
            stroke="currentColor"
            strokeWidth="2.5"
            fill="none"
            transform="rotate(-17 90 49)"
          >
            <circle cx="90" cy="49" r="36" fill="var(--planet)" />
            <path d="M58 34q29 14 66 4M58 63q29 13 62 3M73 20l14 6 13-4" />
            <ellipse cx="90" cy="49" rx="84" ry="17" />
            <circle cx="16" cy="41" r="7" fill="currentColor" />
          </g>
        </svg>
      ) : m === "rays" ? (
        <svg viewBox="0 0 180 98" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="26" cy="49" r="17" fill="var(--planet)" />
            <path d="M49 49H91L161 14M91 49L161 85M91 49H170M152 13L161 14L157 22M155 76L161 85H152M161 43L170 49L161 55" />
            <circle cx="91" cy="49" r="6" fill="currentColor" />
          </g>
        </svg>
      ) : m === "signal" ? (
        <svg viewBox="0 0 180 98" aria-hidden="true">
          {Array.from({ length: 29 }, (_, i) => {
            const h = 8 + Math.abs(Math.sin(i * 0.58)) * 30;
            return (
              <path
                key={i}
                d={"M" + (6 * i + 4) + " " + (49 - h) + "v" + 2 * h}
                stroke="currentColor"
                strokeWidth="4"
              />
            );
          })}
        </svg>
      ) : (
        <b>
          {m === "time"
            ? item.source.time
            : m === "year"
              ? date
              : m === "idea"
                ? "✦"
                : item.title.slice(0, 32)}
        </b>
      )}
    </span>
  );
}
