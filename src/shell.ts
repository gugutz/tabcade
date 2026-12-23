// Header search, the weekly card and paint. Saved games live in library/client.ts, recent ones in recent.ts.
import { addDays, dailyProgress, dayKey, PAINTS, streak, week } from './progress';
import { recentGames } from './recent';

const pt = document.documentElement.lang === 'pt-BR';
export const L = (br: string, en: string) => (pt ? br : en);
interface Hit { title: string; href: string; genre: string; genreId: string; daily: boolean; indie: boolean; pic: string; text: string }

const read = (key: string) => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const list = (key: string): string[] => { const v = read(key); return Array.isArray(v) ? v.filter((s) => typeof s === 'string') : []; };
const DAYS = 'tabcade.fichas', PAINT = 'tabcade.paint';

let index: Promise<Hit[]> | undefined;
export const catalog = (): Promise<Hit[]> => (index ??= fetch((pt ? '/pt' : '') + '/catalog.json')
  .then((r) => { if (!r.ok) throw Error(String(r.status)); return r.json(); })
  .catch((e) => { index = undefined; throw e; }));

export function tile(g: Hit) {
  const li = document.createElement('li');
  li.className = 'tile';
  li.innerHTML = '<a><span class="pic"><img alt="" loading="lazy"></span><b></b><small></small></a>';
  li.querySelector('a')!.href = g.href;
  li.querySelector('img')!.src = g.pic;
  li.querySelector('b')!.textContent = g.title;
  li.querySelector('small')!.textContent = g.genre;
  if (g.indie || g.daily) {
    const flag = document.createElement('span');
    flag.className = g.indie ? 'flag out' : 'flag';
    flag.textContent = g.indie ? 'Indie ↗' : L('Todo dia', 'Daily');
    li.querySelector('.pic')!.append(flag);
  }
  return li;
}

export async function fillRecent(row: HTMLElement) {
  const slugs = recentGames(), all = slugs.length ? await catalog().catch(() => []) : [];
  const games = slugs.flatMap((slug) => all.find((g) => g.href.endsWith('/play/' + slug)) ?? []);
  row.querySelector('ul')!.replaceChildren(...games.map(tile));
  row.hidden = !games.length;
}

// Weekly card
const DAILY = JSON.parse(document.body.dataset.daily!) as { slug: string; title: string; href: string }[];
export const nextDaily = (except?: string) => { const p = dailyProgress(read, dayKey()); return DAILY.find((g) => !p[g.slug]?.played && g.slug !== except); };

function refresh() {
  const now = dayKey(), done = dailyProgress(read, now);
  let days = list(DAYS), earned = false;
  if (!days.includes(now) && Object.values(done).some((p) => p.played)) {
    write(DAYS, days = [...days, now]);
    earned = true;
  }
  const run = streak(days, now), total = days.length;
  for (const el of document.querySelectorAll('[data-streak]')) el.textContent = String(run);
  for (const el of document.querySelectorAll<HTMLElement>('[data-progress]')) {
    const p = done[el.dataset.progress!];
    el.hidden = !p?.played;
    el.textContent = p?.done ? '✓' : p?.label ?? '';
  }
  for (const el of document.querySelectorAll<HTMLAnchorElement>('[data-tour]')) {
    const legs = el.dataset.tour!.split(','), open = legs.filter((slug) => !done[slug].done);
    el.querySelector('span')!.textContent = legs.length - open.length + '/' + legs.length;
    el.href = DAILY.find((g) => g.slug === (open[0] ?? legs[0]))!.href;
  }
  for (const card of document.querySelectorAll<HTMLElement>('[data-card]')) {
    const names = L('seg ter qua qui sex sáb dom', 'Mon Tue Wed Thu Fri Sat Sun').split(' ');
    card.querySelector('ol')!.replaceChildren(...[null, ...week(now)].map((day, i) => {
      const li = document.createElement('li');
      const got = !day || days.includes(day);
      li.className = got ? 'got' : day === now ? 'now' : '';
      li.innerHTML = '<span aria-hidden="true"></span><small></small><i class="sr"></i>';
      li.children[0].textContent = got ? '★' : '';
      li.children[1].textContent = day ? names[i - 1] : L('brinde', 'gift');
      li.children[2].textContent = got ? L('ficha ganha', 'token earned') : L('sem ficha', 'no token');
      return li;
    }));
    card.querySelector('[data-say]')!.textContent = days.includes(now)
      ? run === 1 ? L('Ficha de hoje garantida. Volte amanhã para emendar o segundo dia.', 'Today’s token is in. Come back tomorrow for day two.')
        : L(`Ficha de hoje garantida. ${run} dias seguidos.`, `Today’s token is in. ${run} days in a row.`)
      : run ? L(`${run} ${run === 1 ? 'dia seguido' : 'dias seguidos'}. Jogue um desafio para somar o de hoje.`, `${run} ${run === 1 ? 'day' : 'days'} in a row. Play a challenge to add today.`)
      : L('Jogue um desafio de hoje e ganhe a primeira ficha da semana.', 'Play one of today’s challenges to earn this week’s first token.');
    const next = PAINTS.find((p) => p.need > total), left = (next?.need ?? 0) - total;
    card.querySelector('[data-goal]')!.textContent = next
      ? L(`${left === 1 ? 'Falta 1 ficha' : `Faltam ${left} fichas`} para liberar outra cor do Tabcade.`, `${left} more ${left === 1 ? 'token unlocks' : 'tokens unlock'} another Tabcade color.`)
      : L('Todas as cores liberadas.', 'Every color unlocked.');
    for (const b of card.querySelectorAll<HTMLButtonElement>('[data-color]')) {
      const p = PAINTS.find((x) => x.id === b.dataset.color)!;
      b.disabled = p.need > total;
      b.setAttribute('aria-pressed', String((read(PAINT) ?? 'yellow') === p.id));
    }
  }
  const left = Math.max(1, Math.ceil((+new Date(addDays(now, 1) + 'T00:00:00') - Date.now()) / 6e4));
  for (const el of document.querySelectorAll('[data-left]')) el.textContent = Math.floor(left / 60) + ' h ' + (left % 60) + ' min';
  if (earned) toast(run);
  document.dispatchEvent(new Event('daily'));
}

