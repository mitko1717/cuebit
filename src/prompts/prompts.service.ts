import { Injectable } from '@nestjs/common';
import { CHECK_TYPES } from '../checks/check-handlers';
import { KINDS } from '../entities/types';
import type { Project } from '../entities/project.entity';
import type { User } from '../entities/user.entity';
import { TransferService } from '../items/transfer.service';

/**
 * Builds the prompt the user gives to an AI agent that knows the project (ideally the agent the
 * project was built with). The agent returns a JSON file that the bot imports: project context + notifications.
 */
@Injectable()
export class PromptsService {
  constructor(private readonly transfer: TransferService) {}

  async agentPrompt(user: User, project: Project | null): Promise<string> {
    const current = project ? await this.transfer.export(user, project.slug) : null;
    const slug = project?.slug ?? '<slug>';

    const sections = [
      this.intro(project),
      CONTEXT_GUIDE,
      NOTIFICATIONS_GUIDE,
      formatSpec(user, slug),
      current ? this.currentState(current) : NEW_PROJECT_NOTE,
      `## Що повернути\n\nОдин файл \`cuebit-${slug}.json\` з валідним JSON (без коментарів і тексту навколо).\nКористувач надішле його боту з підписом /import — проєкт і нагадування оновляться за slug / key.`,
    ];

    return sections.join('\n\n');
  }

  private intro(project: Project | null): string {
    const target = project ? `проєкту «${project.name}» (slug \`${project.slug}\`)` : 'мого проєкту';

    return `# Завдання: контекст і нагадування для бота-нагадувача Cuebit

Ти — агент, який знає ${target}: код, інфраструктуру, метрики, канали росту, плани.
Мій Telegram-бот-нагадувач Cuebit надсилає мені нагадування за розкладом, з корисними лінками-кнопками,
і сам робить автоперевірки. Він нічого не знає про проєкт — усе знання береться з того, що ти зараз підготуєш.

Підготуй два результати:
1. **Контекст проєкту** — детальний опис, який зберігається в базі бота і буде основою для наступних оновлень.
2. **Нагадування** — конкретні, дієві повідомлення, які заощадять мені час: відкрив → одразу зрозумів, що робити і де.

Якщо чогось не знаєш — не вигадуй: напиши в контексті розділ «Відкриті питання», а нагадування для цього не створюй.`;
  }

  private currentState(data: Awaited<ReturnType<TransferService['export']>>): string {
    return `## Поточний стан у боті (онови його, а не створюй з нуля)

- Збережи ключі (\`key\`) наявних записів, які лишаються актуальними, — інакше вони задублюються.
- Неактуальні записи не видаляй, а постав \`"active": false\`.
- Контекст перепиши повністю, врахувавши все нове.

\`\`\`json
${JSON.stringify(data, null, 2)}
\`\`\``;
  }
}

const CONTEXT_GUIDE = `## 1. Контекст проєкту (\`projects[].context\`, markdown)

Пиши стисло, але повно — як для людини, яка завтра підхопить проєкт. Обов'язкові розділи:

- **Що це** — продукт, для кого, ключові URL (бот, сайт, канали, репозиторій).
- **Стек та інфраструктура** — де хоститься, сервіси, домени, що може впасти.
- **Метрики** — ключова метрика, де її дивитись, поточна база (число + дата), цілі.
- **Канали росту** — що робимо регулярно, з якою частотою, як міряємо ефект (UTM, src-теги).
- **Рутини** — що і як часто треба робити руками (публікації, огляди, аутріч, звіти).
- **Витрати й ліміти** — тарифи, free tier, бюджетні алерти, дати продовжень (домени, підписки).
- **Корисні посилання** — консолі, дашборди, студії, адмінки (точні URL).
- **Дати й чекпоінти** — що і коли перевірити (ефект релізу через тиждень, індексація тощо).
- **Відкриті питання** — чого бракує, що треба уточнити.

Дата оновлення — першим рядком: \`Оновлено: YYYY-MM-DD\`.`;

