// Isolate the effect of replacing exact timing with visibly rounded grid coordinates.
const fs = require('node:fs')
const { readMidi, saveMidi } = require('../src/midi.ts')
const { grid } = require('../src/song.ts')
const s = readMidi(fs.readFileSync('scratch/single.mid'))
const n = Object.values(s.patterns)[0][0]
fs.writeFileSync('scratch/unchanged.mid', saveMidi(s))
n.pitch += 2
fs.writeFileSync('scratch/pitch.mid', saveMidi(s))
n.pitch -= 2
n.start = grid(n.start, s.ppq / 4)
fs.writeFileSync('scratch/rounded.mid', saveMidi(s))
