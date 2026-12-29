import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { i18nModules } from './i18n-modules.mjs';

const realRequire = createRequire(import.meta.url);
const cache = new Map();
function load(path) {
  if (cache.has(path)) return cache.get(path);
  const source = readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  const require = name => {
    if (name.endsWith('.css')) return {};
    if (name === '@tanstack/react-router') return {
      createFileRoute: () => options => options,
      Link: ({ to, children, ...props }) => React.createElement('a', { href: to, ...props }, children),
    };
    if (name === '@/lib/api') return { SESSION_EXPIRED_MESSAGE: 'Session expired' };
    if (name in i18nModules) return i18nModules[name];
    if (name.startsWith('@/')) {
      const relative = name.slice(2);
      if (relative === 'lib/character-cast') return { characterFor: () => ({ image: '' }) };
      if (relative === 'components/settings-ui/PushDeviceControls') return { PushDeviceControls: () => null };
      if (relative === 'components/leaderboard-ui/LeaderboardSettings') return { LeaderboardSettings: () => null };
      if (['lib/languages', 'lib/platform', 'components/common-ui/FidelTeacherMark', 'components/onboarding/NoelGuide', 'components/onboarding/NoelWeave', 'components/common-ui/PageState', 'components/theme/AppearancePicker', 'components/install/InstallFidel'].includes(relative)) {
        return load(relative + (relative.startsWith('lib/') ? '.ts' : '.tsx'));
      }
      return {};
    }
    return realRequire(name);
  };
  new Function('require', 'exports', code)(require, exports);
  cache.set(path, exports);
  return exports;
}

test('Tigrinya is a validated learner preference with its own native label', () => {
  const { learningLanguageSchema, interfaceLanguageSchema } = load('lib/api/preferences.ts');
  assert.equal(learningLanguageSchema.parse('ti'), 'ti');
  assert.equal(interfaceLanguageSchema.parse('ti'), 'ti');
  assert.equal(learningLanguageSchema.safeParse('unknown').success, false);
  assert.equal(load('lib/languages.ts').languageLabel('ti'), 'ትግርኛ');
});

test('onboarding renders a selectable Tigrinya course in both scripts', () => {
  const { OnboardingView } = load('routes/onboarding.tsx');
  const html = renderToStaticMarkup(React.createElement(OnboardingView, {
    step: 0, data: { language: 'ti', level: null, motivations: [], dailyGoal: 5, appearance: 'light' },
    completed: false, canContinue: true, isSaving: false,
    onBack() {}, onContinue() {}, onStart() {}, onLanguage() {}, onLevel() {}, onMotivation() {}, onGoal() {}, onAppearance() {},
  }));
  assert.match(html, /Tigrinya · ትግርኛ/);
  assert.match(html, /aria-pressed="true"/);
});

test('new onboarding opens with the guide before language selection', () => {
  const { OnboardingView } = load('routes/onboarding.tsx');
  const html = renderToStaticMarkup(React.createElement(OnboardingView, {
    intro: true, step: 0, data: { language: null, level: null, motivations: [], dailyGoal: 5, appearance: 'light' },
    completed: false, canContinue: false,
    onBegin() {}, onBack() {}, onContinue() {}, onStart() {}, onLanguage() {}, onLevel() {}, onMotivation() {}, onGoal() {}, onAppearance() {},
  }));
  assert.match(html, /Hi, I&#x27;m Noel/);
  assert.match(html, /Let&#x27;s begin/);
  assert.doesNotMatch(html, /Choose your language/);
});

test('settings keep Tigrinya selected as the course, and show the website in English until it has Tigrinya text', () => {
  const { SettingsForm } = load('components/settings-ui/SettingsOverview.tsx');
  const html = renderToStaticMarkup(React.createElement(SettingsForm, {
    settings: { learning_language: 'ti', interface_language: 'ti', daily_goal_words: 5, reminders_enabled: false, reminder_time: '19:00', sound_enabled: true, sound_volume: 75, haptics_enabled: true, appearance: 'light' },
    onChange() {}, onAppearance() {}, onSave() {}, onSignOut() {}, onDelete() {},
  }));
  assert.equal((html.match(/value="ti" selected=""/g) ?? []).length, 1);
  assert.match(html, /value="en" lang="en" selected=""/);
  assert.match(html, /Install Fidel/);
});

test('finished onboarding offers installation after setup', () => {
  const { OnboardingView } = load('routes/onboarding.tsx');
  const html = renderToStaticMarkup(React.createElement(OnboardingView, {
    step: 4, data: { language: 'ti', level: 'beginner', motivations: ['family'], dailyGoal: 5, appearance: 'light' },
    completed: true, canContinue: true,
    notificationControl: React.createElement('div', null, 'Enable reminders'),
    onBack() {}, onContinue() {}, onStart() {}, onLanguage() {}, onLevel() {}, onMotivation() {}, onGoal() {}, onAppearance() {},
  }));
  assert.match(html, /Want Fidel on your home screen\?/);
  assert.match(html, /Install Fidel/);
  assert.match(html, /Enable reminders/);
  assert.ok(html.indexOf('Start learning') < html.indexOf('Enable reminders'));
});

test('new learners start the tour before a skip option appears', () => {
  const { OnboardingView } = load('routes/onboarding.tsx');
  const html = renderToStaticMarkup(React.createElement(OnboardingView, {
    step: 4, data: { language: 'om', level: 'beginner', motivations: ['family'], dailyGoal: 5, appearance: 'light' },
    completed: true, tourPending: true, canContinue: true,
    onBack() {}, onContinue() {}, onStart() {}, onLanguage() {}, onLevel() {}, onMotivation() {}, onGoal() {}, onAppearance() {},
  }));
  assert.match(html, /Take the tour/);
  assert.doesNotMatch(html, /Skip tour/);
  assert.match(html, /Change my answers/);
});
