// Isolated visual fixture: node tests/sentences-preview.mjs
// Open http://127.0.0.1:4176/?view=session (also: review, waiting, admin; add &dark or &reduced).
// Uses the real components and styles with sample sentences, a stubbed Clerk and
// router, and an in-page fake API. Nothing here is saved or sent anywhere.
// Optional: PREVIEW_IMPORT_FIXTURE=/path/result.json shows a real import check result.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const moduleId = "\0sentences-preview.tsx";
const routerStub = "\0router-stub.js";
const clerkStub = "\0clerk-stub.js";
const importFixture = process.env.PREVIEW_IMPORT_FIXTURE ? readFileSync(process.env.PREVIEW_IMPORT_FIXTURE, "utf8") : "null";
const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sentence preview</title></head><body><div id="root"></div><script type="module" src="/sentences-preview.tsx"></script></body></html>';

const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL("../", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  server: { host: "127.0.0.1", port: 4176, strictPort: true },
  // The stubs below must win over Vite's dependency pre-bundling.
  optimizeDeps: { exclude: ["@tanstack/react-router", "@clerk/tanstack-react-start"] },
  plugins: [react(), tailwindcss(), {
    name: "sentences-visual-fixture",
    enforce: "pre",
    resolveId(id) {
      if (id === "/sentences-preview.tsx") return moduleId;
      if (id === "@tanstack/react-router") return routerStub;
      if (id === "@clerk/tanstack-react-start") return clerkStub;
    },
    load(id) {
      if (id === routerStub) return `import React from 'react'; export const Link = ({ to, children, search, params, ...props }) => React.createElement('a', { href: to, ...props }, children);`;
      if (id === clerkStub) return `export const useAuth = () => ({ getToken: async () => 'preview-token', userId: 'preview', isLoaded: true, isSignedIn: true });`;
      if (id !== moduleId) return;
      return `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import { SentenceSession } from '/src/components/learn-ui/sentences/SentenceSession.tsx';
        import { SentenceReviewEntryView } from '/src/components/learn-ui/sentences/SentenceReviewEntry.tsx';
        import '/src/components/learn-ui/review/review.css';
        import '/src/components/learn-ui/review/flashcard-deck.css';
        import SentenceImportPanel from '/src/components/audio-review/SentenceImportPanel.tsx';
        import { characterForTopic } from '/src/lib/character-cast.ts';
        import '/src/components/learn-ui/learn-path.css';
        import '/src/styles.css';
        import '/src/components/common-ui/app-ui.css';

        const params = new URLSearchParams(location.search);
        const view = params.get('view') ?? 'session';
        document.documentElement.classList.toggle('dark', params.has('dark'));
        if (params.has('reduced')) {
          const nativeMatchMedia = window.matchMedia.bind(window);
          window.matchMedia = query => query === '(prefers-reduced-motion: reduce)' ? { ...nativeMatchMedia(query), matches: true } : nativeMatchMedia(query);
        }

        // Sample sentences from data/sentences/oromo_first_50.csv. Tiles are stored in sentence order.
        const sample = [
          ['Koottu, buna dhugi.', 'Come and drink coffee.', 'ና፣ ቡና ጠጣ።', ['Koottu', 'buna', 'dhugi']],
          ['Ani ganama buna nan dhuga.', 'I drink coffee in the morning.', 'ጠዋት ቡና እጠጣለሁ።', ['Ani', 'ganama', 'buna', 'nan dhuga']],
          ['Maaloo, as taa\\'i.', 'Please sit here.', 'እባክህ እዚህ ተቀመጥ።', ['Maaloo', 'as', 'taa\\'i']],
        ];
        const silence = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
        const exercises = sample.map(([sentence, meaning, amharic, words], index) => ({
          id: '00000000-0000-4000-8000-00000000000' + (index + 1), language_code: 'om', meaning, meaning_amharic: amharic,
          tiles: words.map((text, position) => ({ id: String(position), text, word_id: '10000000-0000-4000-8000-00000000000' + position })),
          missing_words: [], audio_available: true, audio_url: silence, locked: false, completed: false, sentence,
        }));
        const waiting = exercises.map((exercise, index) => ({ ...exercise, locked: true, missing_words: index === 2 ? ['as', 'taa\\'i'] : ['dhuguu'] }));

        const importResult = ${importFixture};
        window.fetch = async (input, init = {}) => {
          const url = String(input);
          const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
          await new Promise(resolve => setTimeout(resolve, 250));
          const answer = url.match(/sentences\\/([^/]+)\\/answers/);
          if (answer) {
            const exercise = exercises.find(item => item.id === answer[1]);
            const order = JSON.parse(init.body).selected_order;
            const correct = order.every((id, index) => id === String(index));
            return json({ is_correct: correct, sentence: correct ? exercise.sentence : null, meaning: exercise.meaning,
              meaning_amharic: exercise.meaning_amharic, audio_url: exercise.audio_url,
              hint: correct ? null : 'Start with ' + exercise.tiles[0].text + '.', attempt_id: '20000000-0000-4000-8000-000000000001' });
          }
          if (url.includes('/sentences/import')) {
            const write = JSON.parse(init.body).write;
            const base = importResult?.demo ?? { rows: [], ready: 0, existing: 0, problems: 0, imported: 0 };
            return json({ ...base, imported: write ? base.ready : 0 });
          }
          return json({ detail: 'Not in preview' }, 404);
        };

        const banner = text => React.createElement('p', { style: { margin: 0, padding: '8px 16px', fontSize: 12, background: '#eda334', color: '#193b31' } }, text);
        const character = characterForTopic('om', 'coffee');
        const review = React.createElement('div', { className: 'fidel-review' },
          React.createElement('header', { className: 'review-heading' }, React.createElement('h1', null, 'Review'), React.createElement('p', null, 'Bring familiar words back to mind.')),
          React.createElement('section', { className: 'review-start-panel' },
            React.createElement('div', { className: 'review-start-copy' }, React.createElement('h2', null, '6 words to reconnect with'), React.createElement('p', null, 'A short practice with words that need another look.')),
            React.createElement('a', { className: 'review-primary', href: '#' }, 'Start review')),
          React.createElement('a', { className: 'deck-entry', href: '#' },
            React.createElement('span', { className: 'deck-entry-stack', 'aria-hidden': true }, React.createElement('span'), React.createElement('span'), React.createElement('span', null, 'ፊ')),
            React.createElement('div', { className: 'deck-entry-copy' }, React.createElement('h2', null, 'Your flashcards'), React.createElement('p', null, '42 words learned. Flip through them, or hide the meaning and test yourself.')),
            React.createElement('span', { className: 'deck-entry-cta' }, React.createElement('span', null, 'Browse cards'))),
          React.createElement(SentenceReviewEntryView, { exercises: params.has('none') ? waiting : exercises, languageCode: 'om' }),
          React.createElement('p', { style: { color: 'var(--review-muted)' } }, 'Words to revisit continue below.'));
        const admin = React.createElement('main', { className: 'mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6' },
          React.createElement(SentenceImportPanel, { onImported() {} }));
        const body = view === 'review' ? review : view === 'admin' ? admin
          : React.createElement(SentenceSession, { exercises: view === 'waiting' ? waiting : exercises, character });
        createRoot(document.getElementById('root')).render(React.createElement(QueryClientProvider, { client: new QueryClient() },
          React.createElement('div', { className: view === 'admin' ? 'min-h-screen bg-[var(--sand)]' : 'fidel-app', style: { minHeight: '100vh', background: view === 'admin' ? undefined : 'var(--ui-ground)' } },
            banner('Preview with sample sentences. Answers are checked in the page and nothing is saved.'), body)));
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
