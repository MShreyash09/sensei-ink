import { createServer } from "node:http";
import { artPrompt, parseDrawings } from "./art.js";
import { pathToFileURL } from "node:url";

export async function illustrate({ mode, title, scenes }, signal) {
  if (!process.env.THESYS_API_KEY)
    throw Error(
      "Configure the server-side THESYS_API_KEY to generate illustrations.",
    );
  const res = await fetch("https://api.thesys.dev/v1/chat/completions", {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + process.env.THESYS_API_KEY,
    },
    body: JSON.stringify({
      model: "google/gemini-4-hydrogen-free",
      messages: [
        { role: "system", content: artPrompt(mode) },
        { role: "user", content: JSON.stringify({ title, scenes }) },
      ],
      response_format: { type: "json_object" },
      reasoning_effort: "low",
      max_tokens: 12000,
    }),
  });
  const data = await res.json();
  if (!res.ok || data.error)
    throw Error(data.error?.message || "Gateway returned " + res.status);
  if (data.choices?.[0]?.finish_reason === "length")
    throw Error("Drawing exceeded generation limit.");
  return parseDrawings(
    data.choices?.[0]?.message?.content || "{}",
    scenes.length,
  );
}

import { researcher } from "./research.mjs";
export function artServer(generate = illustrate, research = researcher()) {
  return createServer(async (req, res) => {
    const answer = (status, data) => {
      res.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    if (
      req.method !== "POST" ||
      !["/illustrate", "/research"].includes(req.url) ||
      !/^chrome-extension:\/\/[a-p]{32}$/.test(req.headers.origin || "") ||
      req.headers["content-type"] !== "application/json"
    )
      return answer(403, { error: "Extension requests only" });
    const abort = new AbortController();
    res.on("close", () => abort.abort());
    const timer = setTimeout(() => abort.abort(), 80000);
    try {
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 12000) return answer(413, { error: "Too much text" });
      }
      const input = JSON.parse(body);
      const researching = req.url === "/research";
      if (
        !researching &&
        (!["manga", "journal"].includes(input.mode) ||
          typeof input.title !== "string" ||
          !Array.isArray(input.scenes) ||
          !input.scenes.length ||
          input.scenes.length > 3 ||
          input.scenes.some(
            (s) =>
              typeof s?.passage !== "string" || typeof s?.focus !== "string",
          ))
      )
        return answer(400, { error: "Invalid scene request" });
      // Start the response immediately so Chrome keeps the worker alive during generation.
      res.writeHead(200, {
        "content-type": "application/json",
        "cache-control": "no-store",
      });
      res.write(" ");
      const pulse = setInterval(() => res.write(" "), 10000);
      try {
        res.end(
          JSON.stringify(
            researching
              ? {
                  chapter: await research(
                    input.question,
                    abort.signal,
                    (progress) => {
                      if (!abort.signal.aborted)
                        res.write(JSON.stringify({ progress }) + "\n");
                    },
                    input.mode || "auto",
                  ),
                }
              : { art: await generate(input, abort.signal) },
          ),
        );
      } finally {
        clearInterval(pulse);
      }
    } catch (e) {
      const error =
        e instanceof SyntaxError
          ? "The illustration response was not valid JSON."
          : e.message;
      if (res.headersSent) res.end(JSON.stringify({ error }));
      else answer(400, { error });
    } finally {
      clearTimeout(timer);
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  artServer().listen(3187, "127.0.0.1", () =>
    console.log("Ink illustrations on 127.0.0.1:3187"),
  );
