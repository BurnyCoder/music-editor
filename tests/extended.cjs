// Additional checks introduced after the first desktop capture showed a clipped staff.
const { launch } = require('./launch.cjs'),
  fs = require('node:fs'),
  path = require('node:path')
const assert = require('node:assert/strict')
const results = []
const pass = (name) => {
  results.push(name)
  console.log('PASS', name)
}
async function main() {
  const { page, app, errors } = await launch(undefined, ['--mute-audio'])
  try {
    const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
    await page.evaluate(() => document.fonts.ready)
    await click('Preferences')
    await page.locator('.dialog select').first().selectOption('1')
    await click('Close')
    await click('On-screen keyboard and pads')
    assert.equal(await page.locator('[data-keypad="68"] b').innerText(), 'Z')
    await click('Step entry')
    await page.keyboard.press('y')
    assert.equal(await page.locator('[data-score="68"]').count(), 1)
    pass('QWERTZ labels with physical KeyY input')
    await page.getByLabel('Tempo', { exact: true }).focus()
    await page.keyboard.press('a')
    assert.equal(await page.locator('[data-score]').count(), 1)
    pass('Tempo field isolates keyboard input')
    await click('On-screen keyboard and pads')
    await click('Stop')
    await click('Repeat as linked pattern')
    await click('Česky')
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1000, 710))
    await page.waitForTimeout(600)
    const over = await page.evaluate(() =>
      [...document.querySelectorAll('header,.transport,.tools,.notetools,footer,.editorTabs')]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
    )
    console.log('Overflows', over)
    assert.deepEqual(over, [])
    pass('Czech toolbar widths at minimum window')
    for (const name of ['Stopy nahoře', 'Partitura', 'Rozdělené zobrazení']) {
      await click(name)
      assert.ok(await page.locator('.editpair').isVisible())
    }
    pass('Czech layouts at minimum window')
    await click('Mixážní pult')
    const visible = await page
      .locator('.current .stafflines')
      .first()
      .evaluate((el) => {
        const r = el.getBoundingClientRect(),
          box = el.closest('.scorebody').getBoundingClientRect()
        return r.bottom <= box.bottom + 2 && r.top >= box.top - 2
      })
    console.log('Staff visible', visible)
    assert.ok(visible)
    pass('Staff remains visible with mixer')
    assert.deepEqual(errors, [])
  } finally {
    await app.close()
  }
  const file = fs.existsSync('songs') && fs.readdirSync('songs').find((f) => /\.midi?$/i.test(f))
  if (file) {
    const next = await launch(undefined, [path.resolve('songs', file), '--mute-audio'])
    try {
      const metrics = () =>
        next.app.evaluate(({ app }) =>
          app
            .getAppMetrics()
            .map((m) => ({ cpu: m.cpu.percentCPUUsage, memory: m.memory.workingSetSize })),
        )
      await metrics()
      await next.page.getByRole('button', { name: 'Play', exact: true }).click()
      await next.page.waitForFunction(
        () =>
          Number(document.querySelector('footer [data-meter]').style.getPropertyValue('--level')) > 0,
        {},
        { timeout: 20000 },
      )
      pass('Authorized local file produces a nonzero master signal')
      const snapshots = []
      for (let i = 0; i < 5; i++) {
        await next.page.waitForTimeout(1000)
        const m = await metrics()
        snapshots.push({
          cpuPercent: +m.reduce((s, p) => s + p.cpu, 0).toFixed(2),
          summedWorkingSetMiB: Math.round(m.reduce((s, p) => s + p.memory, 0) / 1024),
        })
      }
      await next.page.getByRole('button', { name: 'Stop', exact: true }).click()
      await next.page.waitForFunction(
        () =>
          Number(document.querySelector('footer [data-meter]').style.getPropertyValue('--level')) === 0,
      )
      pass('Stop returns meter to zero')
      assert.deepEqual(next.errors, [])
      fs.writeFileSync('results/process.json', JSON.stringify({ snapshots }, null, 2))
    } finally {
      await next.app.close()
    }
  }
  fs.writeFileSync(
    'results/extended.json',
    JSON.stringify(
      { when: new Date().toISOString(), installed: !!process.env.STUDIO_EXE, checks: results },
      null,
      2,
    ),
  )
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
