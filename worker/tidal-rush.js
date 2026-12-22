import { newRace, step } from '../prototypes/tidal-rush/race.js'
import { dailyStage, dayKey, decode } from '../prototypes/tidal-rush/tracks.js'

const json = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' }
  })
const inputs = Object.fromEntries(
  [...'ABCEFGIJKMNO'].map(code => [code, decode(code)])
)

export function verify(day, proof) {
  if (
    typeof proof !== 'string' ||
    proof.length < 6000 ||
    proof.length > 28800 ||
    /[^ABCEFGIJKMNO]/.test(proof)
  )
    return false
  const race = newRace(dailyStage(day), 1, 0)
  for (let i = 0; i < proof.length; i++) {
    step(race, inputs[proof[i]], 1 / 120)
    if (race.done) return i === proof.length - 1
  }
  return false
}

export async function tidalRush(request, db) {
  const day = dayKey()
  let rank
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== new URL(request.url).origin)
      return json({ error: 'origin' }, 403)
    if (
      request.headers.get('Content-Type')?.split(';')[0] !== 'application/json'
    )
      return json({ error: 'type' }, 415)
    if (
      !(Number(request.headers.get('Content-Length')) <= 30000) ||
      !request.body
    )
      return json({ error: 'size' }, 413)
    let data
    try {
      const reader = request.body.getReader()
      const bytes = new Uint8Array(30000)
      let n = 0
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        if (n + value.length > bytes.length) return json({ error: 'size' }, 413)
        bytes.set(value, n)
        n += value.length
      }
      data = JSON.parse(new TextDecoder().decode(bytes.subarray(0, n)))
    } catch {
      return json({ error: 'json' }, 400)
    }
    if (
      data?.day !== day ||
      typeof data.token !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
        data.token
      ) ||
      !verify(day, data.proof)
    )
      return json({ error: 'invalid run' }, 400)

    // A different alias each day. Neither the replay nor the device token is stored.
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(day + data.token)
    )
    const player = Array.from(new Uint8Array(digest).slice(0, 16), b =>
      b.toString(16).padStart(2, '0')
    ).join('')
    const results = await db.batch([
      db.prepare('DELETE FROM tidal_times WHERE day < ?').bind(day),
      db
        .prepare(
          `INSERT INTO tidal_times(day,player,ticks) VALUES(?,?,?)
        ON CONFLICT(day,player) DO UPDATE SET ticks = min(ticks,excluded.ticks)`
        )
        .bind(day, player, data.proof.length),
      db
        .prepare(
          `SELECT COUNT(*)+1 AS place FROM tidal_times
        WHERE day=? AND ticks < (SELECT ticks FROM tidal_times WHERE day=? AND player=?)`
        )
        .bind(day, day, player)
    ])
    rank = results[2].results[0].place
  } else if (request.method !== 'GET') return json({ error: 'method' }, 405)
  const { results: rows } = await db
    .prepare(
      `SELECT 'Pilot '||upper(substr(player,1,6)) AS driver, ticks
    FROM tidal_times WHERE day=? ORDER BY ticks,player LIMIT 5`
    )
    .bind(day)
    .all()
  return json({ day, rank, rows })
}
