import { videoId } from "./desk";
import { Explore } from "./Explore";
import { ColorInk } from "./palette";
import { Figure, Guide, useDrawings } from "./Illustration";
import React, {
  useEffect,
  useLayoutEffect,
  useState,
  useRef,
  useMemo,
} from "react";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";
import { Buddy } from "./buddy";
import { DEFAULT_LOOKS } from "./avatar";
import {
  edge,
  keyEdge,
  clamp,
  localPanels,
  panels,
  payload,
  readPage,
} from "./core";
import { Book } from "./Book";
import base from "./style.css?inline";
import bookStyles from "./book.css?inline";
const css = base + bookStyles;

function shadow(host) {
  const root = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = css;
  root.append(style);
  return root;
}
function Character({ variant, mood, size = 54 }) {
  return (
    <Buddy
      variant={variant}
      look={DEFAULT_LOOKS[variant]}
      mood={mood}
      talk={false}
      size={size}
    />
  );
}

function Print({ item, index, mode, trace }) {
  const [back, setBack] = useState(false);
  const journal = mode === "journal";
  const number = String(index + 1).padStart(2, "0");
  return (
    <section
      className={
        "print " + mode + (React.useContext(ColorInk) ? " colored" : "")
      }
      data-source={item.source.id}
    >
      <button
        className="face"
        aria-expanded={back}
        onClick={() => setBack(!back)}
      >
        <span className="serial">
          {journal ? "FIELD NOTE" : "FRAME"}　{number}
          <span>{back ? "↶ Front" : journal ? "Flip ↗" : "Detail ＋"}</span>
        </span>
        {back ? (
          <span className="detail">
            <strong>{item.extra ? "Example" : "In the article"}</strong>
            {item.extra || item.source.text}
          </span>
        ) : (
          <>
            {item.image ? (
              <>
                <Figure mode={mode} item={item} />
                <span className="narrator">
                  <Guide item={item} />
                  {item.title}
                </span>
              </>
            ) : (
              <span className={"art art" + (index % 3)}>
                {item.guide ? (
                  <Guide item={item} />
                ) : journal ? (
                  <svg
                    viewBox="0 0 360 126"
                    preserveAspectRatio="xMidYMid slice"
                    aria-hidden="true"
                  >
                    <circle
                      cx={index % 2 ? 78 : 268}
                      cy="48"
                      r="31"
                      fill="#fdf2c9"
                    />
                    <path
                      fill="#776f64"
                      d="M0 93L93 22L155 84L217 49L360 110V130H0Z"
                    />
                    <path
                      fill="#fff3d4"
                      d="M61 46L93 22L124 53L91 41L86 48L78 40Z"
                    />
                    <path
                      fill="#344f4a"
                      d="M0 70Q90 115 184 94T360 62V132H0Z"
                    />
                    <path
                      fill="#d9d4ab"
                      d="M164 97Q302 99 177 109T310 128H155Q68 119 169 107T164 97"
                    />
                  </svg>
                ) : (
                  <span className="rays" />
                )}
                {!item.guide && (
                  <span className="portrait">
                    <Character
                      size={68}
                      variant={
                        journal
                          ? "creative"
                          : index % 2
                            ? "professional"
                            : "anime"
                      }
                      mood="idle"
                    />
                  </span>
                )}
                <span className="bubble">{item.title}</span>
              </span>
            )}
            {item.bubble && <strong>{item.bubble}</strong>}
            <span className="caption">{item.caption}</span>
          </>
        )}
      </button>
      <button className="source" onClick={() => trace(item)}>
        ↖ Show source
      </button>
    </section>
  );
}

