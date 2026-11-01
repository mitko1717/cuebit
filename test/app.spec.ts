import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { Bot, type Transformer } from 'grammy';
import type { DataSource } from 'typeorm';
import type { User } from '../src/entities/user.entity';
import { ItemsService } from '../src/items/items.service';
import { TransferService, type ExportData } from '../src/items/transfer.service';
import { CheckAlertsService } from '../src/notifications/check-alerts.service';
import { DeliveryService } from '../src/notifications/delivery.service';
import { DueProcessor } from '../src/notifications/due-processor.service';
import { OccurrenceActionsService } from '../src/notifications/occurrence-actions.service';
import { OccurrencesService } from '../src/notifications/occurrences.service';
import { PlanService } from '../src/notifications/plan.service';
import { SchedulerService } from '../src/scheduler/scheduler.service';
import { BotService } from '../src/telegram/bot.service';
import { BOT } from '../src/telegram/telegram.constants';
import { UsersService } from '../src/users/users.service';

const databaseUrl = process.env.TEST_DATABASE_URL;
const describeDb = databaseUrl ? describe : describe.skip;

const ADMIN = 1001;
const STRANGER = 2002;

interface Sent {
  chatId: number;
  messageId: number;
  text: string;
  buttons: string[];
}

const sent: Sent[] = [];
const edits: { messageId: number; text: string }[] = [];
let nextMessageId = 1;
let healthStatus = 502;

const fakeTelegram: Transformer = async (_prev, method, payload) => {
  const body = payload as { chat_id?: number; text?: string; message_id?: number; reply_markup?: { inline_keyboard: { text: string }[][] } };

  if (method === 'sendMessage') {
    const messageId = nextMessageId++;
    const buttons = (body.reply_markup?.inline_keyboard ?? []).flat().map((button) => button.text);

    sent.push({ chatId: body.chat_id!, messageId, text: body.text!, buttons });
    return { ok: true, result: { message_id: messageId, date: 0, chat: { id: body.chat_id, type: 'private' } } } as never;
  }

  if (method === 'editMessageText') edits.push({ messageId: body.message_id!, text: body.text! });

  if (method === 'sendDocument') sent.push({ chatId: body.chat_id!, messageId: nextMessageId++, text: '[document]', buttons: [] });

  return { ok: true, result: true } as never;
};

const minutes = (n: number) => new Date(Date.now() + n * 60_000);
const lastText = () => sent.at(-1)?.text ?? '';