function toast(run: number) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div'), next = nextDaily();
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.innerHTML = '<span class="token" aria-hidden="true">★</span><span></span>';
  el.lastElementChild!.textContent = L('Ficha de hoje garantida!', 'Today’s token is yours!') + (run > 1 ? L(` ${run} dias seguidos.`, ` ${run} days in a row.`) : '');
  if (next) {
    const a = document.createElement('a');
    a.href = next.href;
    a.textContent = L('Próximo: ', 'Next: ') + next.title;
    el.append(a);
  }
  (document.fullscreenElement ?? document.body).append(el);
  setTimeout(() => el.remove(), 7000);
}

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-color]');
  if (!b) return;
  write(PAINT, b.dataset.color);
  document.documentElement.dataset.paint = b.dataset.color;
  refresh();
});

// Theme
const theme = document.querySelector<HTMLElement>('[data-theme-switch]');
const showTheme = () => theme?.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark'));
theme?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  write('tabcade.theme', next);
  showTheme();
});
showTheme();

// Search
const form = document.querySelector<HTMLFormElement>('.search')!;
const input = form.querySelector('input')!, hits = form.querySelector<HTMLElement>('.hits')!;
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const matches = (text: string, q: string) => fold(q).trim().split(/\s+/).every((w) => fold(text).includes(w));
let turn = 0;
input.addEventListener('input', async () => {
  const q = input.value.trim(), mine = ++turn;
  // The full catalog filters its own cards as you type.
  if (!q || document.querySelector('[data-game-catalog]')) { hits.hidden = true; return; }
  const all: Hit[] | null = await catalog().catch(() => null);
  if (mine !== turn || !all) return;
  // Titles beat other matches; games that open here beat games that leave the site.
  const found = all.filter((g) => matches(g.text, q))
    .sort((a, b) => +matches(b.title, q) - +matches(a.title, q) || +(a.indie) - +(b.indie)).slice(0, 6);
  hits.replaceChildren(...found.map((g) => {
    const a = document.createElement('a');
    a.href = g.href;
    a.innerHTML = '<img alt=""><span></span>';
    a.querySelector('img')!.src = g.pic;
    a.querySelector('span')!.textContent = g.title;
    const s = document.createElement('small');
    s.textContent = g.genre + (g.indie ? L(', abre no site do dev', ', opens on the dev’s site') : '');
    a.querySelector('span')!.append(s);
    return a;
  }));
  if (!found.length) hits.innerHTML = `<p>${L('Nenhum jogo com esse nome. Tente um gênero, como corrida ou cartas.', 'No game by that name. Try a genre, like racing or cards.')}</p>`;
  hits.hidden = false;
});
document.addEventListener('click', (e) => { if (!form.contains(e.target as Node)) hits.hidden = true; });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hits.hidden = true;
  if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test((e.target as Element).tagName)) { e.preventDefault(); input.focus(); }
});

refresh();
setInterval(refresh, 30000);
for (const name of ['storage', 'pageshow', 'focus']) window.addEventListener(name, refresh);
