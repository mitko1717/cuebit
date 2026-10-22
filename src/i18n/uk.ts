/** Ukrainian messages — the reference locale: its shape defines `Messages`. */
export const uk = {
  locale: 'uk',
  languageName: '🇺🇦 Українська',

  kinds: {
    reminder: 'нагадування',
    task: 'задача',
    review: 'огляд',
    checklist: 'чекліст',
    todo: 'справа без дати',
    check: 'автоперевірка',
    digest: 'дайджест',
  },

  buttons: {
    take: '👀 Беру',
    mute3h: '🔕 3 год',
    mute1d: '🔕 1 день',
    reviewed: '✅ Переглянув',
    ok: '✅ Ок',
    done: '✅ Зроблено',
    tomorrow: '⏰ Завтра',
    problem: '⚠️ Є проблема',
    snoozeHours: (hours: number) => `⏰ +${hours} год`,
    deleteAll: '🗑 Так, видалити все',
    cancel: 'Скасувати',
  },

  delivery: {
    missed: '⌛ Пропущено — прийшло нове',
    resentBelow: '⤵️ Нагадав ще раз нижче',
    snoozedPrefix: '⏰ Відкладене нагадування',
    escalatedPrefix: (sentAt: string) => `🔁 Нагадую ще раз · від ${sentAt}`,
    buttonRejected: (reason: string) => `⚠️ ${reason}`,
  },

  actions: {
    unknown: 'Невідома дія',
    notFound: 'Не знайдено (видалено?)',
    doneStatus: (time: string) => `✅ Зроблено · ${time}`,
    doneToast: 'Зроблено ✅',
    snoozedStatus: (until: string) => `⏰ Відкладено до ${until}`,
    snoozedToast: (until: string) => `Нагадаю ${until}`,
    problemStatus: (time: string) => `⚠️ Є проблема · ${time} — відповідай на це повідомлення, щоб записати деталі`,
    problemToast: 'Записав як проблему',
    takenStatus: (time: string) => `👀 Взяв у роботу · ${time}`,
    takenToast: 'Ок',
    mutedStatus: (until: string) => `🔕 Тиша до ${until}`,
    mutedToast: (until: string) => `Тиша до ${until}`,
  },

  checks: {
    changed: '🆕 Зміна',
    recovered: '✅ Відновлено',
    streak: (fails: number) => `(${fails} перевірки поспіль)`,
    notConfigured: (key: string) => `check_config.${key} не задано`,
    envMissing: (name: string) => `env ${name} не задано`,
    noResponse: (url: string, reason: string) => `${url} → не відповідає (${reason})`,
    status: (code: number) => `статус ${code}`,
    slow: (elapsed: number, max: number) => `відповідь ${elapsed} мс > ${max} мс`,
    missingText: (text: string) => `немає «${text}» у відповіді`,
    okSummary: (code: number, elapsed: number) => `${code}, ${elapsed} мс`,
    webhookNotSet: '(вебхук не встановлено)',
    webhook: (host: string) => `Вебхук: ${host}`,
    queue: (count: number) => `У черзі: ${count}`,
    webhookError: (minutes: number, message: string) => `Помилка ${minutes} хв тому: ${message}`,
    noEntries: 'Записів немає',
    defaultLabel: 'Значення',
    unknownOp: (op: string, ops: string) => `Невідомий op «${op}». Є: ${ops}`,
    unknownType: (type: string, types: string) => `Невідомий тип перевірки «${type}». Є: ${types}`,
    adminOnly: 'ця перевірка доступна лише адміну',
    failed: (message: string) => `Помилка перевірки: ${message}`,
    invalidUrl: (url: string) => `Некоректний URL «${url}»`,
    httpOnly: 'Дозволені лише http(s) адреси',
    internalForbidden: 'Внутрішні адреси перевіряти не можна',
  },

  schedule: {
    notUnderstood: (input: string) => `Не розумію «${input}». Приклади: щодня 9:00 · пт 17:00 · пн,чт 11:00 · щомісяця 1 10:00 · щогодини · кожні 3год · 2026-10-24 10:00 · завтра · 2год`,
    dayOfMonth: 'день місяця',
    yearlyFormat: 'Для «щороку» вкажи дату як ДД.ММ, напр.: щороку 19.09 10:00',
    everyExample: 'Приклад: кожні 10хв · кожні 2год',
    everyRange: '«кожні» підтримує 1–59 хв або 1–23 год',
    invalidValue: (label: string, value: string) => `Некоректний ${label}: «${value}»`,
    invalidTime: (value: string) => `Некоректний час «${value}», формат ГГ:ХХ`,
    invalidDate: (value: string) => `Некоректна дата «${value}»`,
    invalidCron: (expression: string, reason: string) => `Некоректний cron «${expression}»: ${reason}`,
  },

  form: {
    unknownKind: (raw: string, kinds: string) => `Невідомий тип «${raw}». Є: ${kinds}`,
    linkFormat: 'Формат посилання: Назва | https://...',
    configJson: 'конфіг має бути JSON-обʼєктом, напр.: {"url":"https://...","maxMs":3000}',
    titleRequired: 'Потрібна назва: «назва: ...». Приклад форми — /help',
    checkRequiresConfig: 'Для автоперевірки потрібні «перевірка: http» і «конфіг: {...}»',
  },

  items: {
    notFound: (id: number) => `Запису #${id} немає`,
    limit: (max: number) => `Ліміт записів: ${max}. Видали зайві: /list, /del id`,
    unknownCheck: (type: string, types: string) => `Невідомий тип перевірки «${type}». Є: ${types}`,
    checkAdminOnly: (type: string) => `Перевірка «${type}» використовує секрети сервера — доступна лише адміну`,
    defaultDigestTitle: 'План на день',
    defaultDigestWhen: 'щодня 08:00',
  },

  projects: {
    notFound: (slug: string) => `Немає проєкту «${slug}». Створи: /project ${slug} 📁 Назва`,
    invalidSlug: (slug: string) => `Некоректний slug «${slug}»: латиниця, цифри, - або _, до 32 символів`,
    noSuchLink: 'Немає посилання з таким номером',
    contextTooLong: (length: number, max: number) => `Контекст задовгий: ${length} символів, максимум ${max}`,
  },

  transfer: {
    badEntry: (key: string, message: string) => `«${key}»: ${message}`,
    unknownProject: (key: string, project: string) => `«${key}»: проєкту «${project}» немає ні у файлі, ні в базі`,
    badShape: 'Очікую JSON виду {"version":1,"projects":[...],"items":[...]} — /prompt дає шаблон',
    itemFields: (sample: string) => `Кожен item потребує key, kind, title. Проблема: ${sample}`,
    duplicateKey: (key: string) => `Ключ «${key}» повторюється`,
    exportCaption: (projects: number, items: number) => `Проєктів: ${projects}, записів: ${items}`,
    importHint: 'Надішли JSON-файл з підписом <code>/import</code> — шаблон дає /prompt',
    imported: (projects: number, created: number, updated: number) =>
      `📥 Імпорт: проєктів ${projects}, нових записів ${created}, оновлено ${updated}.\nПеревір: /list · /plan`,
    contextUpdated: (name: string, length: number) => `📚 Контекст ${name} оновлено (${length} симв.)`,
    unknownFile: 'Що з цим файлом? Підпис <code>/import</code> — для JSON, <code>/context slug</code> — для контексту.',
    fileTooLarge: 'Файл завеликий (максимум 1 МБ)',
  },

  users: {
    unknownTimezone: (timezone: string) => `Невідома часова зона «${timezone}». Приклад: Europe/Kyiv, Europe/Warsaw`,
    hourRange: 'Година — число від 0 до 23',
    registrationClosed: 'Реєстрація зараз закрита.',
  },

  errors: {
    badJson: (message: string) => `Файл не є валідним JSON: ${message}`,
    generic: 'Щось пішло не так. Спробуй ще раз або /help',
    idRequired: 'Потрібен id запису, напр.: /show 12 (id — у /list)',
  },

  plan: {
    nothing: 'Нічого не заплановано',
    open: '<b>Незакриті</b>',
    since: (date: string) => `з ${date}`,
    todos: '<b>Справи без дати</b> (/done id)',
    checksOk: (count: number) => `🟢 Автоперевірки: ${count}, усе ок`,
    checksFailing: (failing: number, total: number) => `🔴 У тривозі ${failing} з ${total}:`,
    today: (date: string) => `📅 Сьогодні · ${date}`,
    title: (days: number) => `🗓 План на ${days} дн.`,
  },

  details: {
    kind: 'Тип',
    project: 'Проєкт',
    when: 'Коли',
    undated: 'без дати',
    next: 'Наступний',
    active: 'Активний',
    escalation: 'Ескалація',
    yes: 'так',
    no: 'ні',
    key: 'Ключ',
    check: 'Перевірка',
    lastResult: 'Останній результат',
    mutedUntil: (until: string) => `🔕 Тиша до ${until}`,
    links: 'Посилання',
  },

  replies: {
    notUnderstood: 'Не зрозумів. /help — команди, /guide — як усе працює',
    notANotification: 'Це не нагадування — нотатку нікуди записати',
    stats: (total: number, active: number, blocked: number) =>
      `👥 Користувачів: ${total} (активних ${active}, заблокували бота ${blocked})`,
    allClosed: 'Усе закрито 🎉',
    noItems: 'Записів немає. Почни з /prompt або /add — деталі в /guide',
    noHistory: 'Історія порожня',
    noLinks: 'Посилань немає. Додай: /plink slug Назва | https://...',
    added: 'Додав:',
    remindFormat: 'Формат: /remind коли | текст. Напр.: /remind 2год | перевірити деплой',
    willRemind: (at: string, id: number) => `Нагадаю ${at} · <code>#${id}</code>`,
    noTodos: 'Справ немає. Додай: /todo текст',
    todoSaved: (id: number) => `📌 Записав справу <code>#${id}</code>`,
    editFields: 'Поля: назва, коли, текст, тип, проєкт, ескалація, кнопка, відкласти, емодзі, конфіг, перевірка, ключ',
    editFormat: 'Формат: /edit id поле значення. Напр.: /edit 5 коли щодня 19:00',
    updated: 'Оновив:',
    linkFormat: 'Формат: /link id Назва | https://...',
    linksCount: (id: number, count: number) => `🔗 Посилань у #${id}: ${count}`,
    unlinkFormat: 'Формат: /unlink id номер (номери — у /show id)',
    linkRemoved: (left: number) => `Прибрав посилання. Залишилось: ${left}`,
    enabled: '▶️ Увімкнено',
    disabled: '⏸ Вимкнено',
    deleted: (title: string) => `🗑 Видалено: ${title}`,
    settingsTitle: '<b>⚙️ Налаштування</b>',
    settingsLanguage: (name: string) => `Мова: ${name} — /lang`,
    settingsTimezone: (timezone: string) => `Часова зона: <code>${timezone}</code> — /tz Europe/Kyiv`,
    settingsEscalation: (hour: number) => `Повтор незробленого: о ${hour}:00 наступного ранку — /hours ескалація 9`,
    settingsDefaultHour: (hour: number) => `Типова година («завтра», дати без часу): ${hour}:00 — /hours типова 10`,
    settingsDigest: 'Час плану дня: /edit id коли щодня 08:00 (id — у /list, тип «дайджест»)',
    settingsChat: (target: string) => `Куди надсилати: ${target} — /chat id каналу (бот має бути адміном) або /chat me`,
    privateChat: 'особисті повідомлення',
    tzFormat: 'Формат: /tz Europe/Kyiv',
    tzSaved: (timezone: string) => `Часова зона: <code>${timezone}</code>. Нові й відредаговані записи рахуються в ній.`,
    hoursFormat: 'Формат: /hours ескалація 9 або /hours типова 10',
    hoursSaved: (name: string, hour: number) => `Збережено: ${name} — ${hour}:00`,
    chatFormat: 'Формат: /chat -100… (id каналу, де бот — адмін) або /chat me',
    chatProbe: '✅ Нагадування надходитимуть сюди',
    saved: 'Збережено.',
    deleteConfirm: 'Видалити всі твої проєкти, нагадування й історію? Це незворотно. Порада: спершу /export.',
    deletedAll: 'Усі дані видалено. /start — почати заново.',
    cancelled: 'Скасовано.',
    chooseLanguage: 'Обери мову / Choose language:',
    languageSet: 'Мову змінено: українська 🇺🇦',
    noProjects: 'Проєктів немає. Створи: <code>/project myapp 🚀 Мій застосунок</code>, далі /prompt myapp',
    contextInfo: (length: number, date: string) => `контекст ${length} симв., ${date}`,
    noContextMark: '⚠️ без контексту',
    projectFormat: 'Формат: /project slug емодзі Назва. Напр.: /project quiz 🧠 Quiz Network',
    projectNext: (slug: string) => `\nДалі — контекст: /prompt ${slug} (через AI-агента) або /context ${slug} текст`,
    projectSaved: (name: string, slug: string) => `${name} (<code>${slug}</code>) збережено`,
    projectDeleted: (name: string) => `🗑 Проєкт ${name} видалено. Його записи лишились без проєкту (/list).`,
    plinkFormat: 'Формат: /plink slug Назва | https://...',
    plinkAdded: (name: string) => `🔗 Додав до ${name}`,
    contextFormat: 'Формат: /context slug — показати; /context slug текст — замінити; або .md-файл з підписом /context slug',
    contextReplaced: (name: string, length: number, slug: string) =>
      `📚 Контекст ${name} оновлено (${length} симв.). Онови нагадування: /prompt ${slug}`,
    noContext: (slug: string) => `Контексту ще немає. /prompt ${slug} — згенерувати через агента, або /context ${slug} текст`,
    promptSteps: [
      '🤖 <b>Промпт для AI-агента</b>',
      '1. Відкрий агента, який знає проєкт (де ти його розробляв) — у ньому вже є код і контекст.',
      '2. Віддай йому цей файл (або вміст) як завдання.',
      '3. Агент поверне JSON — надішли файл сюди з підписом <code>/import</code>.',
    ],
    promptHasState: 'У промпті вже є поточний контекст і записи — агент оновить їх, не дублюючи.',
    promptNoProject: 'Порада: спершу створи проєкт (/project), тоді /prompt slug додасть його поточний стан.',
  },

  /** Words accepted by /hours, in addition to the English ones. */
  hourFields: { ескалація: 'escalateHour', типова: 'defaultHour' } as Record<string, 'escalateHour' | 'defaultHour'>,

  bot: {
    description: `Cuebit — особистий нагадувач для твоїх проєктів.

• Нагадування за розкладом з лінками-кнопками — відкрив і одразу робиш
• Огляди метрик, задачі, чеклісти, справи без дати
• Автоперевірки сайтів: пише тільки коли щось зламалось
• Ранковий план дня

Головне — контекст проєкту: його готує AI-агент (/prompt), а бот перетворює на нагадування.`,

    shortDescription: 'Нагадування, огляди й автоперевірки для твоїх проєктів — з контекстом від AI-агента.',

    commands: [
      { command: 'today', description: 'План на сьогодні + незакрите' },
      { command: 'plan', description: 'План на тиждень' },
      { command: 'open', description: 'Незакриті нагадування і справи' },
      { command: 'list', description: 'Усі записи' },
      { command: 'links', description: 'Корисні посилання проєктів' },
      { command: 'remind', description: 'Разове нагадування: коли | текст' },
      { command: 'todo', description: 'Справа без дати' },
      { command: 'projects', description: 'Проєкти і їх контекст' },
      { command: 'prompt', description: 'Промпт для AI-агента' },
      { command: 'guide', description: 'Як усе влаштовано' },
      { command: 'help', description: 'Команди' },
      { command: 'settings', description: 'Мова, часова зона, години' },
      { command: 'lang', description: 'Мова / Language' },
    ],

    welcome: `👋 <b>Привіт! Я Cuebit — нагадувач для твоїх проєктів.</b>

Я надсилаю нагадування за розкладом — з кнопками на потрібні сторінки, кнопками «✅ Зроблено / ⏰ Відкласти» — і роблю автоперевірки сайтів.

<b>Щоб я працював добре, мені потрібен контекст проєкту.</b> Найкращий шлях — 3 кроки:
1. <code>/project myapp 🚀 Мій застосунок</code> — створи проєкт
2. <code>/prompt myapp</code> — отримаєш промпт; віддай його AI-агенту, який знає проєкт (де ти його розробляв)
3. Агент поверне JSON — надішли файл мені з підписом <code>/import</code>

Готово: контекст збережено, нагадування заплановано. Оновлюєш так само — /prompt вже містить поточний стан.

Щоранку о 08:00 приходитиме план дня. Часова зона — /settings.
Детально — /guide, усі команди — /help. English — /lang.`,

    help: `<b>Огляд</b>
/today — план на сьогодні + незакрите
/plan [днів] — план на тиждень (або N днів)
/open — незакриті нагадування і справи
/list [проєкт] — усі записи з id
/show id — деталі запису
/history [n | #id] — історія відправок і нотаток
/links [проєкт] — корисні посилання

<b>Проєкти й контекст</b>
/projects — список і стан контексту
/project slug 🚀 Назва — створити / перейменувати
/context slug — показати контекст
/context slug текст — замінити контекст (або надішли .md/.txt з підписом <code>/context slug</code>)
/prompt [slug] — промпт для AI-агента
/plink slug Назва | url — посилання проєкту
/delproject slug — видалити проєкт (записи лишаться без проєкту)

<b>Швидко додати</b>
<code>/remind 2год | перевірити деплой</code>
<code>/remind завтра 10:00 | написати школі</code>
<code>/todo myapp: налаштувати AdSense</code>
/done id — закрити справу

<b>Повна форма</b>
<code>/add
проєкт: myapp
тип: review
коли: пн 10:00
назва: огляд тижня
лінк: Search Console | https://...
текст:
усе, що нижче, — текст нагадування</code>

<b>Редагування</b>
/edit id поле значення — поля: назва, коли, текст, тип, проєкт, ескалація, кнопка, відкласти, емодзі, конфіг, перевірка, ключ
/link id Назва | url · /unlink id n
/on id · /off id · /del id · /run id (надіслати зараз)

<b>Дані</b>
/export [slug] — JSON · надішли JSON з підписом <code>/import</code>

<b>Налаштування</b>
/settings · /lang · /tz Europe/Kyiv · /hours ескалація 9 · /hours типова 10
/chat -100… — слати в канал (бот — адмін) · /chat me — назад в особисті
/deleteme — видалити всі мої дані

Reply на нагадування = нотатка до нього.`,

    guide: `<b>📖 Як працює Cuebit</b>

<b>1. Проєкт і його контекст</b>
Проєкт — це slug (myapp), назва, емодзі, посилання і <b>контекст</b>: детальний markdown-опис — що за продукт, метрики й бази, канали росту, рутини, витрати, дати, корисні лінки.
Контекст зберігається в базі й оновлюється будь-коли. Сам по собі він нічого не надсилає — він основа, з якої будуються нагадування.

<b>2. Звідки брати контекст</b>
• <b>Найкраще — через AI-агента</b>, який працював над проєктом (Claude Code, Cursor тощо): він знає код, інфраструктуру й плани. /prompt slug дає готовий промпт: агент поверне JSON з контекстом і нагадуваннями, ти надсилаєш файл з підписом /import.
• <b>Вручну</b> — /context slug і максимально детальний текст (або .md-файл). Потім нагадування через /add або той самий /prompt з будь-яким агентом.
Оновлення — так само: /prompt вже містить поточний контекст і записи, агент збереже їх ключі.

<b>3. Типи записів</b>
🔔 reminder — просте нагадування
📝 task — задача; якщо не натиснув «Зроблено» — прийде ще раз наступного ранку (один раз)
📈 review — огляд метрик з лінками
☑️ checklist — періодична перевірка
📌 todo — справа без дати, живе в плані дня й /open
🚨 check — автоперевірка (http, rss): пише лише коли щось не так, і «✅ Відновлено» після
☀️ digest — ранковий план дня

<b>4. Розклад</b>
<code>щодня 9:00 · будні 9:00 · пт 17:00 · вт,чт 11:00 · сб,нд 10:00 · щомісяця 1 10:00 · щороку 19.09 · щогодини · кожні 3год · 2026-10-24 10:00 · 24.10 · завтра · 2год · cron 0 9 * * 1</code>
Англійські слова теж працюють: daily, weekdays, mon, monthly, hourly, every 3h, tomorrow.
Порожньо — без дати. Розклад перевіряється <b>раз на годину</b> (на початку години), тож 9:15 спрацює о 10:00.

<b>5. Кнопки і нотатки</b>
✅ — закрити · ⏰ — відкласти · ⚠️ — є проблема · 👀/🔕 — для автоперевірок.
Відповідь (reply) на нагадування зберігається як нотатка — зручно записувати висновки оглядів. Дивись /history.

<b>6. Без спаму</b>
Нове щоденне нагадування закриває вчорашнє незроблене як «пропущено». Задача повторюється максимум раз. Автоперевірка тривожить один раз за інцидент; 🔕 глушить її.

<b>7. Дані</b>
/export — уся база як JSON (бекап, масове редагування). /import — назад. Ключі (key) роблять імпорт ідемпотентним.`,
  },
};
