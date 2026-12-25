// Visual fixture only, with sample reminders: node tests/notifications-preview.mjs
// Open http://127.0.0.1:4176/ and add ?dark, ?empty, ?error, or ?goal (daily goal met). No auth/backend requests are made.
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const moduleId = "\0notifications-preview.js";
const clerkStub = "\0clerk-stub.js";
const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Notifications visual fixture</title></head><body><div id="root"></div><script type="module" src="/notifications-preview.js"></script></body></html>';
const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL("../", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  define: { "import.meta.env.VITE_API_URL": JSON.stringify("http://127.0.0.1:4176") },
  server: { host: "127.0.0.1", port: 4176, strictPort: true },
  plugins: [react(), tailwindcss(), {
    name: "notifications-visual-fixture",
    enforce: "pre",
    resolveId(id) {
      if (id === "/notifications-preview.js") return moduleId;
      if (id === "@clerk/tanstack-react-start") return clerkStub;
    },
    load(id) {
      if (id === clerkStub) return `
        const getToken = async () => 'preview';
        export const useAuth = () => ({ getToken, userId: 'preview', isLoaded: true, isSignedIn: true });
        export const useUser = () => ({ user: { fullName: 'Sample Learner' } });
        export const useClerk = () => ({ signOut() {} });`;
      if (id !== moduleId) return;
      return `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { createRouter, createRootRoute, createRoute, createMemoryHistory, RouterProvider, Outlet, Link } from '@tanstack/react-router';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import NotificationsOverview from '/src/components/notifications-ui/NotificationsOverview.tsx';
        import { Header } from '/src/components/common-ui/Header.tsx';
        import { AppSidebar } from '/src/components/common-ui/AppSideBar.tsx';
        import { MobileBottomNavigation } from '/src/components/common-ui/MobileBottomNavigation.tsx';
        import { SidebarProvider, SidebarInset, SidebarTrigger } from '/src/components/ui/sidebar.tsx';
        import { dayKey } from '/src/lib/notification-inbox.ts';
        import '/src/styles.css';
        const h = React.createElement;
        const params = new URLSearchParams(location.search);
        document.documentElement.classList.toggle('dark', params.has('dark'));
        const daysAgo = (days) => { const date = new Date(); date.setDate(date.getDate() - days); return dayKey(date); };
        const items = params.has('empty') ? [] : [[0, 'quiz'], [1, 'goal'], [2, 'streak'], [4, 'quiz'], [9, 'goal']]
          .map(([days, kind]) => ({ kind, local_date: daysAgo(days) }));
        const responses = {
          '/api/v1/notifications/inbox': { items },
          '/api/v1/notifications/config': { public_key: 'preview' },
          '/api/v1/notifications/subscriptions': { endpoints: [] },
          '/api/v1/preferences': { learning_language: 'am', proficiency_level: 'beginner', motivations: [], daily_goal_words: 10, interface_language: 'en',
            reminders_enabled: true, quiz_notifications_enabled: true, streak_notifications_enabled: true, reminder_time: '19:00', sound_enabled: true, sound_volume: 60,
            haptics_enabled: true, appearance: 'light', timezone: 'UTC', onboarding_completed: true, tour_completed_version: 1, last_seen_update: null, created_at: null, updated_at: null },
          '/api/v1/dashboard': { daily_word_goal: 10, words_learned_today: params.has('goal') ? 10 : 4, study_minutes_today: 0, streak_days: 3, learned_words: 40,
            needs_review_words: 6, lessons_completed: 3, reviews_completed: 2, correct_answers: 30, current_lesson: null, weekly_activity: [], recent_activity: [] },
        };
        const realFetch = window.fetch;
        window.fetch = async (input, init) => {
          const path = new URL(typeof input === 'string' ? input : input.url ?? input.href, location.href).pathname;
          if (!path.startsWith('/api/')) return realFetch(input, init);
          if (params.has('error') && path.endsWith('/inbox')) return Response.json({ detail: 'Sample error.' }, { status: 500 });
          return Response.json(responses[path] ?? {}, { status: responses[path] ? 200 : 404 });
        };
        const root = createRootRoute({ component: () => h(SidebarProvider, { defaultOpen: true, className: 'fidel-app' }, h(AppSidebar),
          h(SidebarInset, { className: 'min-h-svh min-w-0' },
            h('header', { className: 'app-topbar' }, h(SidebarTrigger, { className: 'hidden md:inline-flex' }), h('div', { className: 'min-w-0 flex-1' }, h(Header))),
            h('main', { className: 'min-w-0 flex-1 pb-[5.5rem] md:pb-0' }, h(Outlet))),
          h(MobileBottomNavigation)) });
        const page = (path) => createRoute({ getParentRoute: () => root, path, component: () => h('p', { style: { padding: 32 } }, 'Preview: ' + path) });
        const notifications = createRoute({ getParentRoute: () => root, path: '/notifications', component: NotificationsOverview });
        const router = createRouter({
          routeTree: root.addChildren([notifications, ...['/Home', '/Learn', '/review', '/dictionary', '/leaderboard', '/profile', '/settings'].map(page)]),
          history: createMemoryHistory({ initialEntries: [params.has('home') ? '/Home' : '/notifications'] }),
        });
        createRoot(document.getElementById('root')).render(h(QueryClientProvider, { client: new QueryClient() }, h(RouterProvider, { router })));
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
