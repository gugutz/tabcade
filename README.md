# Tabcade

A free browser arcade with games from Playgama, the open-source Freedoom web build, and a locally hosted copy of 2048. The discovery catalog links to community indie games on the developers’ own sites.

**Add your games:** each game is a YAML file in `games/<your-name>/`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Run locally

```bash
npm install
npm run dev     # http://localhost:4321
npm run build   # validates every manifest and builds the static site into dist/
```

Built with Astro; deployed as static assets on Cloudflare Workers.

The arcade entries live in `src/arcade.ts`. Set `PUBLIC_PLAYGAMA_CLID` in the build environment once the Tabcade partner account is ready. Astro adds this public partner identifier to the Playgama embeds so that Playgama can attribute traffic. AdSense is a separate integration.

To test shared library links locally, build the site and run the Worker with local D1:

```bash
npx wrangler d1 migrations apply tabcade --local --persist-to .wrangler/tabcade-preview
npx wrangler dev --local --port 4330 --persist-to .wrangler/tabcade-preview
```

The [Freedoom screenshot](https://freedoom.github.io/screenshots.html) is distributed under its [BSD 3-Clause license](public/licenses/freedoom.txt). The [external player](https://github.com/danborden1/doom-web) documents the corresponding engine source and game data.

The 2048 player in `public/arcade/2048` uses [Gabriele Cirulli’s original implementation](https://github.com/gabrielecirulli/2048/tree/478b6ec346e3787f589e4af751378d06ded4cbbc) under its [MIT license](public/licenses/2048.txt). Tabcade adapts the layout for the player frame and uses separate browser storage keys for the board and best score.
