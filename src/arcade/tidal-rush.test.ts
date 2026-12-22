import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { tidalRush } from '../../worker/tidal-rush.js'
import {
  dayKey,
  dailyStage,
  encode
} from '../../prototypes/tidal-rush/tracks.js'
import { newRace, step } from '../../prototypes/tidal-rush/race.js'

const day = dayKey()
const origin = 'https://localhost'
const url = origin + '/api/tidal-rush'
function drive(boost: boolean) {
  const race = newRace(dailyStage(day))
  const input = { turn: 0, brake: false, boost }
  let proof = ''
  while (!race.done && race.time < 160) {
    step(race, input, 1 / 120)
    proof += encode(input)
  }
  return proof
}
test('daily times are replayed, scoped to UTC and only the personal best is public', async () => {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('migrations/0005_tidal_rush.sql', 'utf8'))
  const d1 = {
    prepare(sql: string) {
      const stmt = db.prepare(sql)
      return {
        bind: (...args: (string | number)[]) => ({
          all: () => ({ results: stmt.all(...args) })
        })
      }
    },
    batch: (queries: { all: () => unknown }[]) => queries.map(q => q.all())
  }
  const token = crypto.randomUUID()
  const submit = (proof: string, override = {}, source = origin) =>
    tidalRush(
      new Request(url, {
        method: 'POST',
        headers: { origin: source, 'content-type': 'application/json' },
        body: JSON.stringify({ day, token, proof, ticks: 1, ...override })
      }),
      d1
    )
  const fast = drive(true),
    slow = drive(false)
  assert(fast.length < slow.length)
  for (const proof of [fast.slice(1), fast + 'B', fast.slice(1) + 'D', '']) {
    assert.equal((await submit(proof)).status, 400)
  }
  assert.equal((await submit(fast, { day: '2000-01-01' })).status, 400)
  assert.equal((await submit(fast, {}, 'https://other.example')).status, 403)
  assert.equal((await submit('B'.repeat(30001))).status, 413)
  for (const proof of [slow, fast, slow]) {
    assert.equal((await (await submit(proof)).json()).rank, 1)
  }
  assert.equal(
    (await (await submit(slow, { token: crypto.randomUUID() })).json()).rank,
    2
  )
  const { rows } = await (await tidalRush(new Request(url), d1)).json()
  assert.deepEqual(
    rows.map((r: { ticks: number }) => r.ticks),
    [fast.length, slow.length]
  )
  assert.deepEqual(Object.keys(rows[0]).sort(), ['driver', 'ticks'])
  assert.match(rows[0].driver, /^Pilot [0-9A-F]{6}$/)
  db.close()
})
