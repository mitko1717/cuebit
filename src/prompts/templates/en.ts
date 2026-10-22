import type { PromptTemplate } from './prompt-template';

const FENCE = '```';

export const enPrompt: PromptTemplate = {
  intro: (target) => `# Task: context and reminders for the Cuebit reminder bot

You are an agent that knows ${target}: the code, infrastructure, metrics, growth channels and plans.
My Telegram reminder bot Cuebit sends me scheduled reminders with useful link buttons
and runs automated checks. It knows nothing about the project — all its knowledge comes from what you prepare now.

Prepare two results:
1. **Project context** — a detailed description stored in the bot's database; the basis for future updates.
2. **Reminders** — concrete, actionable messages that save me time: open one → immediately know what to do and where.

If you don't know something, don't make it up: add an "Open questions" section to the context and create no reminder for it.`,

  projectTarget: (name, slug) => `the project "${name}" (slug \`${slug}\`)`,

  genericTarget: 'my project',

  contextGuide: `## 1. Project context (\`projects[].context\`, markdown)

Write concisely but completely — for a person who takes over the project tomorrow. Required sections:

- **What it is** — the product, who it is for, key URLs (bot, website, channels, repository).
- **Stack and infrastructure** — hosting, services, domains, what can break.
- **Metrics** — the key metric, where to see it, current baseline (number + date), goals.
- **Growth channels** — what we do regularly, how often, how we measure the effect (UTM, src tags).
- **Routines** — what has to be done by hand and how often (publishing, reviews, outreach, reports).
- **Costs and limits** — plans, free tiers, budget alerts, renewal dates (domains, subscriptions).
- **Useful links** — consoles, dashboards, studios, admin panels (exact URLs).
- **Dates and checkpoints** — what to check and when (release effect after a week, indexing, etc.).
- **Open questions** — what is missing or needs clarification.

First line — the update date: \`Updated: YYYY-MM-DD\`.`,

  notificationsGuide: `## 2. Reminders (\`items\`)

Every reminder answers four questions:
1. **What to do** — a verb and a concrete result ("Publish 2 videos", not "videos").
2. **Where** — link buttons to the right pages (\`links\`); commands and paths go into the text.
3. **What to compare against** — a baseline or threshold from the context ("activation vs. the 40% baseline").
4. **What decision to make** — "write down the conclusion: scale it or drop it".

Rules:
- Realistic frequency. No more than 2–3 reminders a day across all projects.
- A daily routine that differs on weekdays and weekends — two items (\`weekdays 09:00\` and \`sat,sun 10:00\`).
- Metric reviews — \`review\` once a week; costs/security — \`checklist\` once a month.
- Dated one-off checkpoints — \`task\` with a date; undated ("when X happens") — \`todo\`.
- Automated checks (\`check\`) — only for things an HTTP request or RSS can verify; they speak up only on problems.
- Texts in English, short, as bullet points. Start the \`title\` lowercase: in the message it follows the project name: "🎬 My App · daily video".
- No secrets (tokens, passwords) — neither in text nor in links.`,

  formatSpec: ({ slug, timezone, kinds, checkTypes }) => `## JSON format

${FENCE}json
{
  "version": 1,
  "projects": [
    {
      "slug": "${slug}",
      "name": "Project name",
      "emoji": "🚀",
      "links": [{ "label": "Website", "url": "https://..." }],
      "context": "Updated: 2026-10-22\\n\\n## What it is\\n..."
    }
  ],
  "items": [
    {
      "key": "${slug}-growth-weekly",
      "project": "${slug}",
      "kind": "review",
      "emoji": "📈",
      "title": "weekly review",
      "when": "mon 10:00",
      "body": "1. ...\\n2. ...\\nReply to this message with your conclusion.",
      "links": [{ "label": "Search Console", "url": "https://..." }],
      "options": { "doneLabel": "✅ Reviewed", "snoozeHours": 2 },
      "escalate": true,
      "active": true
    },
    {
      "key": "${slug}-check-health",
      "project": "${slug}",
      "kind": "check",
      "title": "API /health",
      "when": "hourly",
      "check_type": "http",
      "check_config": { "url": "https://.../health", "maxMs": 3000, "failuresBeforeAlert": 2 }
    }
  ]
}
${FENCE}

Item fields:
- \`key\` — a stable unique id: \`<slug>-<what>\`, latin letters. Required.
- \`kind\` — one of: ${kinds}.
  reminder — a simple reminder; task — comes back once the next morning if not done;
  review — a metrics review with links; checklist — a periodic check; todo — undated; check — automated check.
- \`when\` — schedule, time zone ${timezone}. The bot checks the schedule **once an hour**, so times are rounded up
  to the hour — use \`09:00\`, not \`09:15\`.
  Formats: \`daily 09:00\` · \`weekdays 09:00\` · \`fri 17:00\` · \`tue,thu 11:00\` · \`sat,sun 10:00\` · \`monthly 1 10:00\` ·
  \`monthly 1,15\` · \`yearly 19.09 10:00\` · \`hourly\` · \`every 3h\` · \`2026-10-24 10:00\` · \`cron 0 9 * * 1\` ·
  empty/missing — undated (for todo).
- \`body\` — plain text (\`\\n\` for new lines). Commands and local paths go here.
- \`links\` — buttons under the message, public https URLs only.
- \`options.doneLabel\` — the "done" button label; \`options.snoozeHours\` — snooze length in hours.
- \`escalate\` — repeat once the next morning if "done" was not pressed (default true).
- \`check_type\` / \`check_config\` — for \`check\`: ${checkTypes}.
  http: \`url\`, \`expectStatus\` (200), \`maxMs\` (3000), \`contains\`, \`failuresBeforeAlert\`. rss: \`url\`, \`match\` (regex).`,

  newProjectNote: `## Current state in the bot

The project doesn't exist yet — create it from scratch. Pick a short \`slug\` (latin letters, up to 32 chars).`,

  currentState: (json) => `## Current state in the bot (update it, don't start over)

- Keep the \`key\` of existing items that are still relevant — otherwise they will be duplicated.
- Don't delete outdated items — set \`"active": false\`.
- Rewrite the context completely, taking everything new into account.

${FENCE}json
${json}
${FENCE}`,

  returnSection: (slug) => `## What to return

A single file \`cuebit-${slug}.json\` with valid JSON (no comments or text around it).
The user will send it to the bot captioned /import — the project and reminders are updated by slug / key.`,
};
