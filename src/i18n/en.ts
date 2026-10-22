import type { Messages } from './i18n';

export const en: Messages = {
  locale: 'en',
  languageName: '🇬🇧 English',

  kinds: {
    reminder: 'reminder',
    task: 'task',
    review: 'review',
    checklist: 'checklist',
    todo: 'undated todo',
    check: 'automated check',
    digest: 'digest',
  },

  buttons: {
    take: '👀 On it',
    mute3h: '🔕 3 h',
    mute1d: '🔕 1 day',
    reviewed: '✅ Reviewed',
    ok: '✅ OK',
    done: '✅ Done',
    tomorrow: '⏰ Tomorrow',
    problem: '⚠️ Problem',
    snoozeHours: (hours: number) => `⏰ +${hours} h`,
    deleteAll: '🗑 Yes, delete everything',
    cancel: 'Cancel',
  },

  delivery: {
    missed: '⌛ Missed — a newer one arrived',
    resentBelow: '⤵️ Reminded again below',
    snoozedPrefix: '⏰ Snoozed reminder',
    escalatedPrefix: (sentAt: string) => `🔁 Reminding again · from ${sentAt}`,
    buttonRejected: (reason: string) => `⚠️ ${reason}`,
  },

  actions: {
    unknown: 'Unknown action',
    notFound: 'Not found (deleted?)',
    doneStatus: (time: string) => `✅ Done · ${time}`,
    doneToast: 'Done ✅',
    snoozedStatus: (until: string) => `⏰ Snoozed until ${until}`,
    snoozedToast: (until: string) => `I'll remind you ${until}`,
    problemStatus: (time: string) => `⚠️ Problem · ${time} — reply to this message to add details`,
    problemToast: 'Marked as a problem',
    takenStatus: (time: string) => `👀 On it · ${time}`,
    takenToast: 'OK',
    mutedStatus: (until: string) => `🔕 Muted until ${until}`,
    mutedToast: (until: string) => `Muted until ${until}`,
  },

  checks: {
    changed: '🆕 Changed',
    recovered: '✅ Recovered',
    streak: (fails: number) => `(${fails} checks in a row)`,
    notConfigured: (key: string) => `check_config.${key} is not set`,
    envMissing: (name: string) => `env ${name} is not set`,
    noResponse: (url: string, reason: string) => `${url} → no response (${reason})`,
    status: (code: number) => `status ${code}`,
    slow: (elapsed: number, max: number) => `response ${elapsed} ms > ${max} ms`,
    missingText: (text: string) => `"${text}" not found in the response`,
    okSummary: (code: number, elapsed: number) => `${code}, ${elapsed} ms`,
    webhookNotSet: '(webhook not set)',
    webhook: (host: string) => `Webhook: ${host}`,
    queue: (count: number) => `Pending updates: ${count}`,
    webhookError: (minutes: number, message: string) => `Error ${minutes} min ago: ${message}`,
    noEntries: 'No entries',
    defaultLabel: 'Value',
    unknownOp: (op: string, ops: string) => `Unknown op "${op}". Available: ${ops}`,
    unknownType: (type: string, types: string) => `Unknown check type "${type}". Available: ${types}`,
    adminOnly: 'this check is admin-only',
    failed: (message: string) => `Check failed: ${message}`,
    invalidUrl: (url: string) => `Invalid URL "${url}"`,
    httpOnly: 'Only http(s) URLs are allowed',
    internalForbidden: 'Internal addresses cannot be checked',
  },

  schedule: {
    notUnderstood: (input: string) => `Can't parse "${input}". Examples: daily 9:00 · fri 17:00 · mon,thu 11:00 · monthly 1 10:00 · hourly · every 3h · 2026-10-24 10:00 · tomorrow · 2h`,
    dayOfMonth: 'day of month',
    yearlyFormat: 'For "yearly" use DD.MM, e.g.: yearly 19.09 10:00',
    everyExample: 'Example: every 10m · every 2h',
    everyRange: '"every" supports 1–59 min or 1–23 h',
    invalidValue: (label: string, value: string) => `Invalid ${label}: "${value}"`,
    invalidTime: (value: string) => `Invalid time "${value}", use HH:MM`,
    invalidDate: (value: string) => `Invalid date "${value}"`,
    invalidCron: (expression: string, reason: string) => `Invalid cron "${expression}": ${reason}`,
  },

  form: {
    unknownKind: (raw: string, kinds: string) => `Unknown type "${raw}". Available: ${kinds}`,
    linkFormat: 'Link format: Label | https://...',
    configJson: 'config must be a JSON object, e.g.: {"url":"https://...","maxMs":3000}',
    titleRequired: 'A title is required: "title: ...". Form example — /help',
    checkRequiresConfig: 'An automated check needs "check: http" and "config: {...}"',
  },

  items: {
    notFound: (id: number) => `No item #${id}`,
    limit: (max: number) => `Item limit: ${max}. Remove some: /list, /del id`,
    unknownCheck: (type: string, types: string) => `Unknown check type "${type}". Available: ${types}`,
    checkAdminOnly: (type: string) => `Check "${type}" uses server secrets — admin only`,
    defaultDigestTitle: 'Daily plan',
    defaultDigestWhen: 'daily 08:00',
  },

  projects: {
    notFound: (slug: string) => `No project "${slug}". Create it: /project ${slug} 📁 Name`,
    invalidSlug: (slug: string) => `Invalid slug "${slug}": latin letters, digits, - or _, up to 32 chars`,
    noSuchLink: 'No link with that number',
    contextTooLong: (length: number, max: number) => `Context is too long: ${length} chars, max ${max}`,
  },

  transfer: {
    badEntry: (key: string, message: string) => `"${key}": ${message}`,
    unknownProject: (key: string, project: string) => `"${key}": project "${project}" is neither in the file nor in the database`,
    badShape: 'Expected JSON like {"version":1,"projects":[...],"items":[...]} — /prompt gives a template',
    itemFields: (sample: string) => `Every item needs key, kind, title. Problem: ${sample}`,
    duplicateKey: (key: string) => `Key "${key}" is duplicated`,
    exportCaption: (projects: number, items: number) => `Projects: ${projects}, items: ${items}`,
    importHint: 'Send a JSON file with the caption <code>/import</code> — /prompt gives a template',
    imported: (projects: number, created: number, updated: number) =>
      `📥 Imported: ${projects} project(s), ${created} new item(s), ${updated} updated.\nCheck: /list · /plan`,
    contextUpdated: (name: string, length: number) => `📚 ${name} context updated (${length} chars)`,
    unknownFile: 'What should I do with this file? Caption <code>/import</code> for JSON, <code>/context slug</code> for context.',
    fileTooLarge: 'File is too large (max 1 MB)',
  },

  users: {
    unknownTimezone: (timezone: string) => `Unknown time zone "${timezone}". Example: Europe/London, America/New_York`,
    hourRange: 'Hour must be a number from 0 to 23',
    registrationClosed: 'Registration is closed right now.',
  },

  errors: {
    badJson: (message: string) => `The file is not valid JSON: ${message}`,
    generic: 'Something went wrong. Try again or see /help',
    idRequired: 'An item id is required, e.g.: /show 12 (ids are in /list)',
  },

  plan: {
    nothing: 'Nothing planned',
    open: '<b>Unfinished</b>',
    since: (date: string) => `since ${date}`,
    todos: '<b>Undated todos</b> (/done id)',
    checksOk: (count: number) => `🟢 Automated checks: ${count}, all OK`,
    checksFailing: (failing: number, total: number) => `🔴 Alerting: ${failing} of ${total}:`,
    today: (date: string) => `📅 Today · ${date}`,
    title: (days: number) => `🗓 Plan for ${days} day(s)`,
  },

  details: {
    kind: 'Type',
    project: 'Project',
    when: 'When',
    undated: 'undated',
    next: 'Next',
    active: 'Active',
    escalation: 'Follow-up',
    yes: 'yes',
    no: 'no',
    key: 'Key',
    check: 'Check',
    lastResult: 'Last result',
    mutedUntil: (until: string) => `🔕 Muted until ${until}`,
    links: 'Links',
  },

  replies: {
    notUnderstood: "I didn't get that. /help — commands, /guide — how it works",
    notANotification: "That's not a notification — nowhere to save the note",
    stats: (total: number, active: number, blocked: number) =>
      `👥 Users: ${total} (active ${active}, blocked the bot ${blocked})`,
    allClosed: 'All done 🎉',
    noItems: 'No items yet. Start with /prompt or /add — details in /guide',
    noHistory: 'History is empty',
    noLinks: 'No links. Add one: /plink slug Label | https://...',
    added: 'Added:',
    remindFormat: 'Format: /remind when | text. E.g.: /remind 2h | check the deploy',
    willRemind: (at: string, id: number) => `I'll remind you ${at} · <code>#${id}</code>`,
    noTodos: 'No todos. Add one: /todo text',
    todoSaved: (id: number) => `📌 Todo saved <code>#${id}</code>`,
    editFields: 'Fields: title, when, body, kind, project, escalate, done, snooze, emoji, config, check, key',
    editFormat: 'Format: /edit id field value. E.g.: /edit 5 when daily 19:00',
    updated: 'Updated:',
    linkFormat: 'Format: /link id Label | https://...',
    linksCount: (id: number, count: number) => `🔗 Links in #${id}: ${count}`,
    unlinkFormat: 'Format: /unlink id number (numbers are in /show id)',
    linkRemoved: (left: number) => `Link removed. Left: ${left}`,
    enabled: '▶️ Enabled',
    disabled: '⏸ Disabled',
    deleted: (title: string) => `🗑 Deleted: ${title}`,
    settingsTitle: '<b>⚙️ Settings</b>',
    settingsLanguage: (name: string) => `Language: ${name} — /lang`,
    settingsTimezone: (timezone: string) => `Time zone: <code>${timezone}</code> — /tz Europe/London`,
    settingsEscalation: (hour: number) => `Follow-up for unfinished tasks: ${hour}:00 next morning — /hours escalation 9`,
    settingsDefaultHour: (hour: number) => `Default hour ("tomorrow", dates without time): ${hour}:00 — /hours default 10`,
    settingsDigest: 'Daily plan time: /edit id when daily 08:00 (id is in /list, type "digest")',
    settingsChat: (target: string) => `Deliver to: ${target} — /chat channel id (the bot must be an admin) or /chat me`,
    privateChat: 'private messages',
    tzFormat: 'Format: /tz Europe/London',
    tzSaved: (timezone: string) => `Time zone: <code>${timezone}</code>. New and edited items use it.`,
    hoursFormat: 'Format: /hours escalation 9 or /hours default 10',
    hoursSaved: (name: string, hour: number) => `Saved: ${name} — ${hour}:00`,
    chatFormat: 'Format: /chat -100… (id of a channel where the bot is an admin) or /chat me',
    chatProbe: '✅ Notifications will arrive here',
    saved: 'Saved.',
    deleteConfirm: 'Delete all your projects, items and history? This cannot be undone. Tip: /export first.',
    deletedAll: 'All data deleted. /start — start over.',
    cancelled: 'Cancelled.',
    chooseLanguage: 'Обери мову / Choose language:',
    languageSet: 'Language set: English 🇬🇧',
    noProjects: 'No projects. Create one: <code>/project myapp 🚀 My app</code>, then /prompt myapp',
    contextInfo: (length: number, date: string) => `context ${length} chars, ${date}`,
    noContextMark: '⚠️ no context',
    projectFormat: 'Format: /project slug emoji Name. E.g.: /project quiz 🧠 Quiz Network',
    projectNext: (slug: string) => `\nNext — context: /prompt ${slug} (via an AI agent) or /context ${slug} text`,
    projectSaved: (name: string, slug: string) => `${name} (<code>${slug}</code>) saved`,
    projectDeleted: (name: string) => `🗑 Project ${name} deleted. Its items are kept without a project (/list).`,
    plinkFormat: 'Format: /plink slug Label | https://...',
    plinkAdded: (name: string) => `🔗 Added to ${name}`,
    contextFormat: 'Format: /context slug — show; /context slug text — replace; or a .md file captioned /context slug',
    contextReplaced: (name: string, length: number, slug: string) =>
      `📚 ${name} context updated (${length} chars). Update the notifications: /prompt ${slug}`,
    noContext: (slug: string) => `No context yet. /prompt ${slug} — generate it with an agent, or /context ${slug} text`,
    promptSteps: [
      '🤖 <b>Prompt for an AI agent</b>',
      '1. Open the agent that knows the project (where you built it) — it already has the code and context.',
      '2. Give it this file (or its content) as the task.',
      '3. The agent returns JSON — send the file here with the caption <code>/import</code>.',
    ],
    promptHasState: 'The prompt already contains the current context and items — the agent will update them without duplicates.',
    promptNoProject: 'Tip: create the project first (/project), then /prompt slug will include its current state.',
  },

  hourFields: { escalation: 'escalateHour', default: 'defaultHour' },

  bot: {
    description: `Cuebit — a personal reminder bot for your projects.

• Scheduled reminders with link buttons — open and act right away
• Metric reviews, tasks, checklists, undated todos
• Website checks that only speak up when something breaks
• A daily morning plan

The key is project context: an AI agent prepares it (/prompt), and the bot turns it into reminders.`,

    shortDescription: 'Reminders, reviews and automated checks for your projects — with context from an AI agent.',

    commands: [
      { command: 'today', description: "Today's plan + unfinished" },
      { command: 'plan', description: 'Plan for the week' },
      { command: 'open', description: 'Unfinished reminders and todos' },
      { command: 'list', description: 'All items' },
      { command: 'links', description: 'Useful project links' },
      { command: 'remind', description: 'One-off reminder: when | text' },
      { command: 'todo', description: 'Undated todo' },
      { command: 'projects', description: 'Projects and their context' },
      { command: 'prompt', description: 'Prompt for an AI agent' },
      { command: 'guide', description: 'How it all works' },
      { command: 'help', description: 'Commands' },
      { command: 'settings', description: 'Language, time zone, hours' },
      { command: 'lang', description: 'Language / Мова' },
    ],

    welcome: `👋 <b>Hi! I'm Cuebit — a reminder bot for your projects.</b>

I send scheduled reminders — with buttons to the right pages and "✅ Done / ⏰ Snooze" buttons — and run automated website checks.

<b>To work well I need your project's context.</b> The best way is 3 steps:
1. <code>/project myapp 🚀 My app</code> — create a project
2. <code>/prompt myapp</code> — get a prompt; give it to the AI agent that knows the project (where you built it)
3. The agent returns JSON — send me the file with the caption <code>/import</code>

Done: context saved, reminders scheduled. Updating works the same way — /prompt already includes the current state.

A daily plan arrives every morning at 08:00. Time zone — /settings.
Details — /guide, all commands — /help. Українська — /lang.`,

    help: `<b>Overview</b>
/today — today's plan + unfinished
/plan [days] — plan for the week (or N days)
/open — unfinished reminders and todos
/list [project] — all items with ids
/show id — item details
/history [n | #id] — sent messages and notes
/links [project] — useful links

<b>Projects and context</b>
/projects — list and context status
/project slug 🚀 Name — create / rename
/context slug — show the context
/context slug text — replace the context (or send a .md/.txt captioned <code>/context slug</code>)
/prompt [slug] — prompt for an AI agent
/plink slug Label | url — project link
/delproject slug — delete a project (its items are kept)

<b>Quick add</b>
<code>/remind 2h | check the deploy</code>
<code>/remind tomorrow 10:00 | email the school</code>
<code>/todo myapp: set up AdSense</code>
/done id — close a todo

<b>Full form</b>
<code>/add
project: myapp
kind: review
when: mon 10:00
title: weekly review
link: Search Console | https://...
body:
everything below is the reminder text</code>

<b>Editing</b>
/edit id field value — fields: title, when, body, kind, project, escalate, done, snooze, emoji, config, check, key
/link id Label | url · /unlink id n
/on id · /off id · /del id · /run id (send now)

<b>Data</b>
/export [slug] — JSON · send JSON captioned <code>/import</code>

<b>Settings</b>
/settings · /lang · /tz Europe/London · /hours escalation 9 · /hours default 10
/chat -100… — deliver to a channel (bot is admin) · /chat me — back to private
/deleteme — delete all my data

Reply to a notification = a note on it.`,

    guide: `<b>📖 How Cuebit works</b>

<b>1. A project and its context</b>
A project is a slug (myapp), a name, an emoji, links and the <b>context</b>: a detailed markdown description — the product, metrics and baselines, growth channels, routines, costs, dates, useful links.
Context is stored in the database and can be updated any time. It sends nothing by itself — it is the basis for the reminders.

<b>2. Where context comes from</b>
• <b>Best — via an AI agent</b> that worked on the project (Claude Code, Cursor, etc.): it knows the code, infrastructure and plans. /prompt slug gives a ready prompt: the agent returns JSON with context and reminders, you send the file captioned /import.
• <b>Manually</b> — /context slug with as much detail as possible (or a .md file). Then add reminders with /add or the same /prompt with any agent.
Updates work the same way: /prompt already includes the current context and items, and the agent keeps their keys.

<b>3. Item types</b>
🔔 reminder — a simple reminder
📝 task — if you don't press "Done", it comes back once the next morning
📈 review — a metrics review with links
☑️ checklist — a periodic check
📌 todo — undated, shows up in the daily plan and /open
🚨 check — an automated check (http, rss): speaks up only when something is wrong, then "✅ Recovered"
☀️ digest — the morning plan

<b>4. Schedule</b>
<code>daily 9:00 · weekdays 9:00 · fri 17:00 · tue,thu 11:00 · sat,sun 10:00 · monthly 1 10:00 · yearly 19.09 · hourly · every 3h · 2026-10-24 10:00 · 24.10 · tomorrow · 2h · cron 0 9 * * 1</code>
Empty — undated. The schedule is checked <b>once an hour</b> (at the top of the hour), so 9:15 fires at 10:00.

<b>5. Buttons and notes</b>
✅ — close · ⏰ — snooze · ⚠️ — problem · 👀/🔕 — for automated checks.
A reply to a notification is saved as a note — handy for review conclusions. See /history.

<b>6. No spam</b>
A new daily reminder closes yesterday's unfinished one as "missed". A task comes back at most once. A check alerts once per incident; 🔕 mutes it.

<b>7. Data</b>
/export — the whole database as JSON (backup, bulk editing). /import — back in. Keys make imports idempotent.`,
  },
};