// Use a separate shadow host beside each source so the site's markup and handlers remain intact.
function Inline({ items, mode, trace, point, selection }) {
  const [mounts, setMounts] = useState(new Map());
  useLayoutEffect(() => {
    const map = new Map();
    for (const {
      source: { el },
    } of items) {
      if (!el.isConnected || map.has(el)) continue;
      const host = document.createElement("sensei-ink-note");
      host.style.cssText =
        "all:initial;display:block;margin:14px auto;max-width:720px";
      const root = shadow(host);
      if (el.matches("td,li,dd,body,main,article,section,div")) el.append(host);
      else el.after(host);
      map.set(el, root);
    }
    setMounts(map);
    return () => map.forEach((root) => root.host.remove());
  }, [items]);
  useLayoutEffect(() => {
    // Never suppress links, media, partial selections or nested controls on a live page.
    const changed = [];
    if (!selection)
      for (const el of mounts.keys()) {
        if (
          el === point?.el ||
          el.hidden ||
          !el.matches("p,blockquote,figcaption") ||
          el.querySelector("a,img,video,iframe,input,button,[tabindex],p")
        )
          continue;
        const text = items
          .filter((item) => item.source.el === el)
          .map((item) => item.source.text)
          .join(" ");
        if (text.replace(/\s/g, "") !== el.textContent.replace(/\s/g, ""))
          continue;
        el.hidden = true;
        changed.push(el);
      }
    return () => changed.forEach((el) => el.removeAttribute("hidden"));
  }, [mounts, items, point, selection]);
  return items.map((item, index) => {
    const target = mounts.get(item.source.el);
    return (
      target &&
      createPortal(
        <Print {...{ item, index, mode, trace }} />,
        target,
        String(index),
      )
    );
  });
}

