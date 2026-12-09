// Visual fixture only: node tests/noel-preview.mjs, then open http://127.0.0.1:4177/
// Add ?home (returning learner), ?first (brand-new learner), ?lesson (lesson finished), ?tour=0..4, ?error, ?missing, and ?dark.
// No auth or backend requests are made: preferences, routing and Clerk are stubbed.
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const moduleId = "\0noel-preview.js";
const routerStub = "\0router-stub.js";
const clerkStub = "\0clerk-stub.js";
const preferencesStub = "\0preferences-stub.js";
const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Noel visual fixture</title></head><body><div id="root"></div><script type="module" src="/noel-preview.js"></script></body></html>';
const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL("../", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  server: { host: "127.0.0.1", port: 4177, strictPort: true },
  plugins: [react(), tailwindcss(), {
    name: "noel-visual-fixture",
    enforce: "pre",
    resolveId(id) {
      if (id === "/noel-preview.js") return moduleId;
      if (id === "@tanstack/react-router") return routerStub;
      if (id === "@clerk/tanstack-react-start") return clerkStub;
      if (id === "@/hooks/use-preferences") return preferencesStub;
    },
    load(id) {
      if (id === routerStub) return `
        import React, { useSyncExternalStore } from 'react';
        const listen = (fn) => { addEventListener('fixture:path', fn); return () => removeEventListener('fixture:path', fn); };
        export const Link = ({ to, children, search, params, ...props }) => React.createElement('a', { href: to, ...props }, children);
        export const useNavigate = () => ({ to }) => { window.fixturePath = to; dispatchEvent(new Event('fixture:path')); };
        export const useRouterState = ({ select }) => useSyncExternalStore(listen, () => select({ location: { pathname: window.fixturePath || '/Home' } }));`;
      if (id === clerkStub) return `export const useAuth = () => ({ getToken: async () => null, userId: 'preview', isLoaded: true, isSignedIn: true });`;
      if (id === preferencesStub) return `
        export const usePreferences = () => ({ data: { learning_language: 'am', daily_goal_words: 5, onboarding_completed: true, tour_completed_version: 0, last_seen_update: null, feedback_sounds: false, haptics: false } });
        export const useUpdatePreferences = () => ({ isPending: false, mutateAsync: async () => {} });
        export const preferencesQueryKeys = { byUser: () => ['preview'] };`;
      if (id !== moduleId) return;
      return `
        import React, { useEffect } from 'react';
        import { createRoot } from 'react-dom/client';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import { HomeDashboard } from '/src/components/homepage-ui/HomeDashboard.tsx';
        import { LessonQuiz } from '/src/components/learn-ui/lesson/LessonQuiz.tsx';
        import { GuideExperience, openGuide } from '/src/components/guide/GuideExperience.tsx';
        import { PageState } from '/src/components/common-ui/PageState.tsx';
        import { NoelGuide } from '/src/components/onboarding/NoelGuide.tsx';
        import '/src/styles.css';
        import '/src/components/common-ui/app-ui.css';
        const params = new URLSearchParams(location.search);
        document.documentElement.classList.toggle('dark', params.has('dark'));
        const h = React.createElement;
        const days = (studied) => ['2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07','2026-12-08','2026-12-09'].map((date, i) => ({ date, events: studied.includes(i) ? 3 : 0, minutes: studied.includes(i) ? 4 : 0 }));
        const first = params.has('first');
        const data = { daily_word_goal: 5, words_learned_today: 0, study_minutes_today: 0, streak_days: 0,
          learned_words: first ? 0 : 42, needs_review_words: first ? 0 : 6, lessons_completed: first ? 0 : 4, reviews_completed: 3, correct_answers: 120,
          current_lesson: first ? null : { lesson_key: 'family', title: 'family', stage: 'learn', question_index: 3, question_count: 8 },
          weekly_activity: days(first ? [] : [1, 2]), recent_activity: [] };
        const words = [{ id: 'w1', word: 'ሰላም', transliteration: 'selam', meaning: 'hello' }, { id: 'w2', word: 'አመሰግናለሁ', transliteration: 'ameseginalehu', meaning: 'thank you' }];
        const client = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
        const target = (name) => h('div', { 'data-guide-target': name, style: { margin: '24px', padding: '28px', border: '1px dashed var(--ui-line)', borderRadius: 8 } }, name + ' (page area)');
        function Tour() {
          useEffect(() => { const stop = Number(params.get('tour') || 0); openGuide('tour'); if (stop) setTimeout(() => { for (let i = 0; i < stop; i++) setTimeout(() => document.querySelector('.guide-next')?.click(), 250 * (i + 1)); }, 300); }, []);
          return h('main', null, ['Home', 'Learn', 'Dictionary', 'Review', 'Quest'].map((name) => h(React.Fragment, { key: name }, target(name))), h(GuideExperience));
        }
        const view = params.has('lesson')
          ? h(LessonQuiz, { words, choiceWords: words, category: 'Greetings', languageCode: 'am', lessonWordCount: 8, onBack() {}, onAnswer: async () => {}, onFinish: async () => ({ saved: true, lessonCompleted: true }) })
          : params.has('tour') ? h(Tour)
          : params.has('error') ? h('div', { style: { padding: 24 } }, h(PageState, { kind: 'error', title: 'Couldn’t load your dictionary', description: 'Something went wrong while loading vocabulary.', actionLabel: 'Try again', onAction() {} }))
          : params.has('missing') ? h('main', { className: 'app-standalone' }, h('span', { className: 'app-standalone-noel', 'aria-hidden': true }, h(NoelGuide, { step: 4 })), h('h1', null, 'That page wandered off.'), h('p', null, 'Let’s find your way back.'), h('a', { className: 'app-primary', href: '/' }, 'Back to Fidel'))
          : h(HomeDashboard, { data, languageCode: 'am', topics: null, dailyWord: null });
        createRoot(document.getElementById('root')).render(h(QueryClientProvider, { client }, h('div', { className: 'fidel-app', style: { minHeight: '100vh', background: 'var(--ui-ground)' } }, view)));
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
