// Small Craft Warning pins a newer three than the site, so it builds with its own dependencies.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const game = 'prototypes/small-craft-warning', out = 'public/arcade/small-craft-warning';
const npm = (...args) => execFileSync('npm', ['--prefix', game, ...args], { stdio: 'inherit' });
if (!existsSync(game + '/node_modules')) npm('ci', '--include=dev');
npm('run', 'build');
mkdirSync(out, { recursive: true });
copyFileSync(game + '/dist/index.html', out + '/index.html');
writeFileSync(out + '/LICENSES.txt', ['three', '@fontsource-variable/sofia-sans-extra-condensed']
  .map(name => name + '\n\n' + readFileSync(`${game}/node_modules/${name}/LICENSE`, 'utf8')).join('\n\n----\n\n')
  + '\n\n----\n\nSkies, surface textures and scanned models by Poly Haven (polyhaven.com), CC0 1.0.\n');