function Ink({ page, close, host }) {
  const [full, setFull] = useState(false);
  const [fallback, setFallback] = useState(false);
  function leave() {
    setFull(false);
    setFallback(false);
    if (document.fullscreenElement === host)
      document.exitFullscreen().catch(() => {});
  }
  async function fullscreen() {
    if (full) {
      leave();
      return;
    }
    setMenu(false);
    setFull(true);
    try {
      await host.requestFullscreen({ navigationUI: "hide" });
    } catch {
      setFallback(true);
    }
  }
  useEffect(() => {
    const sync = () => {
      setFull(document.fullscreenElement === host);
      setFallback(false);
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [host]);
  const [color, setColor] = useState(false);
  const [mode, setMode] = useState("manga");
  const [width, setWidth] = useState(innerWidth);
  const [fraction, setFraction] = useState(innerWidth < 700 ? 0 : 0.46);
  const [inline, setInline] = useState(false);
  const [menu, setMenu] = useState(false);
  const [drag, setDrag] = useState(false);
  const [point, setPoint] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ai, setAI] = useState(null);
  const [step, setStep] = useState(0);
  const port = useRef(null),
    timer = useRef(),
    flash = useRef();
  const [chapters, add] = useState([null]),
    [index, select] = useState(0),
    [dialog, show] = useState(page.video ? true : null);
  const current = chapters[index];
  function choose(i) {
    select(i);
    show(null);
    setMenu(false);
    host.shadowRoot.querySelector(".sheet")?.scrollTo(0, 0);
  }
  const local = useMemo(() => localPanels(page.passages), [page]);
  const {
    draw,
    status,
    issue,
    cancelArt,
    illustrated: items,
  } = useDrawings(
    current?.items || ai || local,
    mode,
    current?.question || page.title,
  );
  const x = edge(fraction * width, width);
  const savedFraction = useRef(null);
  const peek = !full && !inline && width - x < 215;
  const variant = mode === "journal" ? "creative" : "anime";
  const quiet = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior = quiet ? "instant" : "smooth";
  function cancel() {
    const old = port.current;
    port.current = null;
    old?.disconnect();
  }
  useEffect(() => {
    const resize = () => setWidth(innerWidth);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  useEffect(() => {
    function esc(e) {
      if (e.key === "Escape") {
        if (full) leave();
        else close();
      }
    }

    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("keydown", esc);
    };
  }, [full]);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      flash.current?.cancel();
      cancel();
    },
    [],
  );
  function reset() {
    cancelArt();
    cancel();
    setAI(null);
    setBusy(false);
    setError("");
    setStep(0);
  }
  function generate() {
    restore();
    reset();
    setMenu(false);
    setInline(false);
    setBusy(true);
    const p = chrome.runtime.connect({ name: "ink-page" });
    port.current = p;
    let text = "";
    function finish(message) {
      if (port.current !== p) return;
      cancel();
      setBusy(false);
      if (message) {
        setAI(null);
        setError(message);
      }
    }
    p.onDisconnect.addListener(() =>
      finish("Connection interrupted. Local edition restored."),
    );
    p.onMessage.addListener((m) => {
      if (port.current !== p) return;
      if (m.error) return finish(m.error);
      if (m.chunk) text += m.chunk;
      if (m.done || m.chunk?.includes("}")) {
        try {
          const cards = panels(text, page.passages);
          if (cards.length) setAI(cards);
          if (m.done)
            finish(
              cards.length
                ? ""
                : "No source-linked panels returned. Local edition restored.",
            );
        } catch {
          if (m.done) finish("Incomplete response. Local edition restored.");
        }
      }
    });
    p.postMessage(payload(page, mode));
  }
  const [marker, setMarker] = useState(null);
  useLayoutEffect(() => {
    if (!point) {
      setMarker(null);
      return;
    }
    const el = point.el;
    el.scrollIntoView({ behavior, block: "center" });
    function pin() {
      const b = el.getBoundingClientRect();
      setMarker({
        left: clamp(b.left - 60, 5, innerWidth - 70),
        top: clamp(b.top - 86, 4, innerHeight - 108),
      });
    }
    pin();
    window.addEventListener("scroll", pin, true);
    return () => window.removeEventListener("scroll", pin, true);
  }, [point, behavior]);
  function trace(item) {
    if (item.source.url) {
      setMenu(false);
      return show(item.source);
    }
    const el = item.source.el;
    if (!el.isConnected) {
      setError("This article changed. Reopen Ink to refresh it.");
      return;
    }
    setMenu(false);
    if (!inline) {
      if (full) leave();
      if (!peek) savedFraction.current = fraction;
      setFraction(1);
    }
    flash.current?.cancel();
    flash.current = el.animate(
      [
        { backgroundColor: "#ffde64", outline: "3px solid #ed4b30" },
        { backgroundColor: "#ffedab", outline: "2px solid #ed4b30" },
        { backgroundColor: "transparent", outline: "2px solid transparent" },
      ],
      { duration: 3300 },
    );
    setPoint({ ...item.source });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPoint(null), 3400);
  }
  function next() {
    if (!items.length) return;
    const i = step % items.length;
    setStep(i + 1);
    trace(items[i]);
  }
  function restore() {
    flash.current?.cancel();
    clearTimeout(timer.current);
    if (peek) setFraction(savedFraction.current ?? (width < 700 ? 0 : 0.46));
    savedFraction.current = null;
    setPoint(null);
    setMenu(false);
  }
  const controls = (
    <>
      {["manga", "journal"].map((m) => (
        <button
          key={m}
          aria-pressed={mode === m}
          onClick={() => {
            if (mode !== m) {
              reset();
              setMode(m);
            }
            restore();
          }}
        >
          {m === "manga" ? "Manga" : "Journal"}
        </button>
      ))}
      {mode === "manga" && (
        <button
          className="color-toggle"
          aria-label="Color manga"
          aria-pressed={color}
          title={color ? "Switch to black and white" : "Switch to color"}
          onClick={() => setColor((value) => !value)}
        >
          {color ? "Color" : "B&W"}
        </button>
      )}
      {!inline && (
        <button disabled={busy || !!status} onClick={() => show(true)}>
          ∞ Explore
        </button>
      )}
      {!inline && (
        <button
          className="expand"
          aria-label={full ? "Exit fullscreen" : "Fullscreen"}
          onClick={fullscreen}
        >
          {full
            ? fallback
              ? "Exit focus"
              : "Exit fullscreen"
            : "⛶ Fullscreen"}
        </button>
      )}
      {!full && (
        <button
          disabled={busy}
          onClick={() => {
            select(0);
            setInline(!inline);
            restore();
          }}
        >
          {inline ? "Split view" : "In place"}
        </button>
      )}
      <button aria-label="Close Ink" onClick={close}>
        ×
      </button>
    </>
  );
  if (!local.length && !current && !page.video)
    return (
      <aside className="empty">
        Select some article text and reopen Sensei Ink.
        <button onClick={close}>Close</button>
      </aside>
    );
  return (
    <>
      {inline ? (
        <>
          <ColorInk.Provider value={mode === "manga" && color}>
            <Inline
              {...{ items, mode, trace, point }}
              selection={page.selection}
            />
          </ColorInk.Provider>
          <nav className="floating">{controls}</nav>
        </>
      ) : (
        <>
          <main
            className={"sheet " + mode + (full ? " immersive" : "")}
            style={{
              left: full ? 0 : x,
              visibility: peek && !drag ? "hidden" : "visible",
            }}
            inert={peek}
          >
            <nav>
              <b>
                Sensei <i>Ink</i>
              </b>
              {controls}
            </nav>
            {dialog && (
              <Explore
                video={!index ? page.video : null}
                title={page.title}
                chapters={chapters}
                index={index}
                choose={choose}
                append={(c) => {
                  add([...chapters, c]);
                  choose(chapters.length);
                }}
                source={dialog === true ? null : dialog}
                close={() => show(null)}
              />
            )}
            {chapters.length > 1 && (
              <div className="chapterbar">
                <button disabled={!index} onClick={() => choose(index - 1)}>
                  ←
                </button>
                <span>
                  {index + 1} / {chapters.length}　
                  {current?.question || "Original article"}
                </span>
                <button
                  onClick={() =>
                    index + 1 < chapters.length ? choose(index + 1) : show(true)
                  }
                >
                  {index + 1 < chapters.length ? "→" : "+ Next"}
                </button>
              </div>
            )}
            <header>
              <small>
                {current
                  ? "MONID × OPENUI"
                  : busy
                    ? "INKING…"
                    : ai
                      ? "AI EDITION"
                      : items.some((i) => i.image)
                        ? "AI ART"
                        : "LOCAL EDITION"}
                　/　
                {items.length} {mode === "journal" ? "NOTES" : "FRAMES"}
              </small>
              <h1>{current?.question || page.title || "Untitled"}</h1>
              <div className="tools">
                <button onClick={() => setFraction(x === 24 ? 0.46 : 0)}>
                  {x === 24 ? "Compare" : "Open book"}
                </button>
                <button onClick={() => setMenu(!menu)}>
                  ✦ {busy ? "Writing…" : "Ink guide"}
                </button>
                {!busy &&
                  (status ? (
                    <button onClick={cancelArt}>{status} ×</button>
                  ) : (
                    <button
                      disabled={items.every((i) => i.image)}
                      onClick={() => setMenu(true)}
                    >
                      {items.every((i) => i.image)
                        ? "Illustrated ✓"
                        : "Illustrate"}
                    </button>
                  ))}
                {current ? null : busy ? (
                  <button onClick={reset}>Cancel</button>
                ) : ai ? (
                  <button onClick={reset}>Restore local</button>
                ) : (
                  <button onClick={() => setMenu(true)}>AI rewrite ↗</button>
                )}
              </div>
            </header>
            <ColorInk.Provider value={mode === "manga" && color}>
              <Book
                continueBook={() =>
                  index + 1 < chapters.length ? choose(index + 1) : show(true)
                }
                key={mode + !!ai + index}
                {...{ items, mode, trace }}
              />
            </ColorInk.Provider>
          </main>
          <div
            hidden={full}
            className="line"
            style={{ left: x }}
            role="slider"
            tabIndex={0}
            aria-label="Ink line"
            aria-valuemin={24}
            aria-valuemax={width - 24}
            aria-valuenow={Math.round(x)}
            onKeyDown={(e) => {
              if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
                e.preventDefault();
                e.stopPropagation();
                setFraction(keyEdge(e.key, x, width) / width);
              }
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag(true);
              setPoint(null);
              setMenu(false);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                setFraction(edge(e.clientX, width) / width);
            }}
            onLostPointerCapture={() => setDrag(false)}
          >
            <span>‹ ›</span>
            {!drag && !peek && <em>Drag</em>}
          </div>
        </>
      )}
      {(error || issue) && (
        <aside role="alert" className="empty">
          {error || issue}
          <button
            onClick={() => {
              setError("");
              cancelArt();
            }}
          >
            Dismiss
          </button>
        </aside>
      )}
      {marker && point && (
        <div className="pointer" style={marker}>
          <Character size={42} variant="professional" mood="happy" />
          <b>↘</b>
        </div>
      )}
      <div
        className={"guide " + (drag ? "moving" : "")}
        style={
          drag ? { left: clamp(x - 33, 0, width - 70), right: "auto" } : {}
        }
      >
        {menu && (
          <aside>
            <strong>
              {mode === "journal" ? "Traveller" : "Sensei"} · Ink guide
            </strong>
            <p>
              {inline
                ? "Trace a card to reveal its original paragraph."
                : "Pull the ink line left to reveal more. Tap a frame to turn it over."}
            </p>
            <button onClick={next}>Trace next passage ↗</button>
            {!busy && (
              <>
                {!current && (
                  <p>
                    AI rewrite sends the title and{" "}
                    {page.selection ? "selected text" : "article text"} to
                    Sensei on localhost:3000 for model processing.
                  </p>
                )}
                {!status && !items.every((i) => i.image) && (
                  <>
                    <p>
                      Send the title and remaining passages to the local Ink
                      service and OpenUI Gateway for {mode} art. Up to{" "}
                      {Math.ceil(items.filter((i) => !i.image).length / 3)}{" "}
                      generation requests.
                    </p>
                    <button
                      onClick={() => {
                        setMenu(false);
                        draw();
                      }}
                    >
                      Send &amp; illustrate
                    </button>
                  </>
                )}
                {!current && (
                  <button onClick={generate}>Send &amp; rewrite</button>
                )}
              </>
            )}
          </aside>
        )}
        {!menu && (peek || point) && (
          <button className="return" onClick={inline ? next : restore}>
            {point ? "↖ " + point.id + " · " : ""}
            {inline ? "Next passage" : "Back to Ink"}
          </button>
        )}
        <button
          className="buddy"
          aria-label="Ink companion"
          aria-expanded={menu}
          onClick={() => (peek ? restore() : setMenu(!menu))}
        >
          <Character
            variant={variant}
            mood={busy || drag ? "thinking" : point || menu ? "happy" : "idle"}
          />
        </button>
      </div>
    </>
  );
}

const existing = document.querySelector("sensei-ink");
if (existing) existing.dispatchEvent(new Event("ink-dismiss"));
else {
  const page = readPage(document);
  const id = videoId(location.href);
  if (id) {
    page.video = "https://youtu.be/" + id;
    page.title = document.title || "YouTube";
    page.passages = [
      {
        id: "video",
        heading: page.title,
        text: "Open Explore to convert this video into a timestamped chapter.",
        el: document.body,
      },
    ];
  }
  const host = document.createElement("sensei-ink");
  host.style.cssText =
    "all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647";
  document.documentElement.append(host);
  const root = createRoot(shadow(host));
  const close = () => {
    root.unmount();
    host.remove();
  };
  host.addEventListener("ink-dismiss", close, { once: true });
  root.render(<Ink page={page} close={close} host={host} />);
}
