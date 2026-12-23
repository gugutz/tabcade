# Tabcade

**[tabcade.app](https://tabcade.app)** is a free browser arcade in English and Portuguese. No sign-up, no downloads.

- **Daily challenges:** short games with the same puzzle for everyone, new every day.
- **Tabcade Originals:** games made for the site, such as [Last Metro](https://tabcade.app/play/last-metro), [Where's the Cat from 402?](https://tabcade.app/play/cat-from-402), [Loose Jewel](https://tabcade.app/play/loose-jewel), [Kreutz Run](https://tabcade.app/play/kreutz-run), [Small Craft Warning](https://tabcade.app/play/small-craft-warning), [Last Drop](https://tabcade.app/play/last-drop) and [Tidal Rush](https://tabcade.app/play/tidal-rush).
- **Indie finds:** a community catalog of browser games that open on their developers' own sites.

## Add your game

Made a browser game? Send it with a pull request. Each developer has a folder in `games/`, with one small YAML file per game:

```
games/
  your-name/
    developer.yaml
    my-first-game.yaml
    my-first-game.gif     optional 16:9 cover
```

```yaml
# developer.yaml
name: Your Name
url: https://your-site.example/
```

```yaml
# my-first-game.yaml
title: My First Game
play_url: https://your-site.example/my-first-game
description: One or two sentences about what you do in the game.
genre: puzzle
mobile: true
ads: false
purchases: false
added: 2026-12-23
```

Your game gets its own page and appears in search and filters. The Play button always leads to your site.

The game must run in a browser and be free to start. See [CONTRIBUTING.md](CONTRIBUTING.md) for every field, the list of genres and the rules.

No time for a pull request, or want your listing changed or removed? [Open an issue](https://github.com/gugutz/tabcade/issues/new).

## Run locally

You need Node.js 22.

```bash
npm install
npm run dev      # http://localhost:4321
npm test
npm run build    # validates every manifest
```

The site is built with [Astro](https://astro.build) and runs on Cloudflare Workers, with D1 for synced libraries and leaderboards.

| Folder | Contents |
|---|---|
| `games/` | Community catalog, one folder per developer |
| `src/` | Pages, components and the arcade catalog |
| `public/arcade/` | Games served directly by the site |
| `prototypes/` | Source of the 3D games, bundled during the build |
| `worker/`, `migrations/` | API and database |

## Credits

Games and cover art belong to their creators.

- Partner games are provided by [Playgama](https://playgama.com).
- 2048 is [Gabriele Cirulli's original](https://github.com/gabrielecirulli/2048), adapted under the [MIT license](public/licenses/2048.txt).
- Freedoom runs in an [external web player](https://github.com/danborden1/doom-web). Its screenshot is used under the [BSD 3-Clause license](public/licenses/freedoom.txt).
- Many indie covers combine our own lettering and backgrounds with adapted [Twemoji](https://github.com/jdecked/twemoji/tree/v15.1.0) icons by Twitter, Inc. and contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Pocket Pilot uses map data from [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/).
- Tabword accepts words from the public domain [ENABLE](https://github.com/dolph/dictionary) list.
