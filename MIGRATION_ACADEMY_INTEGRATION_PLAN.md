# MIGRATION — Academy / Resources / Tours / Journal-Learning / Music / Devices

Production integration of the Claude Design prototype (`DPM - Calendar (2).zip`) into the
real app (`dpm-calendar`). Backend stays the source of truth. No fake data, no seeded
progress, no business localStorage, full FR/EN, responsive, tested before ship.

> Analyzed on 2026-07-14. Source: `C:\tmp\dpm-cal-design` (extracted zip). Target repo: this repo.

---

## 0. Target-repo reality (what we build ON)

- **Stack**: Next.js 14 App Router · tRPC (`src/infrastructure/api/root.ts`, `createTRPCRouter`)
  · Prisma (`prisma/schema.prisma`, scripts `db:generate/push/migrate`) · NextAuth
  (`@auth/prisma-adapter`) · **next-intl** (`src/i18n/config.ts` + `request.ts`, `messages/`).
- **Architecture**: feature-based — `src/features/<domain>/{server/*.router.ts, components/, hooks/}`.
  Dashboard routes: `src/app/(dashboard)/<route>/page.tsx`.
- **Existing Prisma models we REUSE**: `User`, `UserPreferences`, `Task`, `Event`, `Calendar`,
  `Habit`/`HabitLog`, `Goal`/`GoalProgress`, `FocusSession`, `EnergyLog`, **`JournalEntry`**,
  `Rule`/`RuleExecution` (automations), `ExternalIntegration`/`ExternalItem`/`IntegrationSyncRun`
  (devices/wearables), `CalendarAccount`/`SyncConflict` (sync), `Notification*`, `Space*`.
- **Existing tRPC routers we REUSE**: `journal`, `habit`, `goal`, `task`, `event`, `focusSession`,
  `energy`, `integration`, `sync`, `rule`, `notification`, `privacy`, `user`, `dashboard`,
  `spaces`, `notes`, `recap`, `chronotype`, `emotionalMemory`.
- **Existing routes we REUSE / enhance**: `resources` (292 lines, exists), `integrations`
  (devices), `settings`, `sync`, `onboarding`, `home`, all feature pages.
- **NOT present (the real gaps)**: Academy (models + router + page + coach), Music (prefs + router
  + section), `LearningEvent` emission, backend-persisted tour completion.

---

## 1. Inventaire des fonctionnalités du zip

| Prototype file | Feature | Notes |
|---|---|---|
| `academy-store.jsx` (612) | Curriculum (10 paths, 3 levels, **22 modules**), badges (10), XP (40/70/110 per level), Leah recommendation, transcript derivation, **validation engine** | Uses `localStorage("dpm-academy-v1")`, `window.__dpmAcademy`, **counter-diff validation**, **seeded fake progress** — all to be REPLACED |
| `academy-modal.jsx` (604) | Module modal: tabs Video / Summary / Transcript / Steps / Action + comprehension question | Tabs & UX kept; data from backend |
| `pages-academy.jsx` (622) | Academy page: next-best-action, mastery/level/XP, paths, module catalogue (filterable), badges, linked resources | Re-laid-out per §2 UX |
| `academy-coach.jsx` (183) | Contextual "Learn this feature" coach on pages + achievement toasts | Port as a client provider |
| `resources.jsx` (319) | Resource Center: search, per-feature guides, FAQ, video/placeholder | Merge into existing `/resources` |
| `tour.jsx` (734) + `tour-catalog.jsx` (241) | Guided tours (overview + per-module), spotlight overlay | Persist completion to backend |
| `journal-store.jsx` (759), `pages-journal.jsx` (602), `journal-modal.jsx` (785) | Journal (quick/morning/evening/weekly), mood/energy, media, links, prompts, reminders | **Backend already exists** (`JournalEntry`, `journal.router`); reconcile + wire Academy |
| `music.jsx` (203), `music-ui.jsx` (508) | Focus Music: providers (Spotify/Apple/YouTube), playlists, focus scoring, now-playing vignette, start-with-session, mute-on-break | UI + **preferences only** unless OAuth configured (honest limitations) |
| `devices.jsx` (688) | Devices/Wearables integration UI | Maps to existing `ExternalIntegration` + `/integrations` |
| `onboarding.jsx` (965) | Onboarding (role/goals/rhythm/calendar/habits/prefs) | Reconcile with existing `/onboarding` |
| `i18n.jsx` (381), `i18n-runtime.jsx` (1819) | FR/EN strings | Port keys into next-intl `messages/{fr,en}.json` |
| `uploads/DESIGN_SYSTEM.md`, `STRUCTURE.md`, `WIREFRAMES.md` | Design tokens, structure, wireframes | Design source of truth |
| `assets/logo-dark.png`, `uploads/logo-full-new.png` | Brand | Place in `public/` |

