import assert from 'node:assert/strict';
import { DateTime } from 'luxon';
import { cronRunsBetween, nextMorning, parseWhen, ScheduleError } from '../src/common/schedule';

const tz = 'Europe/Kyiv';
// Thu 2026-10-22 10:09 Kyiv
const now = DateTime.fromISO('2026-10-22T10:09', { zone: tz }).toJSDate();
const ctx = { tz, now, defaultHour: 10 };

function local(date: Date): string {
  return DateTime.fromJSDate(date).setZone(tz).toFormat('yyyy-MM-dd HH:mm');
}

function cronOf(input: string): string {
  const parsed = parseWhen(input, ctx);

  assert.equal(parsed.type, 'cron', input);

  return (parsed as { cron: string }).cron;
}

function onceOf(input: string): string {
  const parsed = parseWhen(input, ctx);

  assert.equal(parsed.type, 'once', input);

  return local((parsed as { runAt: Date }).runAt);
}

test('recurring schedules', () => {
  assert.equal(cronOf('щодня 18:00'), '0 18 * * *');
  assert.equal(cronOf('daily 9:05'), '5 9 * * *');
  assert.equal(cronOf('будні 09:00'), '0 9 * * 1-5');
  assert.equal(cronOf('пт 17:00'), '0 17 * * 5');
  assert.equal(cronOf('вт,чт 11:00'), '0 11 * * 2,4');
  assert.equal(cronOf('mon+fri'), '0 10 * * 1,5');
  assert.equal(cronOf('щомісяця 1 10:00'), '0 10 1 * *');
  assert.equal(cronOf('щомісяця 1,15 10:00'), '0 10 1,15 * *');
  assert.equal(cronOf('щороку 19.09 10:00'), '0 10 19 9 *');
  assert.equal(cronOf('кожні 10хв'), '*/10 * * * *');
  assert.equal(cronOf('кожні 2 год'), '0 */2 * * *');
  assert.equal(cronOf('щогодини'), '0 * * * *');
  assert.equal(cronOf('cron 30 8 * * 1'), '30 8 * * 1');
  assert.equal(cronOf('0 18 * * *'), '0 18 * * *');
});

test('one-off schedules', () => {
  assert.equal(onceOf('2026-10-24 10:00'), '2026-10-24 10:00');
  assert.equal(onceOf('2026-10-24'), '2026-10-24 10:00');
  assert.equal(onceOf('24.10 15:30'), '2026-10-24 15:30');
  assert.equal(onceOf('01.03'), '2027-03-01 10:00');
  assert.equal(onceOf('завтра'), '2026-10-23 10:00');
  assert.equal(onceOf('завтра 08:15'), '2026-10-23 08:15');
  assert.equal(onceOf('сьогодні 20:00'), '2026-10-22 20:00');
  assert.equal(onceOf('18:00'), '2026-10-22 18:00');
  assert.equal(onceOf('09:00'), '2026-10-23 09:00');
  assert.equal(onceOf('2год'), '2026-10-22 12:09');
  assert.equal(onceOf('30 хв'), '2026-10-22 10:39');
  assert.equal(onceOf('3d'), '2026-10-25 10:09');
});

test('undated and invalid', () => {
  assert.deepEqual(parseWhen('', ctx), { type: 'none' });
  assert.deepEqual(parseWhen('без дати', ctx), { type: 'none' });
  assert.throws(() => parseWhen('колись потім', ctx), ScheduleError);
  assert.throws(() => parseWhen('щодня 25:00', ctx), ScheduleError);
  assert.throws(() => parseWhen('кожні 90хв', ctx), ScheduleError);
});

test('cron runs respect Kyiv time across DST change (2026-10-25)', () => {
  const from = DateTime.fromISO('2026-10-24T00:00', { zone: tz }).toJSDate();
  const to = DateTime.fromISO('2026-10-27T00:00', { zone: tz }).toJSDate();
  const runs = cronRunsBetween('0 18 * * *', tz, from, to).map(local);

  assert.deepEqual(runs, ['2026-10-24 18:00', '2026-10-25 18:00', '2026-10-26 18:00']);
});

test('escalation goes to next morning, at least 4h later', () => {
  const evening = DateTime.fromISO('2026-10-23T17:00', { zone: tz }).toJSDate();
  const earlyMorning = DateTime.fromISO('2026-10-23T07:00', { zone: tz }).toJSDate();

  assert.equal(local(nextMorning(evening, tz, 9, 30)), '2026-10-24 09:30');
  assert.equal(local(nextMorning(earlyMorning, tz, 9, 30)), '2026-10-24 09:30');
});
