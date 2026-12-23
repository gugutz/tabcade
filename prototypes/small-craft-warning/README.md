# Small Craft Warning

A jet ski and powerboat race over moving waves. The wave you see is the wave that pushes you: ride down it for speed, jump off the crest and land clean to refill your surge. Three courses, two craft, five rivals and a new sea every day.

[Play on Tabcade](https://tabcade.app/play/small-craft-warning)

## Development

```bash
npm install
npm run dev
npm run build                            # single file in dist/index.html
node test/core.test.js 4                 # whole races on 4 seas, every course and craft
node test/recover.test.js                # a stopped or lost craft is soon racing again
node test/parity.mjs                     # compares the drawn water with the physics
node test/play.mjs flow|lose|touch|win   # real keys, clicks and touches in Chrome
node test/firefox.mjs                    # the same build in Firefox
node test/site.mjs <origin>              # the game inside its Tabcade page
```

Useful URL parameters: `c=reef|river|sea`, `k=ski|boat`, `seed`, `q=ultra|high|low`, `webgl`, `touch` and `s=<meters>` (start further along).

The race rules in `src/core.js` run at 60 Hz without a screen. Craft are generated with Blender: `blender -b -P art/craft.py -- assets/craft.glb`.

## Credits

| Item | Source | License |
|---|---|---|
| Skies | [Poly Haven](https://polyhaven.com): Kloofendal 48d Partly Cloudy, Sunflowers, Industrial Sunset (Pure Sky versions) | CC0 |
| Textures | Poly Haven: marble_cliff_05, aerial_beach_01, coral_ground_02, aerial_rocks_04, river_small_rocks | CC0 |
| Models in `assets/props.glb` | Poly Haven: namaqualand_cliff_02, namaqualand_boulder_02, lateral_sea_marker, fir_sapling_medium | CC0 |
| Sofia Sans Extra Condensed typeface | `@fontsource-variable/sofia-sans-extra-condensed` | OFL 1.1 |
| three.js | [threejs.org](https://threejs.org) | MIT |
| Craft, crews, scenery, sound, music and text | Made for this game | |
