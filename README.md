# Sensei Ink

Pull a line across an article to reveal a comic. Flip a journal note, then trace it back to the paragraph that inspired it.

<img width="1918" height="1078" alt="image" src="https://github.com/user-attachments/assets/72061400-dc6e-4c97-b279-fe7f9e5333ae" />

<img width="1918" height="1078" alt="image" src="https://github.com/user-attachments/assets/0b7e71b7-72af-4f49-ba8b-8da9f4efb8a2" />



## Reading and illustrations

In Manga, select B&W to switch to Color, or Color to return to monochrome. Select Fullscreen to remove the divider, assistant and editing controls. Use Exit fullscreen or Escape to return to your previous split. If a site blocks browser fullscreen, Ink fills the tab instead. Show source exits fullscreen to reveal the page.

The local reader matches English topic keywords to nine guide portraits. AI illustration uses the article language and content to choose guides, draw characters or scenery, and label explanatory diagrams. Hover a legend entry to highlight its marker. Guide portraits represent narrators, not verified likenesses. Check generated labels against the source.

## Try it

1. With Node 22.17+ installed, run npm ci and npm run build. Use the generated dist folder. Open chrome://extensions, enable Developer mode and choose Load unpacked. Select the folder containing manifest.json.
2. Pin Sensei Ink. Open a regular article, optionally select a passage, and click the toolbar icon or press Alt+Shift+I. If the older Sensei companion is visible, the two extensions have independent controls.
3. Drag the yellow handle or select Open book. Drag a folded bottom corner, use the navigation arrows or press Left or Right while focused in the reader. At 800 pixels of available reader width, two pages appear when the chapter has enough material. Short articles may fit on one page. Keyboard users can focus the divider and use Left, Right, Home or End. Switch between Manga and Journal, then click a card for its back.
4. Choose In place to insert the edition into the page. Plain paragraphs with complete coverage are temporarily hidden. Links, partial selections and complex blocks stay visible. Show source reveals the text, highlights it and brings Mentor to the passage. Click the companion to trace the next passage.
5. Return to Split view or press Escape to remove Ink. Reopen it after navigating within a single-page site.

## Local and AI editions

The local edition uses sentence segmentation and the OpenUI Lang parser to lay out article excerpts. It needs no account or server. Manga and Journal use reusable illustrations packaged with the extension. Journal embeds Caveat and Patrick Hand locally. Inline mode retains the compact original cards. Local mode works without AI. For custom drawings use Illustrate.

Choose AI rewrite and then Send & rewrite for a model-generated adaptation. This optional action needs the existing Sensei server running at http://localhost:3000 with its server-side model configuration. Start it with npm run dev from the sensei directory of [Sensei](https://github.com/MShreyash09/Sensei/tree/main/sensei). Ink posts only the title and numbered text excerpts to /api/page, without URL, cookies from the original site or image links. The server passes the material on for inference. Avoid sending private material. The local edition remains available if the service fails.

Ink parses the streamed OpenUI Lang program using @openuidev/lang-core and a snapshot of the Sensei schema. Its custom renderer maps MangaPage components to source-linked cards, including forward references. It ignores unknown sources, remote images and model-supplied actions. The art in avatar.tsx and buddy.tsx is adapted from the original Sensei project. The extension bundles its own copies and has its own Manifest V3 identity.

## Article illustrations and page turns

Run npm run art in sensei-ink with Node 22.17+ and the existing server-side THESYS_API_KEY environment (the script can load a local .env file in this repository). Keep the service running while illustrating. This is separate from the text rewrite API. The unpacked extension ZIP contains no service or credentials. The source ZIP includes art-server.mjs and art.js.

Choose Manga or Journal, then Illustrate and Send & illustrate. The extension sends the title, source excerpts and matching caption text in batches of at most three to the local service at 127.0.0.1:3187. It calls the OpenUI Gateway free model. Provider quotas and data terms apply. Avoid sensitive articles. The service accepts Chrome extension origins only, so use it with trusted local extensions. The model returns vector paths. Ink draws these with its own palette and excludes external links, raw markup and scripts. Illustrations are interpretations and may be inaccurate. Verify details with Show source.

Click the progress button to cancel. Drawings remain in memory for this reading session. Retry to fill missing panels. Switching styles cancels pending requests. AI rewrite changes the captions, so rewrite first if using both. Generated artwork also appears in inline mode.

Drag either folded corner horizontally and up to lift the paper. Release a short pull to settle it back. A longer drag or flick advances. Buttons and arrows use the same fold unless reduced motion is enabled. The simulation uses a moving crease with reflected paper, shading and a reverse face.

## Development

Use Node 22.17+ and run npm ci, npm test, npm run build inside this directory. Set INK_CHROME to the absolute path to an extension-capable Chromium executable and run npm run smoke. The smoke suite uses a temporary browser profile and a local HTTP fixture. It grants the test copy access to the fixture host to simulate the activeTab gesture and redirects the test copy's API to a mock stream. Default tests use fixtures. Setting LIVE_ART=1 and running node --env-file-if-exists=../.env smoke.mjs opts into real model requests for a synthetic article.

## Limits

Reads the top document, up to 24,000 characters or 100 passages. Browser-protected tabs, PDFs in the viewer, frames, canvas text and closed shadow roots aren't supported. The divider overlays the page, so some original lines can be cropped until you pull it back. For a full-width article use In place. In-page layout depends on the site's markup. The AI option is local-server dependent. No hosted service, store listing or competition submission is included.

## Infinite Manga with Monid
![Uploading image.png…]()


Set MONID_API_KEY and THESYS_API_KEY in the local ignored .env file and run npm run art. Rebuild and reload Ink. Open ∞ Explore in split or fullscreen view and review the question before choosing Research & add chapter.

- Auto uses keyword rules to select sources. Parallel perspectives runs Tavily web search, Reddit post search and YouTube video search concurrently. Web only restricts ordinary questions to Tavily.
- The Research Desk streams discovery, inspection and execution events. The service selects only approved endpoints. A failed lane can be skipped if at least two usable sources remain. Reopen Explore to see the chapter's activity.
- Sensei presents web research, Kimi summarizes community opinions and Sora presents video descriptions or timed captions. These are three editorial roles in a single model response. Check the underlying sources before relying on a claim.
- Open Ink on a YouTube video or paste a public video URL in Explore. Ink requests captions using the video ID. Long videos are sampled in up to 14 sections. Play opens the corresponding section on YouTube. Videos without usable timestamps are unsupported.
- Select a source strip to compare excerpts, open the original, convert a video result or ask a follow-up. Switch between Manga and Journal without rerunning the search. Each leaf limits repeated portraits. Small topic symbols are illustrative, not measured diagrams.

Ink sends the question or video ID through Monid and the selected results and prompt to OpenUI Gateway. Avoid sensitive material. Monid runs are capped at ten per local service session. A comparison consumes up to three runs. Tavily quotes above USD 0.05 per call are rejected. Only zero-dollar quotes are accepted for the three sft endpoints. Model usage is separate. Results are cached in process memory until restart. Closing a dialog cancels waiting but a dispatched call may still be billed.

Run npm test and npm run build. With INK_CHROME set, npm run smoke uses fixtures. For live checks set LIVE_RESEARCH=1 and run node --env-file=.env smoke.mjs. This executes a Mars comparison and a public video transcript query and can use account credits.
