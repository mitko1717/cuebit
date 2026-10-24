# Cuebit — handoff (2026-10-24)

Self-contained context for the next chat. Read fully before doing anything. Supersedes any earlier handoff.

---

## 0. How to work with me (mandatory)

- **Push less** (Railway bills RAM; every push redeploys and old/new containers overlap): commit locally after each step, push once per finished feature or when a device test needs a deploy. Watch paths are set per service (docs/tools commits don't deploy).
- **Security**: follow the `security-hygiene` skill (installing skills/plugins/MCP/npm, secrets, monthly check, incident checklist). Never install third-party agent skills without reading them; rotate any secret that appears in chat.

### Communication
- Reply **briefly, in Ukrainian**. Code and docs comments in English. My messages are often voice-dictated (typos, mixed languages).
- Do **only what I asked**. Don't create files, scripts or features I didn't ask for. If something goes beyond the task, flag it in one line instead of doing it.
- I run **all** commands myself (Mac, zsh) and paste output or screenshots back. You can't see my machine or the code.
- **One question at a time**, with options and a clear recommendation. If I answer «го далі» / «давай» / «go», take the recommended option and say so in one line.
- Work in **steps**: one step → my confirmation (output / screenshot) → next step.
- When I say «push» / «commit», give a ready block: `git add -A && git commit -m "..." && git push` (conventional commits).
- I care about: performance, caching everything possible, **no N+1**, clean architecture (SOLID, layers), and a polished UI.
- When a fact about a third-party platform matters (TikTok, Instagram, YouTube, Telegram, ElevenLabs…), search for it
  and say how sure you are; I prefer «не знаю напевно» over a confident guess.

---

## 1. How to work with dm

**Language and tone**
- Reply **briefly, in Ukrainian**. Code, code comments, commit messages and docs are in **English**.
- Messages are often voice-dictated (typos, mixed UA/RU/EN) — read for intent.
- dm gets annoyed by long answers, unverified facts and "maybe" links. When he says "пиши все одразу", give the
  complete list of actions in one message, not one step at a time.

**Scope**
- Do **only what was asked**. No unrequested files, scripts or features; mention extras in one line and ask.
- One question at a time, options A/B/C with a clear recommendation. "давай" / "го" / "так" / a letter = take it.
- "що далі?" → short A/B/C/D list with a recommendation.

**Facts and links — the main lesson of this session**
- **Never give a URL you have not verified.** Earlier I gave Search Console URL-inspection deep links
  (`search-console/inspect?resource_id=…&id=…`) as "known format" — they returned 404 and dm was rightly angry.
  If a link can't be checked (auth-only pages), say so plainly and give only links confirmed to work.
- Verified working Search Console links:
  - Overview: `https://search.google.com/search-console?resource_id=sc-domain%3Apdr-testy.com.ua`
  - Pages (indexing): `https://search.google.com/search-console/index?resource_id=sc-domain%3Apdr-testy.com.ua`
  - Performance: `https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Apdr-testy.com.ua`
- Unverified (not confirmed by dm opening them): `railway.com/account/usage`, `railway.com/account/tokens`,
  R2 `dash.cloudflare.com/?to=/:account/r2/overview`, GitHub/Google security pages added to item #9/#8.
- Third-party facts (Telegram, Google, Railway, Cloudflare): search, say how sure you are; "не знаю напевно" is fine.

**Terminal / repo workflow**
- dm runs commands himself on a Mac (M1, zsh). Commands come as ready blocks starting with `cd <abs path>`.
- In this session the Mac was also linked to the chat (device shell + file sync): I edited files in
  `/Users/mac17/Documents/cuebit` directly and ran tests in a cloud sandbox with a local Postgres.
  **Deleting files on the Mac needs explicit permission**; otherwise give dm a `git rm` in the commit command.
- Commit format: `git add -A && git commit -m "<conventional commit>" && git push` — but **push rarely** (see §0).
- Before any commit: typecheck + tests + build, read the typecheck output.
- Migrations: generate only (`npm run migration:generate -- src/database/migrations/<Name>`), they run
  automatically on app start (`migrationsRun: true`). Never run against production by hand.

**Code style (dm's explicit preferences — he reformatted code to show it)**
- A single-statement `if` without `else` is one line without braces: `if (!x) return null;`
- A one-line guard sits **directly under** the declaration it checks (no blank line):
  ```ts
  const match = RE.exec(text);
  if (!match) return null;

  const value = Number(match[1]);
  ```
- At function-body level: blank line before the final `return` (unless it's the only statement).
- Inside nested blocks (`if`/`case`/`catch` bodies): **no** blank line before `return`, unless it follows a one-line `if`.
- Blank lines between logical groups; no dense one-liners — named variables / small helpers. Strict TS, no `any`.
- Multi-line parameter lists collapse to one line when ≤ 120 chars.
- No business logic in bot handlers/controllers.
- A formatter script implementing these rules (TypeScript AST) was used:
  `/tmp/claude-0/-home-claude/1d8d0eca-d9dd-5e30-a593-5d12212c6045/scratchpad/fmt.cjs` (cloud sandbox — will be gone;
  rules above are the source of truth).

**Bot usage gotcha**
- Telegram commands pasted as a **code block** arrive without a `bot_command` entity → the bot answers
  "I didn't get that". dm must paste as plain text. Proposed fix (not done, dm didn't answer): middleware that treats
  text starting with `/command` as a command even without the entity.

**Things dm explicitly does not want**
- Any third-party AI API inside the bot. `/prompt` only generates a markdown file; it calls nothing.
- Unrequested scripts/files.
- Redis "for the sake of it" — decided not needed now (see §6).

---

## 2. What Cuebit is (idea)

Personal-turned-public Telegram reminder bot for running side projects: **@cuebit_bot**
(https://t.me/cuebit_bot). Repo: **github.com/mitko1717/cuebit** (private). Local: `/Users/mac17/Documents/cuebit`.

- Projects have a **context** (detailed markdown stored in DB: product, metrics + baselines, growth channels,
  routines, costs, dates, links). Context is the basis for reminders.
- Best way to fill it: `/prompt <slug>` → bot sends `prompt-<slug>.md` (what context must contain, how to write
  good reminders, exact JSON schema, current context + items) → dm gives it to the AI agent that built the project →
  agent returns `cuebit-<slug>.json` → dm sends it to the bot captioned `/import`. Manual: `/context`, `/add`.
- Items: `reminder`, `task` (one follow-up next morning if not done), `review`, `checklist`, `todo` (undated),
  `check` (http/rss/telegram_webhook/sql; alerts once per incident + "recovered"), `digest` (morning plan).
- Buttons: done / snooze / tomorrow / problem; checks: on it / mute. Reply to a notification = note (`/history`).
- No spam: a new daily run marks the previous unfinished one as missed; tasks escalate at most once.
- Multi-user with open registration (`REGISTRATION_OPEN=true`), per-user timezone, language, hours.
- Languages: Ukrainian + English. Detected at registration from Telegram `language_code`
  (`uk` or `ru` → Ukrainian, else English); `/lang` switches (also sets the per-chat command menu).

---

## 3. Architecture

NestJS 11 · TypeORM 0.3 + Postgres · grammY (long polling) · `@nestjs/schedule` · luxon · cron-parser · Jest.

```
src/
  main.ts, app.module.ts            HTTP (/health) + modules
  config/app.config.ts              env → typed config (registerAs)
  database/                         data-source (CLI), migrations (Init, UserLanguage), seed.ts
  entities/                         User, Project, Item, Occurrence, types
  i18n/                             uk.ts (reference, defines Messages type), en.ts, i18n.ts (messages(), langFromTelegram)
  common/                           schedule.ts (parser), render.ts (text/keyboards), user-error.ts (UserError(translate))
  users/ projects/ items/           domain services; items/transfer.service = import/export; item-form = /add parser
  checks/                           check-handlers (http, rss, telegram_webhook, sql), url-guard (SSRF), checks.service (alert logic)
  notifications/                    delivery, occurrence-actions, check-alerts, digest, due-processor, plan, occurrences
  scheduler/                        tick via SchedulerRegistry (TICK_CRON, default hourly "0 * * * *")
  prompts/                          prompts.service + templates/{uk,en}.ts
  telegram/                         telegram.service (outbound), bot.service (wiring/polling), bot-profile.service,
                                    middleware/{auth,error-boundary}, handlers/{general,overview,items,projects,transfer,actions,admin}
```

Key decisions:
- **Tick**: hourly. `claimDue` locks due items `FOR UPDATE SKIP LOCKED`, stores next run first, then sends
  (no duplicates after crash; missed runs during downtime fire once). Item times round up to the hour.
- **Errors**: `UserError` carries a translate function; rendered in the user's language by the error boundary.
- **Secrets**: only env; checks store the env var **name**. `telegram_webhook` and `sql` checks are admin-only
  (`ADMIN_IDS`). Non-admin http/rss can't hit private networks (DNS check, no redirects).
- **SOLID refactor done**: old `NotificationsService` split into Delivery / OccurrenceActions / CheckAlerts /
  Digest / DueProcessor; `BotService` only wires handlers (auth + error boundary are middlewares).
- Single instance (long polling). For 2+ instances: `BOT_POLLING=false` on others + a lock for snoozed/escalation
  processing (planned via `pg_advisory_lock`, not Redis).

Env (`.env.example`): `BOT_TOKEN`, `DATABASE_URL`, `ADMIN_IDS`, `REGISTRATION_OPEN`, `TICK_CRON`,
`DEFAULT_TIMEZONE`, `MAX_ITEMS_PER_USER`, `MAX_CONTEXT_CHARS`, `BOT_POLLING`, `PORT`, `DATABASE_SSL`,
optional `PDR_BOT_TOKEN`, `PDR_DB_READONLY_URL`.

Deploy: Railway service from the repo, `railway.json` (build `npm run build`, start `npm start`, healthcheck
`/health`). DB: separate database `cuebit` on the existing Railway Postgres (no extra service cost).

Scripts: `npm run start:dev`, `npm run typecheck`, `npm test` (unit), `TEST_DATABASE_URL=… npm test`
(full integration on a throwaway DB — **drops the public schema**), `npm run build`, `npm run migration:generate`,
`npm run seed -- <file> <telegramId>`.

Tests: 18 (schedule parser + full flow: onboarding, import, buttons, escalation, snooze, checks + mute, digest,
commands, notes, multi-user isolation, admin-only checks, SSRF, blocked users, language switch).

Git history: `dfd5f6b` initial → `b42b301` style → `e630c4e` SOLID refactor → `3270383` i18n → `11f8404` fix (ru → uk).
Working tree clean at handoff.

Docs: `README.md` in the repo (context-first guide, schedule syntax, commands, JSON format, deploy, architecture,
language section). README still mentions `seed/seed.json` — stale (see open items).

---

## 4. dm's live data in the bot (English interface)

Projects: `pdr` 🚗 PDR Tests (context ~1.5k chars, 6+ links), `all` 🗂 All projects (context, no links).

| # | Item | When (Kyiv) |
|---|---|---|
| 1 | ☀️ digest «План на день» (title still Ukrainian; dm can `/edit 1 title Daily plan`) | daily 08:00 |
| 2 | 🎬 daily video (publish ready + generate 2–3), no escalation | weekdays 09:00 |
| 3 | 🎬 daily video (weekend, 1–2) | sat,sun 09:00 |
| 4 | 📈 weekly review (/sources, SC, Bing, channel) | mon 10:00 |
| 5 | driving schools — **deleted** by request | — |
| 6 | ✍️ prepare weekly post (all) | fri 17:00 |
| 7 | 📣 publish weekly post (all) | sun 12:00 |
| 8 | 💰 monthly costs (+ Railway usage, R2 links — unverified) | monthly 1 10:00 |
| 9 | 🔐 security check (+ GitHub sessions/tokens, Google security, Railway & Cloudflare tokens links) | monthly 1 11:00 |
| 10 | ⚡ PageSpeed | monthly 15 10:00 |
| 11 | 🔎 Search Console indexing (one-off 24.10; broken inspect links removed; dm to press Done) | done/closing |
| 12 | activation nudge effect vs 40% baseline | 2026-10-28 10:00 |
| 13 | 💳 renew domain pdr-testy.com.ua | 2027-09-19 10:00 |
| 14 | 📌 todo: Railway builds back → push + rotate secrets | undated |
| 15 | 📌 todo: AdSense approved → ad units | undated |
| 16 | 🚨 check API /health (http, failuresBeforeAlert 2) | every 4h |
| 17 | 🚨 check site /app | every 4h |
| 18 | 📢 manual promo in groups (cron `0 11 */2 * *`) — **may not exist**: first attempt was pasted as a code block and rejected; verify with `/list` | every other day 11:00 |
| 19 | 🔔 Search Console: check Pages + indexing of /, /temy, /ispyt, /znaky (+ SC overview link) — dm was told to `/edit 19 when tue 10:00` (weekly); verify | tue 10:00 |

Search Console state on 24.10: indexing report "processing data"; HTTPS 164 pages, breadcrumbs 163 valid, 5 clicks.

---

## 5. Related projects (context for reminders)

- **ПДР Тести (pdr-app)**: Telegram bot @pdr_exam_ua_bot + Mini App + site https://pdr-testy.com.ua, channel
  @ukraine_pdr_online. NestJS + Next.js monorepo on Railway, Cloudflare (DNS, R2, email). Key metric: activated
  users per source (`/sources`); baseline 2026-10-21: 85 users, 34 activated (40%). Growth: pdr_30sec videos,
  communities (`src_chat_<name>`), schools (`src_school_<name>`), SEO. Costs: Railway Hobby $5 shared, R2 free tier,
  domain 560 ₴/yr (renews 2027-10-19).
- **Quiz Network**: 5 Telegram quizzes on one engine, hub https://t.me/quizworld_hub.
- dm's GitHub profile README and job-search text were updated this session with PDR + Cuebit blocks
  (he's looking for part-time 15–25 h/week).

---

## 6. Decisions log

- Stack: NestJS (dm's choice, "native and scalable") over plain TS; grammY kept (thin Bot API wrapper).
- Hourly tick (dm: "every minute is too much").
- Open registration (dm's choice).
- Checks every 4h instead of hourly (dm).
- Redis: **not now**. Load is tiny; the only real future need is a tick lock for multiple instances →
  use `pg_advisory_lock`. Rate limiting before public promo could be in-memory.
- `ru` clients get the Ukrainian interface.
- Notification channel not needed — private chat has buttons, notes and commands.
- `/prompt` stays an offline prompt generator; no AI API calls.

---

## 7. Open items (preferred order)

1. **Verify bot data**: `/list` — make sure #18 (promo every other day) exists and #19 is weekly (`tue 10:00`);
   if not, resend as plain text (not a code block).
2. **Plain-text command fallback** (proposed, awaiting dm's yes): treat messages starting with `/command` as commands
   even without a `bot_command` entity (code-block pastes). Middleware + test.
3. Remove `seed/seed.json` (dm asked) and clean README mentions:
   `git rm -q seed/seed.json` + README edits; keep `npm run seed` generic or drop it.
4. Show the year in `/list` / `/show` dates when not the current year (#13 shows "19.09" for 2027) — offered.
5. Verify the unverified links in #8/#9 with dm; remove any that 404.
6. Rename digest #1 title to "Daily plan" if dm wants.
7. Before public promo of @cuebit_bot: per-user rate limit for heavy commands (`/prompt`, `/export`, `/import`).
8. Update the `dm-workflow` skill's code-style section to the compact-`if` rules above (offered, not done).

---

## 8. First message for the next chat

> Продовжуємо Cuebit (`/Users/mac17/Documents/cuebit`, github.com/mitko1717/cuebit, бот @cuebit_bot).
> Прочитай `docs/HANDOFF.md` повністю. Відповідай коротко українською, посилання — тільки перевірені.
> Почнемо з пункту 1–2 з «Open items».
