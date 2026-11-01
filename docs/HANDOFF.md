# Cuebit — handoff (2026-11-01)

Self-contained context for the next chat. Read fully before doing anything. Supersedes the 2026-10-24 handoff.

---

## 0. How to work with dm (mandatory)

**Language and tone**
- Reply **briefly, in Ukrainian**. Code, code comments, commit messages, docs and bot data are in **English**.
- Messages are often voice-dictated (typos, mixed UA/RU/EN) — read for intent.
- dm gets annoyed by long answers, unverified facts and "maybe" links.

**Scope**
- Do **only what was asked**. No unrequested files, scripts or features; mention extras in one line and ask.
- One question at a time, options A/B/C with a clear recommendation. "давай" / "го" / "так" / a letter = take it.
- "що далі?" → short A/B/C/D list with a recommendation.

**Facts and links**
- **Never give a URL you have not verified.** Say plainly when a page is auth-only and can't be checked.
- Verified Search Console links (domain property):
  - Overview: `https://search.google.com/search-console?resource_id=sc-domain%3Apdr-testy.com.ua`
  - Pages: `https://search.google.com/search-console/index?resource_id=sc-domain%3Apdr-testy.com.ua`
  - Performance: `https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Apdr-testy.com.ua`
- Also checked: PageSpeed `https://pagespeed.web.dev/analysis?url=https%3A%2F%2Fpdr-testy.com.ua%2F` (loads),
  AdSense `https://www.google.com/adsense/` (redirects to AdSense sign-in).
- Still unverified: Railway usage/tokens, Cloudflare R2, GitHub/Google security links inside items #8/#9.
- Third-party facts: search, say how sure you are; "не знаю напевно" is fine.

**Terminal / repo workflow**
- dm runs commands himself on a Mac (M1, zsh). Command blocks start with `cd <abs path>`.
- The Mac can be linked to the chat (device shell on `/Users/mac17/Documents/cuebit`). No Postgres on the Mac:
  integration tests run in the cloud sandbox (stage files incl. `seed/seed.json`, `apt` Postgres 16, `TEST_DATABASE_URL`).
- **Deleting files on the Mac needs explicit permission**; otherwise put `git rm` into dm's commit command.
- **Push rarely** (Railway bills RAM, every push redeploys): commit locally, push per finished feature.
- Commit: `git add -A && git commit -m "<conventional commit>" && git push`.
- Before any commit: typecheck + tests + build.
- Migrations: generate only (`npm run migration:generate -- src/database/migrations/<Name>`); they run on app start.

