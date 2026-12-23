// Header search, the weekly card and paint. Saved games live in library/client.ts, recent ones in recent.ts.
import { addDays, dailyProgress, dayKey, PAINTS, streak, week } from './progress';

const pt = document.documentElement.lang === 'pt-BR';
const L = (br: string, en: string) => (pt ? br : en);
interface Hit { title: string; href: string; genre: string; indie: boolean; pic: string; text: string }

const read = (key: string) => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const list = (key: string): string[] => { const v = read(key); return Array.isArray(v) ? v.filter((s) => typeof s === 'string') : []; };
const DAYS = 'tabcade.fichas', PAINT = 'tabcade.paint';

let index: Promise<Hit[]> | undefined;
const catalog = () => (index ??= fetch((pt ? '/pt' : '') + '/catalog.json')
  .then((r) => { if (!r.ok) throw Error(String(r.status)); return r.json(); })
  .catch((e) => { index = undefined; throw e; }));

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

// Search
const form = document.querySelector<HTMLFormElement>('.search')!;
const input = form.querySelector('input')!, hits = form.querySelector<HTMLElement>('.hits')!;
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const matches = (text: string, q: string) => fold(q).trim().split(/\s+/).every((w) => fold(text).includes(w));
let turn = 0;
input.addEventListener('input', async () => {
  const q = input.value.trim(), mine = ++turn;
  if (!q) { hits.hidden = true; return; }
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
