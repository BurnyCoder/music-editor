// Exercise a clean, offline profile via https://playwright.dev/docs/api/class-electron.
const { _electron } = require('playwright-core')
const path = require('node:path'),
  fs = require('node:fs')
async function launch(profile = path.resolve('scratch', 'ui-' + Date.now()), args = []) {
  fs.mkdirSync(profile, { recursive: true })
  const executablePath = process.env.STUDIO_EXE || require('electron')
  const app = await _electron.launch({
    executablePath,
    args: [...(process.env.STUDIO_EXE ? [] : ['.']), ...args],
    env: { ...process.env, STUDIO_PROFILE: profile },
    timeout: 20000,
  })
  const errors = []
  const page = await app.firstWindow()
  page.setDefaultTimeout(4500)
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err.message)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text().slice(0, 200))
  })
  try {
    await page.context().setOffline(true)
    await page.waitForSelector('.status.ready', { timeout: 12000 })
    await page.evaluate(() => document.fonts.ready)
    return { app, page, profile, errors }
  } catch (err) {
    console.log((await page.locator('body').innerText()).slice(-400))
    await page.screenshot({ path: 'scratch/error.png' })
    await app.close()
    throw err
  }
}
module.exports = { launch }
if (require.main === module)
  launch()
    .then(async ({ page, app }) => {
      await page.screenshot({ path: 'scratch/initial.png' })
      console.log('Offline renderer and audio ready')
      await app.close()
    })
    .catch((err) => {
      console.error(err)
      process.exitCode = 1
    })
