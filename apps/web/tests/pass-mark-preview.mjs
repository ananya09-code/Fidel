// Isolated visual fixture: node tests/pass-mark-preview.mjs
// Open http://127.0.0.1:4176/?score=5 (or ?score=8, add &dark or &am).
// SAMPLE DATA ONLY: renders the real lesson practice and results screens without
// Clerk, backend requests or saved data. The first ten answers are preset so the
// last question leads straight to the results screen.
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const previewModule = "\0pass-mark-preview.tsx";
const clerkStub = "\0clerk-stub.ts";
const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lesson pass mark preview (sample data)</title></head><body><div id="root"></div><script type="module" src="/pass-mark-preview.tsx"></script></body></html>';
const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL("../", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  server: { host: "127.0.0.1", port: 4176, strictPort: true },
  plugins: [react(), tailwindcss(), {
    name: "pass-mark-visual-fixture",
    enforce: "pre",
    resolveId(id) {
      if (id === "/pass-mark-preview.tsx") return previewModule;
      if (id === "@clerk/tanstack-react-start") return clerkStub;
    },
    load(id) {
      if (id === clerkStub) return "export const useAuth = () => ({ getToken: async () => null, isLoaded: true, isSignedIn: false, userId: null });";
      if (id !== previewModule) return;
      return `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import { LessonQuiz } from '/src/components/learn-ui/lesson/LessonQuiz.tsx';
        import { setLanguageSource } from '/src/i18n/translate.ts';
        import '/src/styles.css';
        const params = new URLSearchParams(location.search);
        setLanguageSource(() => params.has('am') ? 'am' : 'en');
        document.documentElement.lang = params.has('am') ? 'am' : 'en';
        if (params.has('dark')) document.documentElement.classList.add('dark');
        const score = Number(params.get('score') ?? 5);
        const sample = [
          ['Mataa', 'Head', 'ራስ'], ['Harka', 'Hand', 'እጅ'], ['Ija', 'Eye', 'ዓይን'], ['Gurra', 'Ear', 'ጆሮ'],
          ['Funyaan', 'Nose', 'አፍንጫ'], ['Afaan', 'Mouth', 'አፍ'], ['Miila', 'Leg', 'እግር'], ['Ilkaan', 'Tooth', 'ጥርስ'],
          ['Garaa', 'Stomach', 'ሆድ'], ['Morma', 'Neck', 'አንገት'],
        ];
        const words = sample.map(([word, meaning, amharic], index) => ({
          id: 'sample-' + index, word, meaning, amharic, transliteration: null, example: null, audioUrl: null,
        }));
        // Sample results cover passing, resuming, clearing retries and finishing the lesson.
        const wrong = new Set(words.slice(0, 10-score).map((_, index) => index));
        const pending = score >= 7 ? new Set() : new Set(words.slice(Number(params.get('cleared') ?? 0), 10-score).map(w => w.id));
        const complete = params.has('complete');
        let fail = params.has('error');
        const initialAnswers = Object.fromEntries(words.map((word, index) => [word.id, !wrong.has(index)]));
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        createRoot(document.getElementById('root')).render(
          React.createElement(QueryClientProvider, { client },
            React.createElement('main', { style: { minHeight: '100vh', padding: '24px 16px', maxWidth: 760, margin: '0 auto' } },
              React.createElement(SampleResults))));
        function SampleResults() {
          const [remaining, setRemaining] = React.useState(complete ? 10 : 16);
          return React.createElement(LessonQuiz, {
                words, category: 'body', languageCode: 'om', initialAnswers, initialQuestionIndex: 9,
                remainingWordCount: remaining, lessonWordCount: complete ? 10 : 16,
                onAnswer: () => {}, onBack: () => {}, onContinue: () => alert('Continue lesson'),
                onFinish: ({ retryWordId }) => {
                  if (fail && retryWordId) { fail = false; throw Error("Sample connection interruption"); }
                  if (retryWordId) pending.delete(retryWordId);
                  if (!pending.size) setRemaining(complete ? 0 : 6);
                  return { saved: true, lessonCompleted: complete && !pending.size, pending: score >= 7 ? undefined : [...pending] };
                },
          });
        }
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
