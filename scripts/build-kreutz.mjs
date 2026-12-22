// Kreutz Run pins a newer three than the site, so it builds with its own dependencies.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const game = 'prototypes/perihelion', out = 'public/arcade/kreutz-run';
const npm = (...args) => execFileSync('npm', ['--prefix', game, ...args], { stdio: 'inherit' });
if (!existsSync(game + '/node_modules')) npm('ci', '--include=dev');
npm('run', 'build');
mkdirSync(out, { recursive: true });
copyFileSync(game + '/dist/index.html', out + '/index.html');
writeFileSync(out + '/LICENSES.txt', ['three', '@fontsource-variable/archivo']
  .map(name => name + '\n\n' + readFileSync(`${game}/node_modules/${name}/LICENSE`, 'utf8')).join('\n\n----\n\n')
  + '\n\n----\n\nRock Boulder Cracked textures by Poly Haven (polyhaven.com), CC0 1.0.\nIce004 textures by ambientCG (ambientcg.com), CC0 1.0.\n');
