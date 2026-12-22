// Loose Jewel pins a newer three than the site, so it builds with its own dependencies.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const game = 'prototypes/loose-jewel', out = 'public/arcade/loose-jewel';
const npm = (...args) => execFileSync('npm', ['--prefix', game, ...args], { stdio: 'inherit' });
if (!existsSync(game + '/node_modules')) npm('ci', '--include=dev');
npm('run', 'build');
mkdirSync(out, { recursive: true });
copyFileSync(game + '/dist/index.html', out + '/index.html');
writeFileSync(out + '/LICENSES.txt', ['three', 'polygon-clipping', '@fontsource-variable/jost']
  .map(name => name + '\n\n' + readFileSync(`${game}/node_modules/${name}/` + (name === 'polygon-clipping' ? 'LICENSE.md' : 'LICENSE'), 'utf8')).join('\n\n----\n\n')
  + '\n\n----\n\nstudio_small_09 HDRI by Poly Haven (polyhaven.com), CC0 1.0.\nsplaytree by Alexander Milevski, MIT.\n');
