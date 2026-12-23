// Folds dist/ into one self-contained dist/last-drop.html.
import { readFileSync, writeFileSync } from 'node:fs'
let html = readFileSync('dist/index.html', 'utf8')
html = html.replace(/<script type="module" crossorigin src="\.\/(.+?)"><\/script>/, (_, f) =>
  `<script type="module">${readFileSync('dist/' + f, 'utf8').replaceAll('</script', '<\\/script')}</script>`)
html = html.replace(/<link rel="stylesheet" crossorigin href="\.\/(.+?)">/, (_, f) =>
  `<style>${readFileSync('dist/' + f, 'utf8')}</style>`)
if (/src="\.\/assets|href="\.\/assets/.test(html)) throw new Error('asset left un-inlined')
writeFileSync('dist/last-drop.html', html)
console.log('dist/last-drop.html', (html.length / 1024).toFixed(0), 'KiB')
