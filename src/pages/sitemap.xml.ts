import type { APIRoute } from 'astro';
import { arcadeGames } from '../arcade';
import { games } from '../games';
import { localize } from '../i18n';

const pages = ['/', '/all', '/about', ...arcadeGames.map((g) => g.path), ...games.filter((g) => g.indexed).map((g) => `/games/${g.id}`)];

export const GET: APIRoute = ({ site }) => {
  // Every indexable page in English and under /pt, each listing both versions as hreflang alternates.
  const urls = pages
    .map((p) => {
      const en = new URL(p, site), pt = new URL(localize(p, 'pt-BR'), site);
      const alts = `<xhtml:link rel="alternate" hreflang="en" href="${en}"/><xhtml:link rel="alternate" hreflang="pt-BR" href="${pt}"/>`;
      return `<url><loc>${en}</loc>${alts}</url><url><loc>${pt}</loc>${alts}</url>`;
    })
    .join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