describeDb('cuebit (Postgres + fake Telegram)', () => {
  let app: INestApplicationContext;
  let dataSource: DataSource;
  let bot: Bot;
  let users: UsersService;
  let items: ItemsService;
  let due: DueProcessor;
  let actions: OccurrenceActionsService;
  let occurrences: OccurrencesService;
  let admin: User;
  let updateId = 1;

  async function say(text: string, from = ADMIN, extra: Record<string, unknown> = {}): Promise<string> {
    const command = text.startsWith('/') ? text.split(/\s/)[0] : '';
    const entities = command ? [{ type: 'bot_command', offset: 0, length: command.length }] : [];

    await bot.handleUpdate({
      update_id: updateId++,
      message: {
        message_id: updateId,
        date: 0,
        chat: { id: from, type: 'private' },
        from: { id: from, is_bot: false, first_name: 'T', language_code: from === ADMIN ? 'uk' : 'en' },
        text,
        entities,
        ...extra,
      },
    } as never);

    return lastText();
  }

  async function makeDue(key: string, user = admin) {
    await dataSource.query('update items set next_run_at = $3 where key = $1 and user_id = $2', [key, user.id, minutes(-1)]);
  }

  beforeAll(async () => {
    Object.assign(process.env, {
      BOT_TOKEN: '1:test',
      DATABASE_URL: databaseUrl,
      ADMIN_IDS: String(ADMIN),
      BOT_POLLING: 'false',
      TICK_CRON: '0 0 1 1 *',
    });

    globalThis.fetch = (async () => new Response('ok', { status: healthStatus })) as typeof fetch;

    const reset = new (await import('pg')).default.Client({ connectionString: databaseUrl });

    await reset.connect();
    await reset.query('drop schema public cascade; create schema public;');
    await reset.end();

    const fakeBot = new Bot('1:test', { botInfo: { id: 1, is_bot: true, first_name: 'N', username: 'n_bot' } as never });

    fakeBot.api.config.use(fakeTelegram);

    const { AppModule } = await import('../src/app.module');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(BOT)
      .useValue(fakeBot)
      .compile();

    app = await moduleRef.init();
    bot = app.get(BOT);
    dataSource = app.get(getDataSourceToken());
    users = app.get(UsersService);
    items = app.get(ItemsService);
    due = app.get(DueProcessor);
    actions = app.get(OccurrenceActionsService);
    occurrences = app.get(OccurrencesService);
    app.get(BotService).setup();
  });

  afterAll(async () => {
    await app?.close();
  });

  test('onboarding: /start registers, sends welcome, creates the digest', async () => {
    const reply = await say('/start');

    admin = (await users.findByTelegramId(ADMIN))!;

    assert.match(reply, /Привіт/);
    assert.equal(admin.role, 'admin');
    assert.equal((await items.findByKey(admin.id, 'digest-daily'))?.cron, '0 8 * * *');
  });

  test('seed import is idempotent and stores project context', async () => {
    const data = JSON.parse(readFileSync('seed/seed.json', 'utf8')) as ExportData;
    const transfer = app.get(TransferService);
    const first = await transfer.import(admin, data);
    const second = await transfer.import(admin, data);
    const exported = await transfer.export(admin);

    assert.equal(first.created, data.items.length - 1, 'digest already existed');
    assert.equal(second.created, 0);
    assert.equal(second.updated, data.items.length);
    assert.match(exported.projects.find((project) => project.slug === 'pdr')!.context!, /База 2026-10-21/);

    const weekdays = await items.findByKey(admin.id, 'pdr-video-weekdays');

    assert.equal(weekdays?.cron, '0 9 * * 1-5');
    assert.equal((await items.findByKey(admin.id, 'pdr-video-weekend'))?.cron, '0 9 * * 0,6');

    await dataSource.query('update items set next_run_at = null');
  });

  test('reminder: buttons, done, next run in the future', async () => {
    await makeDue('pdr-video-weekdays');
    await due.processDue(new Date());

    const message = sent.at(-1)!;

    assert.match(message.text, /🎬 ПДР Тести · відео дня/);
    assert.match(message.text, /2–3 нові/);
    assert.match(message.text, /localhost:8000/);
    assert.deepEqual(message.buttons, ['TikTok Studio', 'YouTube Studio', 'Instagram', '✅ Опубліковано', '⏰ +3 год', '⏰ Завтра']);

    const item = await items.findByKey(admin.id, 'pdr-video-weekdays');
    const [occurrence] = await occurrences.open(item!.id);

    assert.ok(item!.nextRunAt! > new Date());
    assert.equal(occurrence.escalateAt, null, 'daily video has no escalation');
    assert.equal(await actions.act(admin, occurrence.id, 'done'), 'Зроблено ✅');
    assert.match(edits.at(-1)!.text, /✅ Зроблено/);
  });

  test('a new run marks the previous unfinished one as missed', async () => {
    await makeDue('pdr-video-weekdays');
    await due.processDue(new Date());
    await makeDue('pdr-video-weekdays');
    await due.processDue(new Date());

    const item = await items.findByKey(admin.id, 'pdr-video-weekdays');
    const history = await occurrences.history(admin.id, 2, item!.id);

    assert.deepEqual(history.map((row) => row.status), ['sent', 'missed']);
  });

  test('task: escalates exactly once, snooze re-sends, done closes the one-off', async () => {
    await say('/add\nпроєкт: pdr\nтип: task\nколи: 2год\nназва: перевірити деплой\nлінк: Railway | https://railway.com\nтекст:\nрядок 1\nрядок 2');

    const [item] = await dataSource.query(`select id from items where title = 'перевірити деплой'`);
    const task = await items.get(admin.id, item.id);

    assert.equal(task.body, 'рядок 1\nрядок 2');

    await dataSource.query('update items set next_run_at = null where id <> $1', [task.id]);
    await dataSource.query('update items set next_run_at = $2 where id = $1', [task.id, minutes(-1)]);

    const scheduler = app.get(SchedulerService);

    await scheduler.tick(new Date());

    const [occurrence] = await occurrences.open(task.id);
    const mine = () => sent.filter((message) => message.text.includes('перевірити деплой')).length;
    const before = mine();
    const later = new Date(occurrence.escalateAt!.getTime() + 60_000);

    await scheduler.tick(later);
    await scheduler.tick(new Date(later.getTime() + 86_400_000));

    assert.equal(mine(), before + 1, 'escalated once');
    assert.match(lastText(), /🔁 Нагадую ще раз/);

    await actions.act(admin, occurrence.id, 'snz', '2');
    await scheduler.tick(minutes(60));
    assert.equal((await occurrences.find(admin.id, occurrence.id))?.status, 'snoozed');

    await scheduler.tick(minutes(125));
    assert.equal((await occurrences.find(admin.id, occurrence.id))?.status, 'sent');
    assert.match(lastText(), /⏰ Відкладене/);

    await actions.act(admin, occurrence.id, 'done');

    const closed = await items.get(admin.id, task.id);

    assert.ok(closed.doneAt);
    assert.equal(closed.active, false);
  });

  test('http check: one alert after 2 failures, then recovery; mute silences', async () => {
    const before = sent.length;

    healthStatus = 502;

    for (let run = 0; run < 4; run += 1) {
      await makeDue('pdr-check-api-health');
      await due.processDue(new Date());
    }

    const alerts = sent.slice(before);

    assert.equal(alerts.length, 1);
    assert.match(alerts[0].text, /502/);
    assert.match(alerts[0].text, /2 перевірки поспіль/);
    assert.deepEqual(alerts[0].buttons.slice(-3), ['👀 Беру', '🔕 3 год', '🔕 1 день']);

    healthStatus = 200;
    await makeDue('pdr-check-api-health');
    await due.processDue(new Date());
    assert.match(lastText(), /✅ Відновлено/);

    const check = await items.findByKey(admin.id, 'pdr-check-api-health');

    await items.setMute(check!, minutes(60));
    healthStatus = 500;

    const silentBefore = sent.length;

    for (let run = 0; run < 3; run += 1) {
      await makeDue('pdr-check-api-health');
      await due.processDue(new Date());
    }

    assert.equal(sent.length, silentBefore);
    healthStatus = 200;
  });

  test('digest shows plan, todos and check state', async () => {
    const plan = await app.get(PlanService).plan(admin, new Date(), 7);

    assert.match(plan, /відео дня/);
    assert.match(plan, /огляд тижня/);

    await makeDue('digest-daily');
    await due.processDue(new Date());

    const digest = lastText();

    assert.match(digest, /☀️ План на день/);
    assert.match(digest, /Справи без дати/);
    assert.match(digest, /Railway відновив білди/);
    assert.match(digest, /Автоперевірки|тривозі/);
  });

  test('commands', async () => {
    assert.match(await say('/project quiz 🧠 Quiz Network'), /Quiz Network/);
    assert.match(await say('/plink quiz Сайт | https://quiz.example.com'), /Додав/);
    assert.match(await say('/context quiz Оновлено: 2026-10-22\n## Що це\nКвіз-мережа'), /Контекст Quiz Network оновлено/);
    assert.match(await say('/context quiz'), /Квіз-мережа/);
    assert.match(await say('/projects'), /quiz.*контекст/s);

    await say('/prompt pdr');
    assert.equal(sent.at(-2)?.text, '[document]');
    assert.match(lastText(), /Промпт для AI-агента/);

    assert.match(await say('/remind 2год | купити домен'), /Нагадаю .*#\d+/);
    assert.match(await say('/todo quiz: налаштувати аналітику'), /Записав справу/);
    assert.match(await say('/today'), /Сьогодні/);
    assert.match(await say('/plan 7'), /План на 7/);
    assert.match(await say('/list quiz'), /налаштувати аналітику/);
    assert.match(await say('/add\nназва: '), /Потрібна назва/);
    assert.match(await say('/remind колись | x'), /Не розумію/);
    assert.match(await say('/tz Mars/Base'), /Невідома часова зона/);
    assert.match(await say('/settings'), /Europe\/Kyiv/);
    assert.match(await say('/guide'), /Звідки брати контекст/);
  });

  test('commands pasted as a code block still work', async () => {
    const codeBlock = (text: string) => ({ entities: [{ type: 'pre', offset: 0, length: text.length }] });

    assert.match(await say('/today', ADMIN, codeBlock('/today')), /Сьогодні/);
    assert.match(await say('/plan 7', ADMIN, codeBlock('/plan 7')), /План на 7/);
    assert.match(await say('/settings@n_bot', ADMIN, { entities: [] }), /Europe\/Kyiv/);
  });

  test('edit / link / on-off / del', async () => {
    await say('/add\nтип: огляд\nколи: пн 10:00\nназва: тест-огляд');

    const [row] = await dataSource.query(`select id from items where title = 'тест-огляд'`);

    assert.match(await say(`/edit ${row.id} коли пт 17:00`), /Оновив/);
    assert.equal((await items.get(admin.id, row.id)).cron, '0 17 * * 5');
    assert.match(await say(`/link ${row.id} Bing | https://bing.com`), /Посилань у #\d+: 1/);
    assert.match(await say(`/off ${row.id}`), /Вимкнено/);
    assert.match(await say(`/on ${row.id}`), /Увімкнено/);
    assert.match(await say(`/del ${row.id}`), /Видалено/);
  });

  test('reply to a notification is saved as a note', async () => {
    const item = await items.findByKey(admin.id, 'pdr-growth-weekly');
    const occurrence = await app.get(DeliveryService).fire(item!, admin);
    const stored = await occurrences.find(admin.id, occurrence.id);

    await say('масштабувати TikTok', ADMIN, {
      reply_to_message: { message_id: stored!.messageId, date: 0, chat: { id: ADMIN, type: 'private' } },
    });

    assert.equal((await occurrences.find(admin.id, occurrence.id))?.notes[0]?.text, 'масштабувати TikTok');
    assert.match(await say('/history'), /масштабувати TikTok/);
  });

  test('multi-user: open registration, isolation, admin-only checks, SSRF guard', async () => {
    const welcome = await say('/start', STRANGER);
    const stranger = (await users.findByTelegramId(STRANGER))!;

    assert.match(welcome, /Hi! I'm Cuebit/);
    assert.equal(stranger.role, 'user');
    assert.equal(stranger.language, 'en');

    const adminItem = await items.findByKey(admin.id, 'pdr-growth-weekly');

    assert.match(await say(`/show ${adminItem!.id}`, STRANGER), /No item/);
    assert.match(await say('/list', STRANGER), /Daily plan/);
    assert.doesNotMatch(await say('/list', STRANGER), /ПДР/);

    const sqlCheck = '/add\nтип: check\nколи: щогодини\nназва: db\nперевірка: sql\nконфіг: {"urlEnv":"X","query":"select 1","alertIf":{"op":"lt","value":1}}';

    assert.match(await say(sqlCheck, STRANGER), /admin only/);

    await say('/add\nтип: check\nколи: щогодини\nназва: internal\nперевірка: http\nконфіг: {"url":"http://127.0.0.1:5432"}', STRANGER);

    const internal = (await items.list(stranger.id, { kind: 'check' }))[0];
    const result = await app.get(CheckAlertsService).run(internal, stranger);

    assert.equal(result.ok, false);
    assert.match(result.text, /Internal addresses/);

    // Button presses on someone else's notification do nothing.
    const adminOccurrence = (await occurrences.history(admin.id, 1))[0];

    assert.match(await actions.act(stranger, adminOccurrence.id, 'done'), /Not found/);
  });

  test('blocked user stops receiving and is skipped by the scheduler', async () => {
    const stranger = (await users.findByTelegramId(STRANGER))!;

    await users.markBlocked(stranger.id);
    await dataSource.query('update items set next_run_at = $2 where user_id = $1', [stranger.id, minutes(-1)]);

    const before = sent.filter((message) => message.chatId === STRANGER).length;

    await due.processDue(new Date());
    assert.equal(sent.filter((message) => message.chatId === STRANGER).length, before);

    await say('/today', STRANGER);
    assert.equal((await users.findByTelegramId(STRANGER))?.blockedAt, null, 'coming back unblocks');
  });

  test('language: /lang switches replies, buttons and errors', async () => {
    assert.match(await say('/settings', STRANGER), /Settings/);
    assert.match(await say('/remind someday | x', STRANGER), /Can't parse/);
    assert.match(await say('/lang uk', STRANGER), /Мову змінено/);
    assert.match(await say('/settings', STRANGER), /Налаштування/);
    assert.match(await say('/remind колись | x', STRANGER), /Не розумію/);

    const english = (await users.findByTelegramId(STRANGER))!;

    await users.setLanguage(english, 'en');

    const item = (await items.list(english.id, { kind: 'digest' }))[0];

    await app.get(DeliveryService).fire({ ...item, kind: 'task' }, english);
    assert.deepEqual(sent.at(-1)!.buttons.slice(-3), ['✅ Done', '⏰ +2 h', '⏰ Tomorrow']);
  });
});
