// Explicit local-only round trip. No events or paths enter the test report.
const fs = require('node:fs'),
  path = require('node:path')
const { readMidi, saveMidi } = require('../src/midi.ts')
const { execFileSync } = require('node:child_process')
fs.mkdirSync('scratch', { recursive: true })
for (const name of fs.readdirSync('songs').filter((v) => /\.midi?$/i.test(v))) {
  const file = path.join('songs', name),
    data = fs.readFileSync(file)
  const song = readMidi(data)
  const dest = 'scratch/check.mid'
  fs.writeFileSync(dest, saveMidi(song))
  execFileSync('uv', ['run', 'python', 'tests/compare.py', file, dest], { stdio: 'inherit' })
  if (!data.equals(fs.readFileSync(file))) throw Error('Source changed')
  console.log({
    tracks: song.tracks.length,
    parts: song.tracks.filter((t) => !t.meta).length,
    ppq: song.ppq,
    warning: song.warnings,
  })
}