**Academy curriculum (authored content to seed into `AcademyModule` — NOT user progress):**
22 modules across paths tasks/calendar/habits/goals/journal/leah/planning/automations/collaboration/settings,
levels beginner(7)/intermediate(7)/advanced(8), each with title/blurb/summary/steps/question/badge?/durationMinutes,
and an `action` = `{ kind: "store"|"soft"|"leah", verb, route, label }`. This authored curriculum is
**reference content**, seeded server-side; it is NOT user data.

---

## 2. DPM Academy — UX (target layout)

Page `/academy` (mobile = vertical flow, not a dense grid):
1. **Next best action** — recommended module + Leah reason + duration + XP + "Start" CTA.
2. **Compact progress** — mastery %, level, XP, modules completed, learning streak.
3. **Paths** — Tasks, Calendar, Habits, Goals, Journal, Leah AI, Planning, Automations,
   Collaboration, Sync, Music, Devices, Settings/Privacy (13 rails; Music/Devices/Sync/Privacy
   added vs prototype's 10).
4. **Filterable module catalogue** (by path / level / status).
5. **Recent badges.**
6. **Linked resources** (deep-link to `/resources`).

Rules: never blocked by video (learn via video/transcript/summary/steps); **reward comes from the
real action**; each feature page gets a small "Learn this feature" CTA (coach); soft/fast animations;
no invented mascotte (reserve a clean slot only if an asset exists).

---

## 3. Mapping prototype → repo réel

| Prototype construct | Real-repo target |
|---|---|
| `window.__dpmAcademy` + `localStorage("dpm-academy-v1")` | ❌ removed → `academy` tRPC router + Prisma (`UserAcademyProgress`, `UserBadge`) |
| `academyCounts()` + `verbSatisfied()` counter diff | ❌ removed → **`LearningEvent` log** emitted by real mutations; Academy matches events to `requiredActionType` |
| `academyInit()` seed (2 modules done, streak, badge) | ❌ removed → every user starts at 0 |
| `ACADEMY_MODULES` / `ACADEMY_PATHS` / `ACADEMY_LEVELS` / `ACADEMY_BADGES` | ✅ ported as **seed data** → `prisma/seed/academy.ts` → `AcademyModule` rows (+ i18n keys) |
| `buildTranscript()` derivation | Kept as server/client util OR stored as `AcademyLessonAsset(type=TRANSCRIPT)` when a real script exists; otherwise derived + labelled "auto-generated" |
| `useAcademy()` hook | New client hook over tRPC `academy.*` queries/mutations |
| `academy-coach.jsx` | `AcademyCoachProvider` (client) reading `academy.getRecommendations` + contextual CTA per route |
| Journal `window.__dpmJournal*` | Existing `journal.router` (JournalEntry) — reconcile prototype fields |
| Devices `devices.jsx` | Existing `integration.router` + `ExternalIntegration` |
| Music `window.__dpmMusic*` + localStorage | `UserPreferences.music` JSON (or `MusicPreference` model) via `music` router |
| Tours `localStorage` completion | `LearningEvent(type="tour.completed")` + `UserPreferences.toursSeen` |

---

## 4. Backend — models to CREATE (Prisma)

New models (respect existing `@@map`, `userId` FK, `updatedAt`, and RLS-equivalent = every query
scoped by `ctx.session.user.id`). Enums in `SCREAMING_SNAKE`.

```prisma
model AcademyModule {
  id              String   @id @default(cuid())
  slug            String   @unique
  path            String            // domain: tasks|calendar|habits|goals|journal|leah|planning|automations|collaboration|sync|music|devices|settings
  level           AcademyLevel
  titleKey        String            // next-intl key
  summaryKey      String
  durationMinutes Int
  xp              Int
  badgeId         String?
  requiredActionType String?        // e.g. "task.created" | null (soft/leah)
  actionRoute     String?
  order           Int
  isActive        Boolean  @default(true)
  assets          AcademyLessonAsset[]
  progress        UserAcademyProgress[]
}
enum AcademyLevel { BEGINNER INTERMEDIATE ADVANCED }

model AcademyLessonAsset {
  id              String   @id @default(cuid())
  moduleId        String
  module          AcademyModule @relation(fields: [moduleId], references: [id], onDelete: Cascade)
  type            AcademyAssetType  // VIDEO | TRANSCRIPT | GUIDE | CHECKLIST
  locale          String            // "fr" | "en"
  url             String?
  content         String?  @db.Text
  durationSeconds Int?
  metadata        Json?
  @@index([moduleId, locale])
}
enum AcademyAssetType { VIDEO TRANSCRIPT GUIDE CHECKLIST }

model UserAcademyProgress {
  id                  String   @id @default(cuid())
  userId              String
  user                User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  moduleId            String
  module              AcademyModule @relation(fields: [moduleId], references: [id], onDelete: Cascade)
  status              AcademyStatus @default(NOT_STARTED)
  videoSeenAt         DateTime?
  transcriptReadAt    DateTime?
  checklistCompletedAt DateTime?
  questionAnsweredAt  DateTime?
  completedAt         DateTime?
  xpAwarded           Int      @default(0)
  updatedAt           DateTime @updatedAt
  @@unique([userId, moduleId])
}
enum AcademyStatus { NOT_STARTED IN_PROGRESS ACTION_REQUIRED COMPLETED }

model UserBadge {
  id            String   @id @default(cuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  badgeId       String
  earnedAt      DateTime @default(now())
  sourceModuleId String?
  @@unique([userId, badgeId])
}

model LearningEvent {
  id          String   @id @default(cuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  type        String            // task.created, habit.checked, journal.weekly_review_created, tour.completed, device.connected, music.connected...
  entityType  String?
  entityId    String?
  moduleId    String?
  metadata    Json?
  createdAt   DateTime @default(now())
  @@index([userId, type, createdAt])
}

model ActionValidation {
  id                 String   @id @default(cuid())
  userId             String
  user               User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  moduleId           String
  requiredActionType String
  status             ValidationStatus @default(PENDING)
  validatedByEventId String?
  createdAt          DateTime @default(now())
  validatedAt        DateTime?
  @@index([userId, moduleId])
}
enum ValidationStatus { PENDING VALIDATED }
```

Add relations on `User` (`academyProgress`, `badges`, `learningEvents`, `actionValidations`).
Music: start with `UserPreferences.music Json?` (provider, connected, selectedPlaylistId,
showVignette, startWithSession, muteOnBreak, volume). Promote to a `MusicPreference` model only if
we add real OAuth tokens later.

### Validation = event log (NOT counter diff)
Real mutations emit a `LearningEvent` via a small `emitLearningEvent(ctx, type, {...})` helper
called inside existing routers:
`task.created`, `task.completed`, `habit.created`, `habit.checked`, `goal.created`, `goal.linked`,
`calendar.event_created`, `journal.quick_created`, `journal.morning_created`,
`journal.evening_created`, `journal.weekly_review_created`, `automation.created`, `sync.connected`,
`resource.completed`, `tour.completed`, `device.connected`, `music.connected`.
`academy.validateAction` (and a post-mutation hook) checks whether an armed module's
`requiredActionType` has a matching `LearningEvent` **after** the module was armed → marks
`COMPLETED`, awards XP + badge idempotently. No `count > baseline` heuristic.

---

## 5. Backend — tRPC API to CREATE (`src/features/academy/server/academy.router.ts`)

- `academy.listModules` (query) — modules + this user's progress (joined), scoped to `ctx.user`.
- `academy.getProgress` — mastery %, level, XP, streak (from `LearningEvent` active-days), counts.
- `academy.startModule(moduleId)` — upsert progress → `IN_PROGRESS`.
- `academy.markVideoSeen / markTranscriptRead / completeChecklistStep / answerQuestion` — facet stamps.
- `academy.armAction(moduleId)` — creates `ActionValidation(PENDING)` with `createdAt` baseline.
- `academy.validateAction(moduleId)` — checks for a matching `LearningEvent` after arm; completes.
- `academy.getRecommendations` — Leah's next-best-module from real store state (goals/tasks/journal…).
- `academy.getBadges` — earned + catalogue.
- `academy.logLearningEvent(type, meta)` — for soft/leah/tour/resource/music/device signals.

Register in `root.ts` as `academy: academyRouter`. Music: `music: musicRouter`
(`getPreferences`, `setPreferences`, `connectProvider` stub with honest capability flags).
Tours: reuse `academy.logLearningEvent("tour.completed", {tourId})` + a `resources`/`tour` completion
read from `UserPreferences`.

---

## 6. Routes / pages

| Route | Action |
|---|---|
| `/academy` | **CREATE** `src/app/(dashboard)/academy/page.tsx` + feature components |
| `/resources` | **MODIFY** — merge prototype Resource Center (search, guides, FAQ, deep-links, replay tour), persist "resource.completed" |
| `/settings` (Music section) or `/settings/music` | **CREATE** Focus Music preferences UI |
| `/integrations` | **MODIFY** — port devices/wearables UI onto `ExternalIntegration` |
| `/journal` (or wherever journal lives) | **MODIFY** — add "Learn a good evening review" CTA (coach), wire Academy validations |
| Feature pages (tasks/habits/goals/calendar/…) | **MODIFY** — add contextual "Learn this feature" coach button + guided-tour trigger |
| Nav | **MODIFY** — add Academy entry (+ badge for next-best-action) |

---

## 7. Composants à porter (design-faithful, TSX + next-intl + Tailwind tokens)

`AcademyPage`, `AcademyModuleModal` (tabs Video/Summary/Transcript/Steps/Action), `AcademyPathRail`,
`AcademyProgressHeader`, `AcademyBadgeShelf`, `AcademyCatalogue`, `AcademyCoachProvider` +
`LearnThisFeatureButton`, `ResourceCenter` (search/guides/FAQ), `GuidedTour` (spotlight overlay) +
`TourCatalog`, `FocusMusicPanel` + `NowPlayingVignette`, `DevicesPanel`. Reuse the repo's existing
design-system components (buttons/cards/badges/switch) — do not fork a parallel UI kit.

---

## 8. Ce qui reste UI-only (et pourquoi)

- **Academy videos**: no real video assets shipped → show "Vidéo à venir / Guide texte disponible";
  `AcademyLessonAsset(VIDEO)` schema ready for real URLs later. Transcript is derived + labelled.
- **Music playback/OAuth**: no Spotify/Apple/YouTube OAuth configured in this repo → **no simulated
  connection**. UI saves preferences (real) and shows honest capability notes (Spotify: playback/
  scoring if API configured; Apple: limited; YouTube: limited/unavailable). `music.connected` event
  only fires on a real connection.
- **Wearables live streaming**: `ExternalIntegration` stores connection + honest "connected" state;
  live biometric streaming stays out unless a provider is wired.

Everything else (progress, XP, badges, validations, tours, resource completion, journal, music prefs)
is **real + persisted**.

---

## 9. Risques

- **Double journal model** — prototype journal vs existing `JournalEntry`. Mitigation: reconcile to
  the existing model; map prototype `type` (quick/morning/evening/weekly) to backend enum; no new table.
- **Emitting events in many routers** — risk of drift. Mitigation: one `emitLearningEvent` helper,
  called at the single write path per mutation; unit-tested.
- **Seeded fake progress leaking** — explicitly removed; add a test asserting a fresh user has 0 XP / 0 badges.
- **i18n gaps** — 22 modules × strings. Mitigation: keys in `messages/{fr,en}.json`, a test that every
  module key resolves in both locales.
- **Idempotent rewards** — completing the same module twice must not double-award. Mitigation:
  `@@unique([userId, moduleId])` + `@@unique([userId, badgeId])` + guarded upserts.
- **Perf** — `listModules` join. Mitigation: single query with `include`, indexed.
- **Scope creep** — Music OAuth / video production are out of scope; flagged UI-only.

---

## 10. Checklist de validation (avant livraison de chaque incrément)

- [ ] `pnpm db:generate` + migration applies cleanly; `prisma migrate` reversible.
- [ ] Fresh user: 0 XP, 0 badges, all modules `NOT_STARTED` (test).
- [ ] Creating a real task after arming `task-create` → module `COMPLETED`, badge `task-starter`,
      XP awarded once (integration test via `LearningEvent`).
- [ ] Re-running the same action does not double-award (idempotency test).
- [ ] Every `AcademyModule` title/summary key resolves in FR and EN (test).
- [ ] No `localStorage` business writes (only UI prefs); grep clean.
- [ ] Responsive: `/academy` verifies desktop grid + mobile vertical flow (manual + a11y check).
- [ ] Tour completion persists (reload keeps it); resource completion persists.
- [ ] Music preferences persist; no simulated OAuth "connected" without a real token.
- [ ] `pnpm lint` + `pnpm test` (router unit tests) + targeted e2e green.
- [ ] tRPC types compile; `academy`/`music` registered in `root.ts`.

---

## 11. Ordre d'exécution — incréments validés

1. **Backend foundation** — Prisma models (Academy* + LearningEvent + ActionValidation + `UserPreferences.music`), migration, `User` relations. Seed `AcademyModule` from the prototype curriculum (+ i18n keys). Tests: schema + seed + fresh-user-zero.
2. **`emitLearningEvent` + wiring** — helper + emit in task/habit/goal/event/journal/rule/sync/integration mutations. Router tests per event type.
3. **`academy` router** — list/getProgress/start/markVideoSeen/markTranscriptRead/completeChecklistStep/answerQuestion/armAction/validateAction/getRecommendations/getBadges/logLearningEvent. Unit tests incl. idempotency + arm→event→complete.
4. **Academy UI** — `/academy` page + module modal (tabs) + progress header + paths + catalogue + badges, design-faithful, FR/EN, responsive. Wire to router. Remove all prototype localStorage/window/seed.
5. **Coach + contextual help** — `AcademyCoachProvider` + "Learn this feature" CTA on feature pages; achievement toasts.
6. **Resources + Tours** — merge Resource Center into `/resources`; guided tours (overview + per-module) with backend-persisted completion + replay from feature pages.
7. **Journal ↔ Academy** — reconcile journal to existing backend; add journal learning modules validations + "Learn a good evening review" CTA; Leah review recommendation.
8. **Focus Music** — preferences (real, persisted) + UI in Focus/Settings; honest provider limitations; `music.connected` only on real connection.
9. **Devices/Wearables** — port devices UI onto `ExternalIntegration`; honest connection state.
10. **i18n sweep + responsive + test pass** — full FR/EN parity, mobile/tablet/desktop, lint + unit + e2e; final validation checklist.

Each increment: build + typecheck + tests + manual check, then commit. No increment ships with fake
data, seeded progress, or business localStorage.
