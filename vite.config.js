import { defineConfig } from "vite";
export default defineConfig({
  define: { "process.env.NODE_ENV": '"production"' },
  build: {
    rolldownOptions: {
      onwarn(w, warn) {
        if (w.code !== "MODULE_LEVEL_DIRECTIVE") warn(w);
      },
    },
    lib: {
      entry: "ink.jsx",
      formats: ["iife"],
      name: "SenseiInk",
      fileName: () => "ink.js",
    },
  },
  plugins: [
    {
      name: "chrome-encoding",
      generateBundle(_, bundle) {
        for (const chunk of Object.values(bundle))
          if (chunk.type === "chunk")
            chunk.code = chunk.code.replace(
              /[^\x00-\x7f]/g,
              (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
            );
      },
    },
  ],
});
