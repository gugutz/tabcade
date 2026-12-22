import { cars, cups, dayKey, dailyStage } from './tracks.js'
import { order, points } from './race.js'
export const key = 'tidal-rush-1'
export function career() {
  let data
  try {
    data = JSON.parse(localStorage.getItem(key))
  } catch {}
  const state = {
    xp: 0,
    car: 0,
    stage: 0,
    level: 1,
    best: {},
    trophies: {},
    effects: true,
    music: true
  }
  if (!data || !Number.isInteger(data.xp) || data.xp < 0) return state
  state.xp = data.xp
  if (Number.isInteger(data.car) && cars[data.car]?.cost <= state.xp)
    state.car = data.car
  if (Number.isInteger(data.stage) && data.stage >= 0 && data.stage < 12)
    state.stage = data.stage
  if ([0, 1, 2].includes(data.level)) state.level = data.level
  for (const field of ['best', 'trophies'])
    if (data[field] && typeof data[field] === 'object')
      state[field] = data[field]
  state.effects = data.effects !== false
  state.music = data.music !== false
  return state
}
export function save(data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
export function lineup(type, stage, profile, course) {
  const day = dayKey()
  const list =
    type === 'cup'
      ? cups[course.family].stages
      : type === 'daily'
        ? [dailyStage(day)]
        : [stage]
  return {
    type,
    list,
    day,
    index: 0,
    scores: [0, 0, 0, 0],
    car: type === 'daily' ? 0 : profile.car,
    level: type === 'daily' ? 1 : profile.level
  }
}
export function record(run, race, course, profile) {
  const list = order(race),
    position = list.indexOf(0)
  if (run.type === 'cup') list.forEach((id, i) => (run.scores[id] += points[i]))
  const standings = list.slice().sort((a, b) => run.scores[b] - run.scores[a])
  const final = run.index === run.list.length - 1
  const distance = Math.floor(race.laps * course.finish + race.s)
  const reward = race.endless
    ? Math.min(20, Math.floor(distance / 600))
    : points[position] + run.level
  const unlocked = cars.filter(
    c => profile.xp < c.cost && profile.xp + reward >= c.cost
  )
  profile.xp += reward
  if (run.type === 'cup' && final) {
    const k = course.family + '-' + run.level
    profile.trophies[k] = Math.min(
      profile.trophies[k] || 5,
      standings.indexOf(0) + 1
    )
  }
  const k =
    run.type === 'daily'
      ? 'daily-' + run.day
      : race.endless
        ? 'endless-' + race.stage + '-' + run.level
        : race.stage + '-' + run.level
  const value = race.endless ? distance : race.time
  const best =
    !profile.best[k] ||
    (race.endless ? value > profile.best[k] : value < profile.best[k])
  if (best) profile.best[k] = value
  return {
    standings,
    position,
    final,
    distance,
    reward,
    unlocked,
    best,
    value,
    record: profile.best[k]
  }
}