const NOTIFICATIONS_GUIDE = `## 2. Нагадування (\`items\`)

Кожне нагадування відповідає на чотири питання:
1. **Що зробити** — дієслово і конкретний результат («Опублікуй 2 відео», а не «відео»).
2. **Де** — лінки-кнопки на потрібні сторінки (\`links\`), команди/шляхи — в тексті.
3. **З чим порівняти** — база або поріг з контексту («активація проти бази 40%»).
4. **Яке рішення прийняти** — «запиши висновок: масштабувати чи кинути».

Правила:
- Частота — реалістична. Не більше 2–3 нагадувань на день разом з усіма проєктами.
- Щоденне, що відрізняється в будні і на вихідних, — два записи (\`будні 09:00\` і \`сб,нд 10:00\`).
- Огляди метрик — \`review\` раз на тиждень; витрати/безпека — \`checklist\` раз на місяць.
- Одноразові чекпоінти з датою — \`task\` з датою; без дати («коли X станеться») — \`todo\`.
- Автоперевірки (\`check\`) — тільки для речей, які можна перевірити HTTP-запитом або RSS; вони пишуть лише при проблемі.
- Тексти — українською, коротко, по пунктах. Назва (\`title\`) — з маленької літери, бо в повідомленні вона йде після назви проєкту: «🎬 ПДР Тести · відео дня».
- Жодних секретів (токени, паролі) — ні в тексті, ні в лінках.`;

const NEW_PROJECT_NOTE = `## Поточний стан у боті

Проєкту ще немає — створи його з нуля. Придумай короткий \`slug\` (латиниця, до 32 символів).`;

function formatSpec(user: User, slug: string): string {
  return `## Формат JSON

\`\`\`json
{
  "version": 1,
  "projects": [
    {
      "slug": "${slug}",
      "name": "Назва проєкту",
      "emoji": "🚀",
      "links": [{ "label": "Сайт", "url": "https://..." }],
      "context": "Оновлено: 2026-10-22\\n\\n## Що це\\n..."
    }
  ],
  "items": [
    {
      "key": "${slug}-growth-weekly",
      "project": "${slug}",
      "kind": "review",
      "emoji": "📈",
      "title": "огляд тижня",
      "when": "пн 10:00",
      "body": "1. ...\\n2. ...\\nЗапиши висновок відповіддю на це повідомлення.",
      "links": [{ "label": "Search Console", "url": "https://..." }],
      "options": { "doneLabel": "✅ Переглянув", "snoozeHours": 2 },
      "escalate": true,
      "active": true
    },
    {
      "key": "${slug}-check-health",
      "project": "${slug}",
      "kind": "check",
      "title": "API /health",
      "when": "щогодини",
      "check_type": "http",
      "check_config": { "url": "https://.../health", "maxMs": 3000, "failuresBeforeAlert": 2 }
    }
  ]
}
\`\`\`

Поля item:
- \`key\` — стабільний унікальний ідентифікатор: \`<slug>-<суть>\`, латиниця. Обов'язковий.
- \`kind\` — один з: ${KINDS.filter((kind) => kind !== 'digest').map((kind) => `\`${kind}\``).join(', ')}.
  reminder — просте нагадування; task — задача (якщо не виконана — прийде ще раз наступного ранку);
  review — огляд метрик з лінками; checklist — періодична перевірка; todo — справа без дати; check — автоперевірка.
- \`when\` — розклад, часова зона ${user.timezone}. Бот перевіряє розклад **раз на годину**, тож час округлюється
  до цілої години — став \`09:00\`, а не \`09:15\`.
  Формати: \`щодня 09:00\` · \`будні 09:00\` · \`пт 17:00\` · \`вт,чт 11:00\` · \`сб,нд 10:00\` · \`щомісяця 1 10:00\` ·
  \`щомісяця 1,15\` · \`щороку 19.09 10:00\` · \`щогодини\` · \`кожні 3год\` · \`2026-10-24 10:00\` · \`cron 0 9 * * 1\` ·
  порожньо/відсутнє — без дати (для todo).
- \`body\` — текст (plain text, \`\\n\` для рядків). Команди й локальні шляхи — сюди.
- \`links\` — кнопки під повідомленням, тільки публічні https URL.
- \`options.doneLabel\` — підпис кнопки «готово»; \`options.snoozeHours\` — на скільки годин відкладати.
- \`escalate\` — повторити один раз наступного ранку, якщо не натиснуто «готово» (за замовчуванням true).
- \`check_type\` / \`check_config\` — для \`check\`: ${CHECK_TYPES.filter((type) => type === 'http' || type === 'rss').map((type) => `\`${type}\``).join(', ')}.
  http: \`url\`, \`expectStatus\` (200), \`maxMs\` (3000), \`contains\`, \`failuresBeforeAlert\`. rss: \`url\`, \`match\` (regex).`;
}
