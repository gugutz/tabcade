// Daily progress and the weekly card. Reads the keys the games already write; stores only its own days.
type Read = (key: string) => any;
export interface Progress { played: boolean; done: boolean; label: string }

export const dayKey = (d = new Date()) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
export const addDays = (day: string, n: number) => {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return dayKey(d);
};

export function dailyProgress(read: Read, day: string): Record<string, Progress> {
  const legs = (n: number | undefined, total: number): Progress =>
    ({ played: !!n, done: n === total, label: n ? n + '/' + total : '' });
  const trip = read('tabcade.metro.v1.' + day);
  const word = read('tabword-game-' + day);
  const wing = read('tabwing-best-' + day);
  const board = read('tabcade-2048-bestScore-daily-' + day);
  return {
    'cat-from-402': legs(read('tabcade.cat402.v2.' + day)?.length, 3),
    'last-metro': legs(trip?.completed, 3),
    'pocket-pilot': legs(read('tabcade.pilot.v1.' + day)?.length, 5),
    tabword: { played: !!word?.guesses?.length, done: !!word?.finished, label: word?.guesses?.length ? word.guesses.length + '/6' : '' },
    // Endless games count as done once there is a score to beat.
    tabwing: { played: !!wing?.tries, done: !!wing?.tries, label: wing?.tries ? String(wing.best) : '' },
    '2048-daily': { played: !!board, done: !!board, label: board ? String(board) : '' },
  };
}

// Days played in a row. Today never breaks it, and one missed day per week is forgiven.
export function streak(days: string[], today: string): number {
  const set = new Set(days);
  let count = 0, lastMiss = -Infinity;
  for (let i = 0; ; i++) {
    if (set.has(addDays(today, -i))) { count++; continue; }
    if (i === 0) continue;
    if (i - lastMiss < 7 || !set.has(addDays(today, -i - 1))) return count;
    lastMiss = i;
  }
}

// Monday to Sunday of the current week.
export const week = (today: string) => {
  const back = (new Date(today + 'T12:00:00').getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addDays(today, i - back));
};

export const PAINTS = [
  { id: 'yellow', color: '#ffc71f', need: 0 },
  { id: 'mint', color: '#5fe0b4', need: 3 },
  { id: 'pink', color: '#ff9fc0', need: 7 },
  { id: 'sky', color: '#86cdff', need: 14 },
];
