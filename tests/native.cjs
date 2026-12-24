// Windows common dialogs are outside Chromium. Scope UI Automation to our own test PID.
const { launch } = require('./launch.cjs')
const { promisify } = require('node:util')
const exec = promisify(require('node:child_process').execFile)
const path = require('node:path'),
  fs = require('node:fs')
const assert = require('node:assert/strict')
async function run() {
  const { profile, app, page } = await launch(undefined, ['--mute-audio'])
  const file = path.join(profile, 'Český test.mid')
  const pid = await app.evaluate(({ app }) => app.getAppMetrics().find((p) => p.type === 'Browser').pid)
  const choose = async (label) => {
    const waiter = exec('uv', ['run', 'python', 'tests/native.py', String(pid), file], {
      timeout: 25000,
      windowsHide: true,
    })
    const click = page.getByRole('button', { name: label, exact: true }).click({ timeout: 26000 })
    await Promise.all([waiter, click])
  }
  try {
    await page.getByRole('button', { name: 'Česky' }).click()
    await choose('Uložit MIDI jako')
    await page.waitForFunction(() => document.querySelector('.filename').textContent.includes('Český'))
    assert.ok(fs.existsSync(file))
    await page.getByRole('button', { name: 'Nová skladba' }).click()
    await page.waitForFunction(() =>
      document.querySelector('.filename').textContent.includes('Bez názvu'),
    )
    await choose('Otevřít MIDI')
    await page.waitForFunction(() => document.querySelector('.filename').textContent.includes('Český'))
    fs.writeFileSync(
      'results/native.json',
      JSON.stringify(
        {
          when: new Date().toISOString(),
          installed: !!process.env.STUDIO_EXE,
          checks: ['Windows Save As', 'Windows Open', 'Czech file name'],
        },
        null,
        2,
      ),
    )
    console.log('Windows Save As and Open passed')
  } finally {
    await app
      .evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.destroy()))
      .catch(() => {})
    await app.close().catch(() => {})
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
