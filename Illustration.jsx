import { compose } from "./layout";
import { ColorInk, palette } from "./palette";
import React, { useId, useRef, useState, useEffect } from "react";
import portraits from "./guides.webp?inline";
import { drawingRequest, parseDrawings, guideFor, roles } from "./art";
export function Guide({ item }) {
  const slot = roles.indexOf(item.guide);
  if (slot < 0) return null;
  return (
    <span
      className="specialist"
      role="img"
      aria-label={item.guide + " guide"}
      style={{
        backgroundImage: "url(" + portraits + ")",
        backgroundPosition:
          (slot % 3) * 50 + "% " + Math.floor(slot / 3) * 50 + "%",
      }}
    />
  );
}
export function Figure({ item, mode }) {
  const { image } = item;
  const [active, setActive] = useState(null);
  return (
    <span className="plate" data-kind={image.kind}>
      <Illustration image={image} mode={mode} active={active} />
      {image.labels.length > 0 && (
        <span className="legend">
          {image.labels.map(([, , name], i) => (
            <span
              key={i}
              onPointerEnter={() => setActive(i)}
              onPointerLeave={() => setActive(null)}
            >
              <b>{i + 1}</b> {name}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
export function Illustration({ image, mode, active }) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const manga = mode === "manga";
  const colors = palette(mode, React.useContext(ColorInk), id);
  return (
    <svg
      className="inkArt"
      viewBox="0 0 320 240"
      role="img"
      aria-label={image.alt}
    >
      <defs>
        <pattern
          id={"dots" + id}
          width="5"
          height="5"
          patternUnits="userSpaceOnUse"
        >
          <rect width="5" height="5" fill="white" />
          <circle cx="2" cy="2" r="1.3" fill="#15151a" />
        </pattern>
      </defs>
      <g strokeLinejoin="round" strokeLinecap="round">
        {image.paths.map(([d, f, s, w], i) => (
          <path
            key={i}
            d={d}
            fill={colors[f] || "none"}
            fillOpacity={manga ? 1 : 0.85}
            stroke={colors[s] || "none"}
            strokeWidth={w}
          />
        ))}
      </g>
      {image.labels.map(([x, y, name], i) => (
        <g key={i} transform={"translate(" + x + " " + y + ")"}>
          <title>{name}</title>
          <circle
            r={active === i ? 15 : 12}
            stroke="white"
            strokeWidth="2"
            fill={active === i ? "#da4428" : manga ? "#19181c" : "#8b3c24"}
          />
          <text
            fill="white"
            textAnchor="middle"
            y="5.5"
            fontFamily="Arial"
            fontSize="16"
            fontWeight="bold"
          >
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function useDrawings(items, mode, title) {
  const [images, setImages] = useState(new Map());
  const [status, setStatus] = useState("");
  const [issue, setIssue] = useState("");
  const current = useRef();
  const key = (item) =>
    JSON.stringify([mode, item.source.id, item.caption, item.bubble]);
  function stop() {
    current.current?.disconnect();
    current.current = null;
  }
  useEffect(() => () => stop(), [mode, items]);
  function cancelArt() {
    stop();
    setStatus("");
    setIssue("");
  }
  function draw() {
    cancelArt();
    const pending = items.filter((item) => !images.has(key(item)));
    if (!pending.length) return;
    const p = chrome.runtime.connect({ name: "ink-art" });
    current.current = p;
    let batch = [];
    const fail = (msg) => {
      if (p === current.current) {
        cancelArt();
        setIssue(msg);
      }
    };
    function send() {
      if (!pending.length) {
        cancelArt();
        return;
      }
      setStatus(
        "Drawing " +
          (items.length - pending.length + 1) +
          " of " +
          items.length,
      );
      batch = pending.splice(0, 3);
      p.postMessage(drawingRequest(mode, title, batch));
    }
    p.onDisconnect.addListener(() =>
      fail("Illustration service disconnected."),
    );
    p.onMessage.addListener((data) => {
      if (p !== current.current) return;
      if (data.error) return fail(data.error);
      try {
        const art = parseDrawings(JSON.stringify(data), batch.length);
        const pairs = batch.map((item, i) => [key(item), art[i]]);
        setImages((old) => new Map([...old, ...pairs]));
        send();
      } catch (e) {
        fail(e.message);
      }
    });
    send();
  }
  const illustrated = React.useMemo(
    () =>
      compose(
        items.map((item) => {
          const image = images.get(key(item));
          const guide = roles.includes(image?.guide)
            ? image.guide
            : guideFor(item.source.text) || guideFor(title);
          return { ...item, image, guide };
        }),
        mode,
      ),
    [items, mode, images, title],
  );
  return { draw, status, issue, cancelArt, illustrated };
}
