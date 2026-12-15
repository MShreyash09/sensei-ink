import { Evidence, Motif } from "./Evidence";
import { ColorInk } from "./palette";
import { useTurn } from "./useTurn";
import { Figure, Guide } from "./Illustration";
import { Note, usePaperFonts } from "./Journal";
import React, { useState, useLayoutEffect, useRef } from "react";
import { paginate, spreadAt } from "./pages";
import art from "./manga.webp?inline";

function Frame({ item, index, trace }) {
  const [back, turn] = useState(false);
  const slot = item.slot ?? index % 9;
  const words =
    item.bubble ||
    (item.caption.length < 95 && item.caption.length > 16
      ? item.caption
      : item.title);
  return (
    <section
      className={
        React.useContext(ColorInk) ? "print manga colored" : "print manga"
      }
      data-source={item.source.id}
    >
      <button className="face" aria-expanded={back} onClick={() => turn(!back)}>
        {back ? (
          <span className="detail">
            <strong>{item.extra ? "Example" : "In the article"}</strong>
            {item.extra || item.source.text}
          </span>
        ) : (
          <>
            {item.image ? (
              <>
                <Figure mode="manga" item={item} />
                <span className="narrator">
                  <Guide item={item} />
                  <span>{words}</span>
                </span>
              </>
            ) : (
              <span className="scene">
                {item.guide ? (
                  <Guide item={item} />
                ) : item.motif ? (
                  <Motif item={item} />
                ) : (
                  <span
                    className="drawing"
                    style={{
                      backgroundImage: "url(" + art + ")",
                      backgroundPosition:
                        (slot % 3) * 50 +
                        "% " +
                        Math.floor(slot / 3) * 50 +
                        "%",
                    }}
                  />
                )}
                <span className="speech">{words}</span>
              </span>
            )}
            {words !== item.caption ? (
              <span className="caption">{item.caption}</span>
            ) : null}
          </>
        )}
      </button>
      <Evidence item={item} trace={trace} />
    </section>
  );
}

export function Book({ items, mode, trace, continueBook }) {
  const pages = paginate(items);
  usePaperFonts(mode === "journal");
  const Entry = mode === "journal" ? Note : Frame;
  const book = useRef(null);
  const [width, resize] = useState(0),
    [index, go] = useState(0);
  const { start, size, end } = spreadAt(index, pages.length, width);
  const prev = start > 0,
    next = end < pages.length;
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize(entry.contentRect.width),
    );
    observer.observe(book.current);
    return () => observer.disconnect();
  }, []);
  const { handlers, flip, folding } = useTurn(
    book,
    start,
    size,
    pages.length,
    go,
    width,
  );
  function content(n) {
    const leaf = pages[n];
    if (!leaf) return <div className="endpaper">End of chapter</div>;
    return (
      <>
        {mode === "journal" && (
          <div className="entryTitle">{leaf[0].item.title}</div>
        )}
        <div className="panels">
          {leaf.map(({ item, index }) => (
            <Entry key={index} {...{ item, index, trace }} />
          ))}
        </div>
        <div className="number">{n + 1}</div>
      </>
    );
  }
  const right = folding?.dir === 1;
  const under = folding?.target + (right ? size - 1 : 0);
  const reverse = folding?.target + (right ? 0 : size - 1);
  const side = right ? "right" : "left";
  const layer = { width: size === 2 ? "50%" : "100%", [side]: 0 };
  return (
    <div
      className={"reader " + mode}
      ref={book}
      onKeyDown={(e) => {
        if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          flip(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div className="folio">
        <button
          disabled={!prev}
          onClick={() => flip(-1)}
          aria-label="Previous page"
        >
          ←
        </button>
        <span aria-live="polite">
          {start + 1}
          {end > start + 1 ? " – " + end : ""} / {pages.length}
        </span>
        <button disabled={!next} onClick={() => flip(1)} aria-label="Next page">
          →
        </button>
      </div>
      <div className="binding" data-spread={size}>
        {folding && (
          <div
            className={"under paper layout" + pages[under]?.length}
            style={layer}
            inert
          >
            {content(under)}
          </div>
        )}
        {pages.slice(start, end).map((leaf, k) => (
          <div
            key={start + k}
            className={"leaf layout" + leaf.length}
            style={
              folding && k === (right ? end - start - 1 : 0)
                ? folding.front
                : undefined
            }
          >
            {content(start + k)}
          </div>
        ))}
        {size === 2 && end - start === 1 && (
          <div className="leaf">{content(end)}</div>
        )}{" "}
        {folding && (
          <>
            <div
              className="cast"
              style={{ ...layer, background: folding.cast }}
            />
            <div className="shadowWrap" style={layer} inert>
              <div
                className={"reverse paper layout" + pages[reverse]?.length}
                style={folding.back}
              >
                {size === 2 ? (
                  content(reverse)
                ) : (
                  <div className="bleed">
                    {content(right ? end - 1 : start)}
                  </div>
                )}
                <div className="ridge" style={{ background: folding.shade }} />
              </div>
            </div>
          </>
        )}
        {[-1, 1].map(
          (dir) =>
            (dir === 1 ? next : prev) && (
              <button
                key={dir}
                className={"corner " + (dir === 1 ? "forward" : "backward")}
                aria-label={dir === 1 ? "Turn forward" : "Turn backward"}
                {...handlers(dir)}
              />
            ),
        )}
      </div>
      {!next && (
        <button className="continueBook" onClick={continueBook}>
          ∞ Continue this story →
        </button>
      )}
    </div>
  );
}
