import { researcher } from "./research.mjs";
export const results = [
  {
    title: "Sunset at Mars’ Gale Crater",
    url: "https://science.nasa.gov/resource/sunset-at-mars-gale-crater-curiosity/",
    content:
      "Curiosity recorded a Martian sunset in 2015. Fine dust allows blue wavelengths to travel through the atmosphere more efficiently.",
  },
  {
    title: "Sunrises and sunsets on Mars",
    url: "https://science.nasa.gov/solar-system/planets/mars/what-does-a-sunrise-sunset-look-like-on-mars/",
    content:
      "The sky near the setting Sun on Mars takes on a blue glow while much of the surrounding sky looks dusty and red.",
  },
];
export const story = {
  questions: ["How do Mars rovers photograph sunsets?"],
  frames: [
    [
      "A blue sunset?",
      "On Mars, the sky around the setting Sun can glow blue.",
    ],
    [
      "Meet Curiosity.",
      "In 2015, this rover watched the Sun set over Gale Crater.",
    ],
    [
      "Look closer.",
      "The clue floats in the air. Fine dust changes which colors reach the rover.",
    ],
    [
      "Blue slips through.",
      "Blue light travels through the Martian dust more efficiently than longer wavelengths.",
    ],
    [
      "Watch the horizon.",
      "Look near the Sun for a blue halo against the warmer sky.",
    ],
  ].map(([bubble, caption], i) => ({
    bubble,
    caption,
    title: "Martian skies",
    source: i === 0 || i === 4 ? "s1" : "s0",
  })),
};
export function fixture(calls = [], cost = 0.01) {
  return researcher(
    async (url, options) => {
      calls.push(url.split("/").pop());
      return Response.json(
        {
          discover: { results: [{ provider: "tavily", endpoint: "/search" }] },
          inspect: {
            price: { type: "PER_CALL", currency: "USD", amount: cost },
            inputSchema: { properties: { query: {} } },
          },
          run: { status: "COMPLETED", output: { results } },
          completions: {
            choices: [{ message: { content: JSON.stringify(story) } }],
          },
        }[calls.at(-1)],
      );
    },
    { MONID_API_KEY: true, THESYS_API_KEY: true },
  );
}
