// Isolated single-event checks. Use private throwaway profiles and local MIDI copies.
const { launch } = require('./launch.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path')
const { parseMidi } = require('midi-file')
const results = []
const check = (label, condition) => {
  assert.ok(condition, label)
  results.push(label)
  console.log('PASS', label)
}
let context, app, page
const button = (name) => page.getByRole('button', { name, exact: true }).first()
const click = (name) => button(name).click()
const find = (s) => page.locator(s).first()
const wait = (ms) => page.waitForTimeout(ms)
async function open(profile, args) {
  context = await launch(profile, args)
  app = context.app
  page = context.page
  page.on('dialog', (d) => d.accept())
}
async function close() {
  const { errors } = context
  await app.close()
  app = null
  assert.deepEqual(errors, [])
}
async function drag(el, dx, dy) {
  const b = await el.boundingBox(),
    x = b.x + b.width / 2,
    y = b.y + b.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 5 })
  await page.mouse.up()
}
async function run() {
  await open(undefined, ['--mute-audio'])
  const profile = context.profile
  const dest = path.join(profile, 'Příliš žluťoučký.mid')
  await page.screenshot({ path: 'scratch/blank.png', scale: 'css' })
  check('Fresh startup with four parts', (await page.locator('.track').count()) === 4)
  const sheet = find('.sheetarea')
  const box = await sheet.boundingBox()
  await page.mouse.click(box.x + box.width * 0.125, box.y + box.height / 2)
  check('Staff entry appears in roll', (await page.locator('[data-roll]').count()) === 1)
  const pitch = Number(await find('[data-score]').getAttribute('data-score'))
  await page.keyboard.press('ArrowUp')
  check('Score pitch edit', !!(await page.locator('[data-roll="' + (pitch + 1) + '"]').count()))
  await page.keyboard.press('Control+z')
  check('Shared undo', !!(await page.locator('[data-roll="' + pitch + '"]').count()))
  await page.keyboard.press('Control+y')
  await click('Tracks first')
  await find('.blocknote').scrollIntoViewIfNeeded()
  await drag(find('.blocknote'), 0, 20)
  check('Roll drag', !!(await page.locator('[data-roll="' + pitch + '"]').count()))
  await click('Score first')
  check('Multiple staves', (await page.locator('.staff').count()) === 4)
  await click('Split view')
  const original = (await find('.arrangement').boundingBox()).height
  await drag(find('.workspace>.resize'), 0, -24)
  check('Resizable panels', (await find('.arrangement').boundingBox()).height < original)
  await click('Repeat as linked pattern')
  check('Pattern link', (await page.locator('[data-score]').count()) === 2)
  await click('Make unique')
  check('Make unique', await button('Make unique').isDisabled())
  await click('Undo')
  check('Undo relinks pattern', await button('Make unique').isEnabled())
  await click('Undo')
  await click('Mixer')
  const pan = page.getByRole('slider', { name: 'Piano Pan', exact: true })
  await pan.fill('-0.2')
  check('Independent mixer', (await pan.inputValue()) === '-0.2')
  await click('Mixer')
  await click('Česky')
  check('Czech controls', await button('Přehrát').isVisible())
  await click('English')
  await app.evaluate(({ dialog }, dest) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: dest })
  }, dest)
  await click('Save MIDI as')
  await wait(300)
  const data = parseMidi(fs.readFileSync(dest))
  check(
    'MIDI copy and Unicode name',
    data.header.format === 1 && data.tracks.flat().filter((x) => x.type === 'noteOn').length === 1,
  )
  await click('Play')
  await page.waitForFunction(
    () => Number(document.querySelector('[data-meter="1"]').style.getPropertyValue('--level')) > 0,
  )
  check('Real-time meter while playing', await button('Pause').isVisible())
  await click('Pause')
  await click('Stop')
  await click('Mixer')
  await wait(550)
  await close()
  await open(profile, ['--mute-audio'])
  check(
    'Restore mixer and draft',
    (await page.getByRole('slider', { name: 'Piano Pan', exact: true }).inputValue()) === '-0.2' &&
      (await page.locator('[data-score]').count()) === 1,
  )
  await close()
  await open(undefined, [dest, '--mute-audio'])
  await click('Mixer')
  check(
    'Clean MIDI reopen',
    (await page.getByRole('slider', { name: 'Piano Pan', exact: true }).inputValue()) === '0' &&
      (await page.locator('[data-roll]').count()) === 1,
  )
  await click('New song')
  await click('Mixer')
  await click('On-screen keyboard and pads')
  await click('Step entry')
  await page.keyboard.press('a')
  check('Computer step entry', (await page.locator('[data-score]').count()) === 1)
  await page.keyboard.press('Control+z')
  await find('[data-keypad="60"]').click()
  check('Virtual key step entry', (await page.locator('[data-score]').count()) === 1)
  await click('New song')
  await click('Record')
  await wait(160)
  await page.keyboard.down('a')
  await wait(160)
  await page.keyboard.up('a')
  await click('Stop')
  check('Live recording', (await page.locator('[data-roll]').count()) === 1)
  await click('New song')
  await page.locator('.track').nth(2).click()
  await click('Drum steps')
  await find('.step').click()
  check('Drum grid toggles hit', (await page.locator('.step.hit').count()) === 1)
  await click('Sheet music')
  check('Drum grid maps to notation', (await page.locator('[data-score="36"]').count()) === 1)
  await click('On-screen keyboard and pads')
  check('Drum pads', (await page.locator('.pads button').count()) === 8)
  await click('Česky')
  await page.screenshot({ path: 'scratch/czech.png', scale: 'css' })
  await close()
  if (fs.existsSync('songs')) {
    const name = fs.readdirSync('songs').find((f) => /\.midi?$/i.test(f))
    if (name) {
      const source = path.resolve('songs', name)
      const original = fs.readFileSync(source)
      await open(undefined, [source, '--mute-audio'])
      check('Local multitrack import', (await page.locator('.track').count()) > 1)
      await click('Play')
      await wait(1300)
      check(
        'Local transport advances',
        !(await find('#clock').innerText()).startsWith('001 . 01 . 01') &&
          (await page.locator('.status.ready').isVisible()),
      )
      await click('Stop')
      await close()
      check('Original unchanged', fs.readFileSync(source).equals(original))
    }
  }
  fs.mkdirSync('results', { recursive: true })
  fs.writeFileSync(
    'results/' + (process.env.STUDIO_EXE ? 'installed' : 'desktop') + '.json',
    JSON.stringify(
      {
        platform: process.platform,
        arch: process.arch,
        when: new Date().toISOString(),
        checks: results,
      },
      null,
      2,
    ),
  )
}
run().catch(async (err) => {
  console.error(err)
  if (app) {
    await page.screenshot({ path: 'scratch/workflow-error.png', scale: 'css' }).catch(() => {})
    await app.close()
  }
  process.exitCode = 1
})