**Code style (dm's explicit preferences)**
- Single-statement `if` without `else` → one line, no braces: `if (!x) return null;`
- One-line guard sits directly under the declaration it checks (no blank line).
- Function-body level: blank line before the final `return` (unless it's the only statement).
- Nested blocks (`if`/`case`/`catch`): no blank line before `return`, unless it follows a one-line `if`.
- Blank lines between logical groups; no dense one-liners; strict TS, no `any`.
- Parameter lists collapse to one line when ≤ 120 chars. No business logic in handlers.

**Using the bot from a phone (learned this session)**
- dm is often on iPhone. Multi-line `/add` forms break there (line breaks lost / code-block paste) and inline JSON
  in `/edit … config {…}` fails (iOS/macOS smart quotes `“ ”`).
- **Easiest path: Claude makes a `cuebit-*.json` file → dm saves it to Files → Telegram 📎 → File → caption `/import`.**
  Forwarding a file does NOT work: the caption is sent as a separate message.
- Single-line commands (`/edit 16 when hourly`, `/del 4`, `/show 16`) work fine from the phone.

**Things dm does not want**
- Any third-party AI API inside the bot (`/prompt` only generates a markdown file).
- Unrequested scripts/files. Redis "for the sake of it".

---

## 1. What Cuebit is

Telegram reminder bot for running side projects: **@cuebit_bot**. Repo **github.com/mitko1717/cuebit** (private),
local `/Users/mac17/Documents/cuebit`.

- Projects have a **context** (markdown in DB) — the basis for reminders. Fill it via `/prompt <slug>` → AI agent →
  `cuebit-<slug>.json` → send with caption `/import`. Manual: `/context`, `/add`, `/edit`, `/link`.
- Item kinds: `reminder`, `task` (one follow-up next morning), `review`, `checklist`, `todo` (undated),
  `check` (http/rss/telegram_webhook/sql; one alert per incident + "recovered"), `digest` (morning plan).
- Buttons: done / snooze / tomorrow / problem; checks: on it / mute. Reply to a notification = note (`/history`).
- Multi-user, open registration, per-user timezone/language/hours. UI: Ukrainian + English (`/lang`).
- **Tick is hourly** (`TICK_CRON`, default `0 * * * *`) → the most frequent schedule is `hourly`;
  "every 10 min" is not possible without changing the tick.
- Import JSON: `{ "version": 1, "projects": [], "items": [ { "key", "project", "kind", "emoji", "title", "when",
  "body", "links": [{label,url}], "check_type", "check_config": {url, expectStatus, contains, maxMs,
  failuresBeforeAlert} } ] }`. Items match by `key` (idempotent). Full format in README §4.

---

## 2. Architecture

NestJS 11 · TypeORM 0.3 + Postgres · grammY (long polling) · `@nestjs/schedule` · luxon · cron-parser · Jest.

```
src/
  config/ database/ entities/ i18n/ common/
  users/ projects/ items/ (transfer.service = import/export, item-form = /add parser)
  checks/ (http, rss, telegram_webhook, sql; url-guard SSRF)
  notifications/ (delivery, occurrence-actions, check-alerts, digest, due-processor, plan, occurrences)
  scheduler/ prompts/
  telegram/ bot.service (wiring), middleware/{auth, error-boundary, command-fallback}, handlers/*
```

- `claimDue` locks due items `FOR UPDATE SKIP LOCKED`, stores next run first, then sends (no duplicates).
- Secrets only in env; checks store the env var name. `telegram_webhook`/`sql` checks are admin-only.
- Single instance. For 2+: `BOT_POLLING=false` on others + `pg_advisory_lock` (not Redis).
- Deploy: Railway, `railway.json`, healthcheck `/health`; DB `cuebit` on the existing Railway Postgres.

---

## 3. Repo state (2026-11-01)

Last commit `2b0bc45 docs: add session handoff`. **Uncommitted (done, tested, not pushed):**
- `src/telegram/middleware/command-fallback.middleware.ts` (new) — adds a missing `bot_command` entity when text
  or caption starts with `/command`, so commands pasted as code blocks work.
- `src/telegram/bot.service.ts` — `this.bot.use(commandFallback)` after auth + error boundary.
- `test/app.spec.ts` — test "commands pasted as a code block still work" (fails without the middleware).
- Typecheck, build and all 19 tests passed (24.10).

Command for dm when he wants to ship it:
```bash
cd /Users/mac17/Documents/cuebit && git add -A && git commit -m "feat: accept commands pasted as code blocks" && git push
```

Note: `test/app.spec.ts` reads `seed/seed.json` — removing the seed file requires moving that data into a test fixture.

---

## 4. dm's live data in the bot (2026-10-31, English UI)

Projects: `pdr` 🚗 PDR Tests, `all` 🗂 All projects.

| # | Item | When (Kyiv) |
|---|---|---|
| 1 | ☀️ digest · Daily plan | daily 08:00 |
| 2 | 🎬 daily video (weekdays) | weekdays 09:00 |
| 3 | 🎬 daily video (weekend) | sat,sun 09:00 |
| 6 | ✍️ prepare the weekly post (all) | fri 17:00 |
| 7 | 📣 publish the weekly post (all) | sun 12:00 |
| 8 | 💰 monthly costs (all) | monthly 1 10:00 |
| 9 | 🔐 security check (all) | monthly 1 11:00 |
| 10 | ⚡ PageSpeed | monthly 15 10:00 |
| 13 | 💳 renew domain pdr-testy.com.ua | 2027-09-19 10:00 (shows "19.09", no year — display bug) |
| 14 | 📌 todo: Railway builds back → push + rotate secrets | undated |
| 15 | 📌 todo: AdSense approved → ad units | undated |
| 16 | 🚨 check API /health | was every 4h; dm told to `/edit 16 when hourly` — **unconfirmed**, check `/show 16` |
| 17 | 🚨 check site /app | every 4h (optional `/edit 17 when hourly`) |
| 18 | 📢 manual promo in groups | cron `0 11 */2 * *` |
| 20 | 🔔 submit videos for indexing (SC URL inspection) | weekdays 11:00; `/off 20` when the list is done |
| 21 | 📝 Search Console: impressions check (28 days, /statti & /video) → screenshot to Claude | 2026-11-07 10:00 |
| 22 | 📝 AdSense: apply or wait (apply if impressions grow) | 2026-11-15 10:00 |
| 23 | 🚨 check site home `/` (200 + «ПДР Тести», key `pdr-check-home`) | hourly |
| 24 | 🚨 check `/sitemap.xml` (200, key `pdr-check-sitemap`) | daily 10:00 |
| 25 | 📊 weekly metrics: /sources, /visits, /logins → reply with numbers (key `pdr-metrics-weekly`) | sun 19:00 |
| 26 | 🔎 weekly SEO: SC Performance 28d, Request indexing ≤10/day, Bing (key `pdr-seo-weekly`) | tue 10:00 |
| 27 | 🧠 refresh chat handoffs for every project (key `all-handoffs-weekly`) | mon 09:00 |

Deleted: #4 (old Monday review → replaced by #25), #5, #11, #12, #19 (old indexing → replaced by #26).

---

## 5. PDR Tests context (for reminders)

- Telegram bot @pdr_exam_ua_bot + Mini App + site https://pdr-testy.com.ua, channel @ukraine_pdr_online.
  NestJS + Next.js monorepo on Railway; Cloudflare (DNS, R2, email).
- Key metric: activated users per source (`/sources`); baseline 2026-10-21: 85 users, 34 activated (40%).
  Bot also has `/visits` (site visits, CTA clicks, sources) and `/logins` (new site accounts).
- Site: sitemap ~612+ URLs (/, /ispyt, /temy, /znaky, /about, /contact, /privacy, /temy/*, /znaky/*,
  /pytannya/*, new /statti and /video sections). Analytics tool on the site is unknown (dm didn't say).
- SEO state (31.10): no technical issues (99% 200, avg 169 ms). Crawl dropped after 20.10 after one full pass of
  ~2,800 pages — normal. Impressions dropped, likely new-site fluctuation + mass title change on 27.10.
  Plan: keep submitting videos for indexing; ~07.11 check Performance; if impressions grow, AdSense ~15–20.11.
  AdSense was rejected before; don't re-apply with zero impressions.
- Costs: Railway Hobby $5 shared, R2 free tier, domain 560 ₴/yr.

---

## 6. Decisions log

- NestJS + grammY; hourly tick; open registration; checks were every 4h, home/API now hourly.
- Redis: not now (`pg_advisory_lock` for multi-instance later).
- `ru` clients get the Ukrainian UI. No notification channel. `/prompt` stays offline.
- Weekly cadence: sun 19:00 metrics, mon 09:00 handoffs, tue 10:00 SEO.

---

## 7. Open items (preferred order)

1. Ship the code-block command fallback (§3) — commit when dm says.
2. Confirm #16 is `hourly` (`/show 16`).
3. Optional bot feature (offered, no answer): `/import` as a reply to an already-sent/forwarded file.
4. Show the year in `/list` / `/show` dates when not the current year (#13).
5. Remove `seed/seed.json` (dm asked earlier) — move test data into a fixture first, clean README.
6. Verify unverified links in #8/#9.
7. Before public promo of @cuebit_bot: per-user rate limit for `/prompt`, `/export`, `/import`.
8. Update the `dm-workflow` skill's code-style section to the compact-`if` rules.

---

## 8. First message for the next chat

> Продовжуємо Cuebit (`/Users/mac17/Documents/cuebit`, github.com/mitko1717/cuebit, бот @cuebit_bot).
> Прочитай `HANDOFF.md` повністю. Відповідай коротко українською, посилання — тільки перевірені.
