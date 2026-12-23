# Kreutz Run

A space race through a comet falling into the Sun. Sunlight burns and the shadows of the fragments protect you, so fly from shade to shade. The course changes every day.

[Play on Tabcade](https://tabcade.app/play/kreutz-run)

## Development

```bash
npm install
npm run dev
npm run build               # single file in dist/index.html
node test/core.test.js 24   # checks for a safe route on 24 courses
node test/parity.mjs        # compares drawn shadows with the game rules
```

Useful URL parameters: `seed`, `q=ultra|high|low`, `webgl`, `touch` and `s=<meters>` (start further along).

Ships are generated with Blender: `blender -b -P art/build.py -- assets/kit.glb 2048`.

## Credits

| Item | Source | License |
|---|---|---|
| `assets/rock.jpg` | Poly Haven, Rock Boulder Cracked (repacked) | CC0 |
| `assets/ice.jpg` | ambientCG, Ice004 (repacked) | CC0 |
| Archivo typeface | Omnibus-Type, via `@fontsource-variable/archivo` | OFL 1.1 |
| three.js | [threejs.org](https://threejs.org) | MIT |
| Ships, boss, gates, sound, music and text | Made for this game | |
