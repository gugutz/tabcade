import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APARTMENTS,
  OBJECTS,
  ROUNDS,
  buildNight,
  dayKey,
  isMessy,
  validAnswers,
  validDay
} from '../../public/arcade/cat-from-402/puzzle.js';
import { strings } from '../../public/arcade/cat-from-402/strings.js';

test('published dates stay replayable across locales and local midnights', () => {
  assert.equal(dayKey(new Date(2026, 11, 6, 23, 59)), '2026-12-06');
  assert.equal(dayKey(new Date(2026, 11, 7, 0, 0)), '2026-12-07');
  for (const value of ['yesterday', '2026-02-29', '', '2026-1-01']) assert.equal(validDay(value), false);
  assert.equal(validDay('2024-02-29'), true);
  const night = buildNight('2026-12-06');
  assert.deepEqual(
    night.map(r => [r.target, r.rooms.find(room => room.number === r.target).object]),
    [
      [302, 'picture'],
      [401, 'yarn'],
      [202, 'plant']
    ]
  );
  assert.notDeepEqual(night, buildNight('2026-12-07'));
  assert.equal(
    validAnswers(
      night.map(r => r.target),
      night
    ),
    true
  );
  assert.equal(validAnswers([night[0].rooms.find(r => !r.lit).number], night), false);
  assert.equal(validAnswers([999], night), false);
  assert.equal(validAnswers([101, 101, 101, 101], night), false);
});

test('each round has a visible change and every object has two distinct localized descriptions', () => {
  for (let d = 1; d <= 31; d++) {
    const night = buildNight('2026-12-' + String(d).padStart(2, '0'));
    assert.equal(new Set(night.map(r => r.target)).size, 3);
    night.forEach(({ rooms, target }, i) => {
      assert.deepEqual(
        rooms.map(r => r.number),
        APARTMENTS
      );
      assert.equal(rooms.filter(r => r.lit).length, 4 + 2 * i);
      assert(rooms.find(r => r.number === target).lit);
      assert.equal(new Set(rooms.map(r => r.object)).size, OBJECTS.length);
    });
  }
  for (const lang of Object.values(strings)) {
    for (const item of OBJECTS) {
      assert.equal(lang.items[item].length, 2);
      assert.notEqual(...lang.items[item]);
    }
  }
});

test('the final scene gives no unique messy or tidy window and only the target flips', () => {
  const directions = Array.from({ length: ROUNDS }, () => new Set<boolean>());
  for (let d = 0; d < 365; d++) {
    const date = new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10);
    const night = buildNight(date);
    assert.deepEqual(night, buildNight(date));
    for (const [i, { rooms, target }] of night.entries()) {
      const visible = rooms.filter(room => room.lit);
      const before = visible.map(room => isMessy(room, target, 'study'));
      const after = visible.map(room => isMessy(room, target, 'pick'));
      assert(before.includes(true) && before.includes(false));
      assert.equal(after.filter(Boolean).length, visible.length / 2);
      assert.deepEqual(
        visible.filter((_, j) => before[j] !== after[j]).map(room => room.number),
        [target]
      );
      assert.deepEqual(
        visible.map(room => isMessy(room, target, 'reveal')),
        after
      );
      directions[i].add(visible.find(room => room.number === target).startsMessy);
    }
  }
  for (const observed of directions) assert.equal(observed.size, 2);
});
