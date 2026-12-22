// Produce a self-contained file:// build for the Windows and Linux playtests.
import { build } from 'vite'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
const result = await build({
  base: './',
  build: {
    write: false,
    assetsInlineLimit: Infinity,
    modulePreload: false,
    chunkSizeWarningLimit: 4096
  }
})
const files = (Array.isArray(result) ? result : [result]).flatMap(r => r.output)
const js = files.find(f => f.type === 'chunk')
const css = files.find(f => f.fileName.endsWith('.css'))
const html = files.find(f => f.fileName === 'index.html')
if (files.length !== 3 || js.imports.length || js.dynamicImports.length)
  throw new Error('Unexpected external dependencies')
const license = await readFile('node_modules/three/LICENSE', 'utf8')
const page = html.source
  .replace(
    /<script type="module"[^>]+><\/script>/,
    () =>
      `<script type="module">\n/* ${license} */\n${js.code.replace(/<\/script/gi, '<\\/script')}\n</script>`
  )
  .replace(/<link rel="stylesheet"[^>]+>/, () => `<style>${css.source}</style>`)
await mkdir('dist', { recursive: true })
await writeFile('dist/Tidal-Rush.html', page)
