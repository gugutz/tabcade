# Last Drop

One raindrop, forty floors of night-time glass. The drop evaporates as it slides: swallow other drops to keep going and keep off the dry dust. Small drops crawl, big ones race. The tower is the same for everyone each day.

[Play on Tabcade](https://tabcade.app/play/last-drop)

## Development

```bash
npm install
npm run dev
npm run build   # single file in dist/last-drop.html
npm test        # deterministic runs and difficulty checks with bot pilots
```

The rules in `sim.js` run at a fixed 120 Hz step without a screen, seeded by the UTC date. Add `?seed=<n>` to try another tower. Everything on screen and every sound is generated in code: `render.js` draws the city, the water and the glass with Three.js shaders, and `main.js` synthesizes the storm with Web Audio.

## Credits

| Item | Source | License |
|---|---|---|
| three.js | [threejs.org](https://threejs.org) | MIT |
| Graphics, sound and text | Made for this game | |
