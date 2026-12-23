// Last Drop builds with its own dependencies into one self-contained HTML file.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const game = 'prototypes/last-drop', out = 'public/arcade/last-drop';
const npm = (...args) => execFileSync('npm', ['--prefix', game, ...args], { stdio: 'inherit' });
if (!existsSync(game + '/node_modules')) npm('ci', '--include=dev');
npm('run', 'build');
mkdirSync(out, { recursive: true });
copyFileSync(game + '/dist/last-drop.html', out + '/index.html');
writeFileSync(out + '/LICENSES.txt', 'three\n\n' + readFileSync(`${game}/node_modules/three/LICENSE`, 'utf8'));
