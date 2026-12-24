// Audit the exact allowlist of shipped application files, including unpacked assets.
const asar = require('@electron/asar'),
  fs = require('node:fs'),
  path = require('node:path')
const { createHash } = require('node:crypto')
const assert = require('node:assert/strict')
const root = 'release/win-unpacked/resources/app.asar'
const allowed = [
  'desktop/main.cjs',
  'desktop/preload.cjs',
  'desktop/sessions.cjs',
  'dist/Notices.txt',
  'dist/app.css',
  'dist/app.js',
  'dist/bravura.woff2',
  'dist/index.html',
  'dist/studio.sf2',
  'dist/worklet.js',
  'package.json',
]
const files = asar
  .listPackage(root)
  .map((x) => x.replaceAll('\\', '/').slice(1))
  .filter((x) => !['desktop', 'dist'].includes(x))
assert.deepEqual(files.sort(), allowed.sort())
const hash = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const file = 'Notara-Studio-Setup-' + require('../package.json').version + '.exe'
const installer = path.join('release', file)
const result = { installer: file, bytes: fs.statSync(installer).size, sha256: hash(installer), files }
if (process.env.STUDIO_EXE) {
  const installed = path.join(path.dirname(process.env.STUDIO_EXE), 'resources', 'app.asar')
  assert.equal(hash(installed), hash(root))
  assert.equal(hash(installed + '.unpacked/dist/studio.sf2'), hash('assets/GeneralUser-GS.sf2'))
  result.installedMatches = true
}
fs.writeFileSync('results/package.json', JSON.stringify(result, null, 2))
console.log('Packaged file inventory validated')
