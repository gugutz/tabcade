import { build } from 'vite';
import { copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const outDir = resolve('public/arcade/tidal-rush');
await build({
  root: resolve('prototypes/tidal-rush'),
  base: '/arcade/tidal-rush/',
  build: { outDir, emptyOutDir: true },
});
await copyFile('node_modules/three/LICENSE', resolve(outDir, 'THREE-LICENSE.txt'));
