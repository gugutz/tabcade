import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dailyProgress, streak, week } from './progress.ts';

const T = '2026-12-21'; // a Monday
const back = (...n: number[]) => n.map((i) => addDays(T, -i));

test('streak', () => {
  assert.equal(streak([], T), 0);
  assert.equal(streak(back(0), T), 1);
  assert.equal(streak(back(1, 2), T), 2, 'today still pending');
  assert.equal(streak(back(0, 1, 3, 4), T), 4, 'one miss forgiven');
  assert.equal(streak(back(0, 2, 4), T), 2, 'second miss in a week ends it');
  assert.equal(streak(back(0, 3), T), 1, 'two days in a row missed end it');
  assert.equal(streak(back(2, 3), T), 2, 'yesterday missed, today pending');
  assert.equal(streak(back(4, 5), T), 0);
});
test('week starts on Monday and crosses the year', () => {
  assert.deepEqual([week(T)[0], week(T)[6]], ['2026-12-21', '2026-12-27']);
  assert.deepEqual([week('2027-01-03')[0], week('2027-01-03')[6]], ['2026-12-28', '2027-01-03']);
});
test('progress reads the keys the games write', () => {
  const data: Record<string, any> = { ['tabcade.metro.v1.' + T]: { completed: 2 }, ['tabcade.pilot.v1.' + T]: [1, 1, 1, 1, 1], ['tabwing-best-' + T]: { tries: 2, best: 9 } };
  const p = dailyProgress((k) => data[k] ?? null, T);
  assert.deepEqual(p['last-metro'], { played: true, done: false, label: '2/3' });
  assert.equal(p['pocket-pilot'].done, true);
  assert.equal(p.tabwing.label, '9');
  assert.equal(p.tabword.played, false);
});
