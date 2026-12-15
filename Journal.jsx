import { Evidence, Motif } from "./Evidence";
import { Figure, Guide } from "./Illustration";
import React, { useState, useLayoutEffect } from "react";
import titleFace from "@fontsource/caveat/files/caveat-latin-700-normal.woff2?inline";
import noteFace from "@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2?inline";
import drawings from "./journal.webp?inline";

export function usePaperFonts(enabled) {
  useLayoutEffect(() => {
    if (!enabled) return;
    const faces = [
      ["InkHeading", titleFace],
      ["InkNote", noteFace],
    ].map(([name, url]) => {
      const face = new FontFace(name, "url(" + url + ")");
      document.fonts.add(face);
      face.load().catch(() => {});
      return face;
    });
    return () => faces.forEach((face) => document.fonts.delete(face));
  }, [enabled]);
}

export function Note({ item, index, trace }) {
  const [back, turn] = useState(false);
  const slot = item.slot ?? index % 9;
  return (
    <section
      className={"print journal scrap scrap" + (index % 4)}
      data-source={item.source.id}
    >
      <button className="face" aria-expanded={back} onClick={() => turn(!back)}>
        {back ? (
          <span className="detail">
            <strong>{item.extra ? "A closer look" : "Original passage"}</strong>
            {item.extra || item.source.text}
          </span>
        ) : (
          <span className="writing">
            {item.image ? (
              <>
                <Figure mode="journal" item={item} />
                <Guide item={item} />
              </>
            ) : item.guide ? (
              <Guide item={item} />
            ) : item.motif ? (
              <Motif item={item} />
            ) : (
              <span
                className="sketch"
                aria-hidden="true"
                style={{
                  backgroundImage: "url(" + drawings + ")",
                  backgroundPosition:
                    (slot % 3) * 50 + "% " + Math.floor(slot / 3) * 50 + "%",
                }}
              />
            )}
            <span className="noteNo">
              {String(index + 1).padStart(2, "0")}.
            </span>{" "}
            <mark>
              {item.bubble || item.caption.split(/\s+/).slice(0, 3).join(" ")}
            </mark>
            <span className="script">
              {item.bubble
                ? " " + item.caption
                : " " + item.caption.split(/\s+/).slice(3).join(" ")}
            </span>
          </span>
        )}
      </button>
      <Evidence item={item} trace={trace} />
    </section>
  );
}
