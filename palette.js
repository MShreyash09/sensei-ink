import { createContext } from "react";
export const ColorInk = createContext(false);
export function palette(mode, color, id) {
  if (mode === "journal")
    return [
      "#4a342a",
      "#fff4d3",
      "#89a86c",
      "#d75236",
      "#efb747",
      "#6099bc",
      "#dc887b",
      "#2a7879",
    ];
  return color
    ? [
        "#161638",
        "#fff",
        "#48cfa8",
        "#ec4451",
        "#ffce38",
        "#4093ed",
        "#fa9074",
        "#7342bb",
      ]
    : [
        "#111016",
        "#fff",
        "url(#dots" + id + ")",
        "#414144",
        "#ddd",
        "#aaa",
        "#777",
        "#333",
      ];
}
