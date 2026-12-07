// A date and round always produce the same windows in either language.
export const APARTMENTS = [401, 402, 301, 302, 201, 202, 101, 102];
export const OBJECTS = ['plant', 'books', 'lamp', 'yarn', 'picture', 'cup', 'radio', 'laundry'];
export const ROUNDS = 3;
export function dayKey(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-');
}

export function validDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function shuffle(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildNight(day) {
  let seed = Number(day.replaceAll('-', ''));
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const targets = shuffle(APARTMENTS, random).slice(0, ROUNDS);
  const night = targets.map((target, round) => {
    const lights = shuffle(
      APARTMENTS.filter(n => n !== target),
      random
    ).slice(0, 3 + round * 2);
    const objects = shuffle(OBJECTS, random);
    return {
      target,
      rooms: APARTMENTS.map((number, i) => ({
        number,
        lit: number === target || lights.includes(number),
        object: objects[i],
        color: Math.floor(random() * 5),
        flip: random() < 0.5,
        decor: Math.floor(random() * 4)
      }))
    };
  });

  // Balance the *answer* scene. Starting exactly half messy would leave a telltale
  // majority after the change. Keep the existing daily rooms and targets replayable.
  for (const { rooms, target } of night) {
    const lit = rooms.filter(room => room.lit);
    const messyAfter = new Set(shuffle(lit, random).slice(0, lit.length / 2));
    for (const room of rooms) {
      room.startsMessy = messyAfter.has(room) !== (room.number === target);
    }
  }
  return night;
}

export function isMessy(room, target, phase) {
  const flipped = room.number === target && (phase === 'pick' || phase === 'reveal' || phase === 'done');
  return room.startsMessy !== flipped;
}

export function validAnswers(value, night) {
  return (
    Array.isArray(value) &&
    value.length <= ROUNDS &&
    value.every((n, i) => night[i].rooms.some(r => r.lit && r.number === n))
  );
}
