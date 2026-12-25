<div align="center">

<img src="apps/web/public/fidel-icon-192.png" alt="Fidel's teacher logo" width="96">

# Fidel

**Learn Ethiopia's languages, word by word.**

Afaan Oromoo · Amharic (አማርኛ) · Tigrinya (ትግርኛ)

[Open the website](https://www.fidelapp.et) · [Get the Android app](https://www.fidelapp.et/download)

<img src="docs/images/web-landing.webp" alt="The Fidel website's front page: Ethiopia, word by word" width="820">

</div>

Fidel teaches everyday words through short lessons. You hear each word, see what it means in English and Amharic, practise it, and meet it again later so it stays with you. The name comes from *fidel* (ፊደል), the Ethiopic script.

You can read this page without knowing how to code. The first half shows the app and how it works. The second half shows where everything lives in the code.

**Contents**

- [A look at the app](#a-look-at-the-app)
- [How learning works](#how-learning-works)
- [How a word gets into Fidel](#how-a-word-gets-into-fidel)
- [How the pieces fit together](#how-the-pieces-fit-together)
- [Where everything lives](#where-everything-lives)
- [Run it on your computer](#run-it-on-your-computer)
- [Checks and going live](#checks-and-going-live)
- [Words used on this page](#words-used-on-this-page)
- [More guides](#more-guides)

## A look at the app

Fidel is a website and an Android app. Both use the same account, so progress made in one shows up in the other. On an iPhone, the website can be added to the home screen. The screenshots below use a made-up learner called Selam.

### On the phone

| Home | Learn | Review | Dictionary |
| :---: | :---: | :---: | :---: |
| <img src="docs/images/phone-home.webp" alt="Home on the phone, with the next lesson, today's goal, streak and quiz" width="175"> | <img src="docs/images/phone-learn.webp" alt="Learn on the phone, with the learning path and leaderboard card" width="175"> | <img src="docs/images/phone-review.webp" alt="Review on the phone, with a quiz of ten words" width="175"> | <img src="docs/images/phone-words.webp" alt="Dictionary on the phone, with a list of words and meanings" width="175"> |
| Your next lesson, today's goal and your streak | Every lesson, in order | Words that are due to come back | Every word, with its sound |

| Fidel Quest | A Quest chat | Profile | Dark mode |
| :---: | :---: | :---: | :---: |
| <img src="docs/images/phone-quest.webp" alt="The Fidel Quest village map on the phone" width="175"> | <img src="docs/images/phone-chat.webp" alt="A conversation at the café in Fidel Quest" width="175"> | <img src="docs/images/phone-profile.webp" alt="Profile on the phone, with words learned, lessons and streak" width="175"> | <img src="docs/images/phone-home-dark.webp" alt="Home on the phone in dark mode" width="175"> |
| A village with five conversations | Reply with words you know | What you have learned so far | Light, dark, or match the phone |

### On the web

| Home | Learn |
| :---: | :---: |
| <img src="docs/images/web-home.webp" alt="Home on the website" width="420"> | <img src="docs/images/web-learn.webp" alt="The learning path on the website" width="420"> |
| **Fidel Quest** | **Dark mode** |
| <img src="docs/images/web-quest.webp" alt="The Fidel Quest village on the website" width="420"> | <img src="docs/images/web-home-dark.webp" alt="Home on the website in dark mode" width="420"> |

### What each part does

| Part | What it is for |
| --- | --- |
| **First-time setup** | Noel, Fidel's guide, asks for your language, level, reasons for learning, daily goal and theme. A short tour follows. |
| **Home** | Today's word goal, your streak, the lesson to continue, a quiz when words are due, the word of the day and recent activity. |
| **Learn** | The learning path. Lessons are grouped by level and topic, and each one unlocks after the one before it. |
| **Review** | A quiz of words that are due and practice for words you missed. The website also has a flashcard deck and sentence building here. |
| **Dictionary** | Search all available words, filter by topic, listen, and save favorites. |
| **Fidel Quest** | Five short conversations in a village: a guide, a café, a neighbor, a market and a family visit. |
| **Leaderboard** | Words learned this week or in total. You can change the name others see, or hide yourself. |
| **Profile and Settings** | Your progress and study calendar, plus language, goal, reminders, sound, theme and account deletion. |
| **Notifications** | Recent reminders. The Android app can also ring a full-screen study alarm. |

Buttons and menus are in English for now. Settings has an "Interface preference", which saves a choice but does not translate the app yet. The level you choose during setup is saved too, but it does not change which lessons you get.

## How learning works

| 1. Meet the word | 2. Pick the answer | 3. Match the pairs |
| :---: | :---: | :---: |
| <img src="docs/images/phone-card.webp" alt="A flashcard for the word arraba, meaning tongue" width="220"> | <img src="docs/images/phone-question.webp" alt="A question asking which word means tooth" width="220"> | <img src="docs/images/phone-matching.webp" alt="Five words to match with five meanings" width="220"> |

1. **Meet the words.** A session starts with flashcards: the word, its sound and its meanings.
2. **Practise them.** Questions mix choosing the right word, listening and matching pairs. If you know every word in a prepared sentence, you may also be asked to build it.
3. **Pass the round.** You need 70% to pass. Below that, you retry the words you missed. The retry is practice only, so a missed word still counts as missed.
4. **Finish the topic.** A lesson is complete once you have practised all of its words. A long lesson takes several sessions.
5. **See the words again.** A learned word comes back after 3 days. Each time you remember it, the wait grows: 14, 30, 90, 180, then 365 days. If you miss it, it comes back the next day.

```mermaid
flowchart LR
    A[Flashcards] --> B[Practice]
    B --> C{70% correct?}
    C -- No --> D[Retry missed words]
    D --> E[Results]
    C -- Yes --> E
    E --> F[Wait 3 days or more]
    F --> G[Quiz]
    G -- Remembered --> H[Longer wait]
    G -- Missed --> I[Back tomorrow]
    H --> G
    I --> G
```

A few rules behind the numbers:

- **Daily goal:** 5, 10, 15 or 20 *new words*, not minutes. A word counts once, on the day you first get it right.
- **Streak:** the days in a row you answered at least one question, by the clock where you live. Today does not break the streak until it is over.
- **Saving:** each answer is saved as you go, so you can stop and continue later. Fidel needs an internet connection to load lessons and save progress.
- **Languages stay separate:** your progress in Amharic does not mix with your progress in Afaan Oromoo.

## How a word gets into Fidel

Learners only see words that a person has approved.

```mermaid
flowchart LR
    A[Word list in a CSV file] --> B[Imported as a draft]
    B --> C[Addis AI creates a recording]
    C --> D{A person listens}
    D -- Approve --> E[Word and sound go live]
    D -- Reject --> C
    E --> F[Lessons and Dictionary]
```

1. A word list is imported with its English and Amharic meanings. New words start as drafts.
2. [Addis AI](https://docs.addisassistant.com/docs/capabilities/text-to-speech) generates a voice recording for each word.
3. A reviewer listens, then approves, rejects, trims or regenerates it.
4. Approving a recording also publishes its word. Lessons are built from published words, grouped by level and topic.

Sentences follow the same steps. A learner sees one only after learning every word in it.

The review happens on a private page of the website or in **Fidel Admin**, a separate Android app for the team.

<img src="docs/images/admin-review.webp" alt="The audio review page, with recordings waiting for approval" width="720">

## How the pieces fit together

```mermaid
flowchart TB
    W[Website<br/>apps/web] --> API
    M[Android app<br/>apps/mobile] --> API
    X[Fidel Admin<br/>apps/admin] --> API
    API[Server<br/>apps/api] --> DB[(Database<br/>words and progress)]
    API --> S[(Audio storage)]
    API --> T[Addis AI<br/>makes voices]
    W -.-> C[Clerk<br/>sign-in]
    M -.-> C
    API -.-> C
```

There are three apps and one server. The apps are what people see. The server keeps the words and everyone's progress, and decides whether an answer is right. The apps never touch the database directly; they always ask the server.

**For example, when you answer a question:**

1. The app shows you the result right away and sends the answer to the server.
2. The server checks your sign-in, to be sure the request really comes from you.
3. It scores the answer and saves it to the database under your account.
4. Home, Review and the leaderboard use that saved answer the next time they load.

| Part | Built with |
| --- | --- |
| Website | React, TanStack Start, Tailwind CSS |
| Phone apps | React Native with Expo |
| Server | Python with FastAPI |
| Database | PostgreSQL |
| Sign-in | Clerk |
| Voices | Addis AI |

The website runs on Vercel, the server on Render and the database on Neon.

## Where everything lives

```text
Fidel
├── apps
│   ├── web          The website
│   ├── mobile       The Android app
│   ├── admin        Fidel Admin, for the team
│   └── api          The server
├── docs             Guides, and the pictures on this page
├── AGENTS.md        Rules for AI coding assistants
└── .github          The scheduled job that sends web reminders
```

### The website: `apps/web`

| Folder | What is inside |
| --- | --- |
| `src/routes` | One file per page. Pages for signed-in learners are in `_app`. |
| `src/components` | The parts pages are made of, grouped by feature, such as `homepage-ui`, `learn-ui` and `quest-ui`. |
| `src/lib` | Shared rules, such as the pass mark and the languages. `lib/api` holds every request to the server. |
| `src/hooks` | Loads and refreshes data for the components. |
| `src/i18n` | The website's languages. `am.ts` is the Amharic text, `clerk-am.ts` is the sign-in form in Amharic, and `translate.ts` picks the language. |
| `public` | Images, icons and the characters. |
| `tests` | Automated tests, and preview pages with sample data. |

**Adding text to a page.** Write it as `t("English text")`, or `tn(count, "{count} word", "{count} words")` for a number, and add its Amharic to `src/i18n/am.ts`. A test fails if a line is missing. Text without Amharic shows in English. Files the phone app also uses, such as most of `src/lib`, stay in English, and the website translates them when it shows them.

### The Android app: `apps/mobile`

`src` has one folder per feature, such as `home`, `lesson`, `review`, `quest` and `alarms`. The [mobile guide](apps/mobile/README.md) describes each one.

The app reuses the website's lesson rules and server requests from `apps/web/src/lib`. **A change there can affect both the website and the phone app.**

### The server: `apps/api`

| Folder | What is inside |
| --- | --- |
| `app/api/v1/endpoints` | What the apps can ask for, one file per feature: `progress.py`, `reviews.py`, `quests.py` and so on. |
| `app/services` | The bigger jobs: review timing, voices, storage, Quest stories and reminders. |
| `app/schemas` | The shape of the data going in and out. |
| `app/core` | Settings and sign-in checks. |
| `alembic/versions` | Every change ever made to the database's structure, in order. |
| `data` | Word and sentence lists as CSV files. |
| `scripts` | Import words and sentences, and generate audio. |
| `tests` | Automated tests. |

<details>
<summary><strong>What the database stores</strong></summary>

| Group | Tables |
| --- | --- |
| Words and sound | `words`, `word_translations`, `audio_recordings`, `generation_batches` |
| People | `users`, `user_preferences`, `leaderboard_profiles` |
| Lessons | `lesson_attempts`, `answer_attempts`, `user_words` |
| Reviews | `review_sessions`, `review_answers` |
| Sentences | `sentence_exercises`, `sentence_attempts` |
| Quest | `quest_progress` |
| Web reminders | `push_subscriptions`, `notification_deliveries` |
| Feedback | `feedback_submissions` |

`user_words` holds what each learner knows. Each row is one learner and one word: how often they have seen it, how often they got it right, and whether it is learned or needs review.

</details>

### I want to change…

| To change | Look in |
| --- | --- |
| Words or sentences | `apps/api/data`, then import and approve them |
| Quest conversations | `apps/api/app/services/quest_definitions.py` |
| How long before a word comes back | `apps/api/app/services/spaced_repetition.py` |
| The 70% pass mark | `apps/web/src/lib/pass-mark.ts` (website and phone) |
| The order of lessons | `apps/api/app/services/lesson_order.py` |
| Which exercises a lesson uses | `apps/web/src/components/learn-ui/lesson/exercise-plan.ts` |
| The characters | `apps/web/src/lib/character-cast.ts` |
| The website's front page | `apps/web/src/components/landing-ui` |
| The website's Amharic | `apps/web/src/i18n/am.ts`. Each line has the English, then the Amharic. |
| Website colors | `apps/web/src/styles.css` and the `.css` file beside each feature |
| Phone colors and buttons | `apps/mobile/src/ui.tsx` |
| The Android version on the download page | `apps/web/src/lib/android-release.ts` and `apps/web/public/android/latest.json` |

## Run it on your computer

You need [pnpm](https://pnpm.io) 10 or newer, [uv](https://docs.astral.sh/uv/) 0.11 or newer, a PostgreSQL database and a free [Clerk](https://clerk.com) account.

**1. Install everything**

```bash
pnpm install
cd apps/api && uv sync && cd ../..
```

**2. Create your settings files**

```bash
cp apps/web/.env.example apps/web/.env
cp apps/api/.env.example apps/api/.env
```

Fill them in using [Setup details](docs/setup.md). Git ignores both files, so they stay on your computer. Never put a secret in `apps/web/.env`, because everything in it is visible to visitors.

**3. Prepare a new, empty database**

```bash
cd apps/api
uv run alembic upgrade head
uv run python scripts/import_vocabulary.py
```

> [!WARNING]
> Check that `DATABASE_URL` points to your own test database first, never the live one. The imported words are drafts, so lessons stay empty until recordings are approved.

**4. Start the server and the website**, each in its own terminal

```bash
# Terminal 1, from apps/api
uv run fastapi dev main.py

# Terminal 2, from the main folder
pnpm dev
```

Open <http://localhost:3000>. The server's own list of everything it can do is at <http://127.0.0.1:8000/docs>.

For the phone apps, follow the [mobile guide](apps/mobile/README.md) or the [admin guide](apps/admin/README.md).

## Checks and going live

Run these from the main folder before sharing a change:

```bash
pnpm typecheck
pnpm lint
pnpm build
node --test apps/web/tests/*.test.mjs
pnpm --filter @fidel/mobile typecheck
pnpm --filter @fidel/mobile test
pnpm --filter @fidel/admin typecheck
pnpm --filter @fidel/admin test
cd apps/api && uv run pytest
```

- **Order:** if a change needs a new database structure, update the database first, then the server, then the website. The [testing guide](apps/TESTING.md) has the full steps.
- **Android:** small fixes can be sent straight to installed apps. A change to the native Android parts needs a new version that people download. See [Release builds](apps/mobile/README.md#release-builds).

House rules for the code:

- Use pnpm for JavaScript and uv for Python. Do not add `package-lock.json`, `yarn.lock` or `requirements.txt`.
- On the website, every server request goes through `apps/web/src/lib/api.ts`. Never write a server address inside a component.
- `#/` and `@/` in website imports both mean `apps/web/src/`.
- Admin pages use their own key, separate from learner accounts.

## Words used on this page

| Word | Meaning |
| --- | --- |
| **Server** or **API** | The program the apps ask for words and progress. It runs in the cloud. |
| **Database** | Where words, accounts and progress are stored. |
| **Component** | A reusable piece of a screen, such as a button or a card. |
| **Migration** | A step that changes the database's structure. |
| **Environment variable** | A setting kept outside the code, such as a password or an address. |
| **CSV** | A simple spreadsheet file. |
| **Pull request** | A proposed change to the code, to look over before it is added. |

## More guides

| Guide | What it covers |
| --- | --- |
| [Setup details](docs/setup.md) | Sign-in setup and every setting |
| [Mobile guide](apps/mobile/README.md) | The Android app's folders, builds and updates |
| [Admin guide](apps/admin/README.md) | Fidel Admin's screens and builds |
| [Testing guide](apps/TESTING.md) | Testing by hand and deployment order |
| [Review timing](apps/api/SPACED-REPETITION.md) | How quizzes choose words |
| [Matching practice](apps/api/MATCHING-PRACTICE.md) | How the matching rounds work |
| [Fidel Quest](docs/fidel-quest.md) | How conversations unlock and save |
| [Writing sentences](apps/api/data/sentences/README.md) | The sentence file format |
| [Web reminders](docs/notifications.md) | How website reminders are sent |
| [Usage statistics](docs/posthog.md) | What is counted, and what is not |
| [Tigrinya rollout](docs/tigrinya-rollout.md) | How the Tigrinya course was added |
| [Performance baseline](docs/performance-baseline.md) | Speed measurements |
