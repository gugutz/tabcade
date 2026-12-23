const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const port = Number(process.env.TABCADE_PORT || 4330)
assert(Number.isInteger(port) && port > 0 && port <= 65535)
const base = 'http://127.0.0.1:' + port
;(async () => {
  const { deck, shuffleTiles } = await import('../public/arcade/classics/tiles.js')
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })
  try {
    const errors = []
    for (const [width, height, locale] of [
      [390, 844, '/pt'],
      [1366, 900, ''],
      [320, 568, '/pt']
    ]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 500 })
      page.setDefaultTimeout(6000)
      page.on('pageerror', e => errors.push(e.message))
      await page.addInitScript(() => {
        if (location.pathname.startsWith('/arcade/classics')) Math.random = () => 0.43
      })
      const home = base + locale + '/'
      const visible = page.locator('[data-filter-list] > .card:visible')
      await page.goto(home + '?classic')
      // Filter links from before the catalog had its own page land on it.
      await page.waitForURL('**/all?classic**')
      await page.waitForSelector('input[name=classic]:checked', { state: 'attached' })
      assert.equal(await visible.count(), 5)
      const capture = async name => {
        if (process.env.TABCADE_SHOTS)
          await page.screenshot({ path: process.env.TABCADE_SHOTS + '/' + name + width + '.png' })
      }
      await capture('classic')
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if (width < 500) {
        await page.locator('[data-selected] button').click()
        assert.ok((await visible.count()) > 5)
      }
      await page.goto(home.slice(0, -1) + '/all?featured')
      await page.waitForSelector('input[name=featured]:checked', { state: 'attached' })
      assert.ok((await visible.count()) > 0)
      assert.equal(await page.locator('[data-filter-list] .card:visible:not([data-featured="1"])').count(), 0)
      await capture('picks')
      await page.goto(home.slice(0, -1) + '/all?playgama')
      await page.waitForSelector('input[name=playgama]:checked', { state: 'attached' })
      assert.equal(await visible.count(), 60)
      await page.goto(home)
      // Home: six dailies, a grid that grows and filters, and links that still work without the catalog file.
      const tiles = page.locator('[data-grid] .tile')
      assert.equal(await page.locator('.pick').count(), 6)
      assert.equal(await tiles.count(), 30)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.locator('[data-more]').click()
      await page.waitForFunction(() => document.querySelectorAll('[data-grid] .tile').length === 60)
      assert.equal(await tiles.evaluateAll(list => new Set(list.map(li => li.querySelector('a').href)).size), 60)
      await page.locator('[data-genre=puzzle]').click()
      await page.waitForFunction(() => document.querySelector('[data-genre=puzzle]').hasAttribute('aria-current'))
      const puzzles = Number(await page.locator('[data-genre=puzzle] small').innerText())
      assert.ok((await page.locator('[data-count]').innerText()).endsWith(' ' + puzzles))
      if (width > 760) {
        const name = page.locator('[data-name]')
        const before = await name.innerText()
        await page.locator('.machine iframe').waitFor()
        await page.locator('[data-next]').click()
        assert.notEqual(await name.innerText(), before)
        assert.equal(await page.locator('.machine [data-save]:visible').count(), 1)
      } else {
        assert.equal(await page.locator('.machine iframe').count(), 0)
      }
      await capture('home')
      await page.goto(home.slice(0, -1) + '/all')
      const q = page.locator('input[name=q]')
      await q.fill('estelares pares')
      assert.equal(await visible.count(), 1)
      await q.fill('xyz-no-match-zz')
      assert.ok(await page.locator('#random').isDisabled())
      await q.fill('pairs star')
      await page.locator('#random').click()
      await page.waitForURL('**/play/pairs')
      for (const slug of ['pairs', 'tile-shift']) {
        if (slug !== 'pairs') await page.goto(base + locale + '/play/' + slug)
        const game = page.frameLocator('iframe')
        const buttons = game.locator('#grid button')
        const begin = async () => {
          if (width < 500) await page.locator('[data-start]').tap()
          await buttons.first().waitFor()
        }
        await begin()
        assert.equal(await game.locator('html').getAttribute('lang'), locale ? 'pt-BR' : 'en')
        assert.ok(await game.locator('html').evaluate(el => el.scrollWidth <= innerWidth))
        const play = async i => (width < 500 ? buttons.nth(i).tap() : buttons.nth(i).press('Enter'))
        if (slug === 'pairs') {
          const cards = deck(6, () => 0.43)
          const order = cards.map((_, i) => i).sort((a, b) => cards[a] - cards[b])
          await play(order[0])
          await play(order[2])
          await game.locator('#reset').click()
          await play(order[0])
          await play(order[1])
          await capture('pairs')
          for (const i of order.slice(2)) await play(i)
        } else {
          const solution = shuffleTiles(3, () => 0.43).undo.reverse()
          await play(solution[0])
          await game.locator('#mark').click()
          await capture('shift')
          for (const i of solution) await play(i)
        }
        await game.locator('#message.done').waitFor()
        await page.reload()
        await begin()
        assert.doesNotMatch(await game.locator('#best').innerText(), /—/)
        await game.locator('select').selectOption('2')
        assert.equal(await buttons.count(), slug === 'pairs' ? 24 : 25)
      }
      await page.close()
      console.log('Discovery and classic wins OK', width)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
