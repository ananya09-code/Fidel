// Isolated visual fixture: node tests/review-deck-preview.mjs
// Open http://127.0.0.1:4175/ (add ?dark or ?reduced).
// SAMPLE DATA ONLY: renders the real deck component and styles without Clerk,
// backend requests or saved data. The words below are not a learner's progress.
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const previewModule = "\0review-deck-preview.tsx";
const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Flashcard deck preview (sample data)</title></head><body><div id="root"></div><script type="module" src="/review-deck-preview.tsx"></script></body></html>';
const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL("../", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  server: { host: "127.0.0.1", port: 4175, strictPort: true },
  plugins: [react(), tailwindcss(), {
    name: "review-deck-visual-fixture",
    resolveId(id) { if (id === "/review-deck-preview.tsx") return previewModule; },
    load(id) {
      if (id !== previewModule) return;
      return `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { FlashcardDeck } from '/src/components/learn-ui/review/FlashcardDeck.tsx';
        import '/src/styles.css';
        const params = new URLSearchParams(location.search);
        if (params.has('dark')) document.documentElement.classList.add('dark');
        if (params.has('reduced')) {
          const nativeMatchMedia = window.matchMedia.bind(window);
          window.matchMedia = query => query === '(prefers-reduced-motion: reduce)'
            ? { ...nativeMatchMedia(query), matches: true }
            : nativeMatchMedia(query);
        }
        const sample = [
          ['Akkam', 'Hello', 'ሰላም', 'greetings'], ['Galatoomi', 'Thank you', 'አመሰግናለሁ', 'greetings'],
          ['Bishaan', 'Water', 'ውሃ', 'food'], ['Mana', 'House', 'ቤት', 'home'],
          ['Barumsa', 'Education', 'ትምህርት', 'school'], ['Nagaatti', 'Goodbye', 'ደህና ሁን', 'greetings'],
        ];
        const words = sample.map(([text, meaning, amharic, category], index) => ({
          id: 'sample-' + index, text, meaning, amharic, category, audio_url: null,
          learned_at: '2026-12-0' + (8 - index) + 'T10:00:00Z',
        }));
        createRoot(document.getElementById('root')).render(
          React.createElement('main', { style: { minHeight: '100vh' } },
            React.createElement(FlashcardDeck, { words, total: words.length, onBack: () => {} }))
        );
      `;
    },
    configureServer(vite) {
      vite.middlewares.use((request, response, next) => {
        if (request.url?.split("?")[0] !== "/") return next();
        void vite.transformIndexHtml(request.url, html).then((page) => {
          response.setHeader("Content-Type", "text/html");
          response.end(page);
        }).catch(next);
      });
    },
  }],
});
await server.listen();
server.printUrls();
