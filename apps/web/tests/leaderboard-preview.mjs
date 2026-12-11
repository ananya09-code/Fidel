// Visual fixture only, with labeled sample names: node tests/leaderboard-preview.mjs
// Open http://127.0.0.1:4176/ and add ?dark, ?empty, ?prompt, ?hidden, or ?card (Learn page card). No auth/backend requests are made.
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const moduleId = "\0leaderboard-preview.js";
const routerStub = "\0router-stub.js";
const clerkStub = "\0clerk-stub.js";
const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Leaderboard visual fixture</title></head><body><div id="root"></div><script type="module" src="/leaderboard-preview.js"></script></body></html>';
const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL("../", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  server: { host: "127.0.0.1", port: 4176, strictPort: true },
  plugins: [react(), tailwindcss(), {
    name: "leaderboard-visual-fixture",
    enforce: "pre",
    resolveId(id) {
      if (id === "/leaderboard-preview.js") return moduleId;
      if (id === "@tanstack/react-router") return routerStub;
      if (id === "@clerk/tanstack-react-start") return clerkStub;
    },
    load(id) {
      if (id === routerStub) return `import React from 'react'; export const Link = ({ to, children, search, params, ...props }) => React.createElement('a', { href: to, ...props }, children);`;
      if (id === clerkStub) return `export const useAuth = () => ({ getToken: async () => null, userId: 'preview' });`;
      if (id !== moduleId) return;
      return `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import { LeaderboardView, NamePrompt } from '/src/components/leaderboard-ui/LeaderboardOverview.tsx';
        import { LeaderboardCardView } from '/src/components/leaderboard-ui/LeaderboardLearnCard.tsx';
        import '/src/components/learn-ui/learn-path.css';
        import '/src/styles.css';
        import '/src/components/common-ui/app-ui.css';
        const params = new URLSearchParams(location.search);
        document.documentElement.classList.toggle('dark', params.has('dark'));
        const names = ['Selam T.', 'Dawit B.', 'Hawwii G.', 'Almaz K.', 'ሰላም ተ.', 'Tolaa D.', 'Mekdes A.', 'Yonas H.', 'Aminaa J.', 'Kebede W.'];
        const words = [64, 51, 51, 40, 33, 27, 19, 12, 8, 3];
        const entries = params.has('empty') ? [] : names.map((name, index) => ({
          rank: index === 2 ? 2 : index + 1, public_name: name, words_learned: words[index],
          streak_days: [9, 4, 12, 0, 3, 1, 6, 2, 0, 1][index], is_me: false,
        }));
        const hidden = params.has('hidden');
        const board = { period: 'week', language_code: 'am', week_start: '2026-12-07', resets_at: '2026-12-14T00:00:00-05:00',
          participants: entries.length ? 128 : 0, entries,
          me: { rank: hidden ? null : 37, public_name: 'Ananya A.', words_learned: 6, streak_days: 2, visibility: hidden ? 'hidden' : 'everyone', name_confirmed: !params.has('prompt'), in_entries: false } };
        const profile = { visibility: 'everyone', public_name: 'Ananya A.', default_name: 'Ananya A.', name_confirmed: false };
        const client = new QueryClient();
        const quest = React.createElement('a', { className: 'learn-quest-feature', href: '#' },
          React.createElement('span', { className: 'learn-quest-feature-copy' },
            React.createElement('span', { className: 'learn-quest-kicker' }, 'Fidel Quest'),
            React.createElement('strong', null, 'The village is waiting.'),
            React.createElement('span', { className: 'learn-quest-description' }, 'Use the words you’ve learned in short conversations. Each new word opens another door.'),
            React.createElement('span', { className: 'learn-quest-direction' }, 'Explore the village')));
        const card = React.createElement('div', { className: 'fidel-learn' },
          React.createElement('div', { className: 'learn-features' }, quest,
            React.createElement(LeaderboardCardView, { board: params.has('empty') ? undefined : board, languageName: 'Amharic' })),
          React.createElement('p', { style: { color: 'var(--learn-muted)' } }, 'Learning path continues below.'));
        createRoot(document.getElementById('root')).render(params.has('card') ? React.createElement(QueryClientProvider, { client },
          React.createElement('div', { className: 'fidel-app', style: { minHeight: '100vh', background: 'var(--ui-ground)' } },
            React.createElement('p', { style: { margin: 0, padding: '8px 16px', fontSize: 12, background: '#eda334', color: '#193b31' } }, 'Preview with sample names. Not real learners.'), card)) :
          React.createElement(QueryClientProvider, { client },
            React.createElement('div', { className: 'fidel-app', style: { minHeight: '100vh', background: 'var(--ui-ground)' } },
              React.createElement('p', { style: { margin: 0, padding: '8px 16px', fontSize: 12, background: '#eda334', color: '#193b31' } }, 'Preview with sample names. Not real learners.'),
              React.createElement(LeaderboardView, { board, period: 'week', language: 'am', onPeriod() {}, onLanguage() {},
                namePrompt: params.has('prompt') ? React.createElement(NamePrompt, { profile }) : null }))));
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
