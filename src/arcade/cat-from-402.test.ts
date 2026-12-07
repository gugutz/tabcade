import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APARTMENTS,
  OBJECTS,
  buildNight,
  dayKey,
  validAnswers,
  validDay
} from '../../public/arcade/cat-from-402/puzzle.js';
import { strings } from '../../public/arcade/cat-from-402/strings.js';

test('published dates stay replayable across locales and local midnights', () => {
  assert.equal(dayKey(new Date('2026-12-06T22:00:00-03:00')), '2026-12-07');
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
