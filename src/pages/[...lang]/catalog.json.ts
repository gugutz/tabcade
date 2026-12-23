// Every listed game, for the search box and the home grid. Loaded on the first keystroke or tap.
import type { APIRoute } from 'astro';
import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import { arcadeGames, inLang } from '../../arcade';
import { listedGames, searchText } from '../../games';
import { genreLabel, langParams, localize } from '../../i18n';

const pic = async (cover?: ImageMetadata) =>
  !cover ? '/favicon.svg' : cover.format === 'gif' ? cover.src : (await getImage({ src: cover, width: 480 })).src;

export const getStaticPaths = langParams;
export const GET: APIRoute = async ({ params }) => {
  const lang = params.lang === 'pt' ? 'pt-BR' : 'en';
  return Response.json(await Promise.all([
    ...arcadeGames.map(async (source) => {
      const g = inLang(source, lang);
      return {
        title: g.title, href: localize(g.path, lang), genre: g.genreLabel, genreId: g.genre, daily: !!g.daily, indie: false, pic: await pic(g.cover),
        text: [g.title, source.title, source.pt.title, g.developer, g.genreLabel, source.genreLabel, source.description, source.pt.description].join(' '),
      };
    }),
    ...listedGames.map(async (g) => ({
      title: g.title, href: localize('/games/' + g.id, lang), genre: genreLabel(g.genre, lang), genreId: g.genre, daily: g.tags.includes('daily'), indie: true, pic: await pic(g.cover),
      text: searchText(g) + ' indie ' + genreLabel(g.genre, lang),
    })),
  ]));
};
