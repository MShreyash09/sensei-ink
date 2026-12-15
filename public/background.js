chrome.action.onClicked.addListener(async (tab) => {
  const tabId = tab.id;
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["ink.js"],
    });
    await chrome.action.setBadgeText({ tabId, text: "" });
  } catch {
    await chrome.action.setBadgeText({ tabId, text: "!" });
    await chrome.action.setTitle({
      tabId,
      title: "Open a regular article tab to use Sensei Ink",
    });
  }
});
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "ink-page" || !port.sender.tab) return;
  const controller = new AbortController();
  port.onDisconnect.addListener(() => controller.abort());
  port.onMessage.addListener(async (body) => {
    const timeout = setTimeout(() => controller.abort(), 90000);
    try {
      const res = await fetch("http://localhost:3000/api/page", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw Error(
          data?.error?.message ||
            data?.message ||
            "Server returned " + res.status,
        );
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        port.postMessage({ chunk: value });
      }
      port.postMessage({ done: true });
    } catch (e) {
      try {
        port.postMessage({ error: e.message });
      } catch {
        /* tab closed */
      }
    } finally {
      clearTimeout(timeout);
    }
  });
});
chrome.runtime.onConnect.addListener((port) => {
  if (!["ink-art", "ink-research"].includes(port.name) || !port.sender.tab)
    return;
  const abort = new AbortController();
  port.onDisconnect.addListener(() => abort.abort());
  port.onMessage.addListener(async (body) => {
    try {
      const res = await fetch(
        "http://127.0.0.1:3187/" +
          (port.name === "ink-art" ? "illustrate" : "research"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: abort.signal,
        },
      );
      let result;
      if (port.name === "ink-research") {
        let buffer = "";
        const reader = res.body
          .pipeThrough(new TextDecoderStream())
          .getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          const lines = (buffer + value).split("\n");
          buffer = lines.pop();
          for (const line of lines)
            if (line.trim() && !abort.signal.aborted)
              port.postMessage(JSON.parse(line));
        }
        result = JSON.parse(buffer);
      } else result = await res.json();
      if (!abort.signal.aborted) port.postMessage(result);
    } catch {
      if (!abort.signal.aborted)
        port.postMessage({
          error:
            "Start the Sensei Ink illustration service with npm run art in sensei-ink, then retry.",
        });
    }
  });
});
