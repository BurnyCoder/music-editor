// Isolated MIDI events exercise editing semantics without shipping a composition.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeMidi, parseMidi } from 'midi-file'
import { readMidi, saveMidi, timeline } from '../src/midi.ts'
import { clock, bars, newSong, place, split, duplicate, unique, notesOf } from '../src/song.ts'
const isolated = Uint8Array.from(
  writeMidi({
    header: { format: 0, numTracks: 1, ticksPerBeat: 120 },
    tracks: [
      [
        { type: 'setTempo', deltaTime: 0, microsecondsPerBeat: 500000 },
        { type: 'controller', deltaTime: 0, channel: 0, controllerType: 64, value: 100 },
        { type: 'noteOn', deltaTime: 123, channel: 0, noteNumber: 50, velocity: 85 },
        { type: 'setTempo', deltaTime: 17, microsecondsPerBeat: 750000 },
        { type: 'noteOff', channel: 0, noteNumber: 50, velocity: 11, deltaTime: 89 },
        { type: 'endOfTrack', deltaTime: 9 },
      ],
    ],
  }),
)
test('Pitch edit keeps leading rest, velocities, tempo, end, controller and PPQ', () => {
  const s = readMidi(isolated),
    t = s.tracks.find((t) => !t.meta)!
  s.patterns[t.clips[0].pid][0].pitch += 2
  const output = saveMidi(s),
    r = readMidi(output)
  const n = notesOf(
    r,
    r.tracks.find((t) => !t.meta)!,
  )[0]
  assert.deepEqual(
    [parseMidi(output).header.format, r.ppq, n.start, n.len, n.pitch, n.vel, n.release],
    [1, 120, 123, 106, 52, 85, 11],
  )
  assert.equal(timeline(r).filter((x) => x.event.type === 'controller').length, 1)
  assert.equal(clock(r).seconds(260), 140 / 240 + 0.75)
  assert.equal(r.tracks.at(-1)!.end, 238)
  assert.equal(clock(r).tick(clock(r).seconds(203)), 203)
})
test('Meter changes and timing math use the original beat unit', () => {
  const s = newSong()
  s.tracks[0].events.push({
    tick: 1920,
    order: 1,
    event: {
      type: 'timeSignature',
      numerator: 6,
      denominator: 8,
      deltaTime: 0,
      thirtyseconds: 8,
      metronome: 36,
    },
  })
  assert.equal(bars(s, 4200)[1].length, 1440)
})
test('Invalid MIDI fails without creating a song', () => {
  assert.throws(() => readMidi(isolated.slice(0, -1)))
  const b = isolated.slice()
  b[9] = 2
  assert.throws(() => readMidi(b))
})
test('Splitting through one note does not add an attack', () => {
  const s = newSong(),
    t = s.tracks[1]
  const n = place(s, t, 61, 420, 240, 92)
  split(s, t, t.clips[0], 480)
  assert.equal(notesOf(s, t).length, 1)
  assert.equal(notesOf(s, t)[0].len, n.len)
})
test('Linked copy responds to edit until it is detached', () => {
  const s = newSong(),
    t = s.tracks[1]
  const n = place(s, t, 60, 0, 120, 92)
  const c = duplicate(s, t, t.clips[0], true)
  n.vel = 42
  assert.deepEqual(
    notesOf(s, t).map((n) => n.vel),
    [42, 42],
  )
  unique(s, c)
  n.vel = 90
  assert.deepEqual(
    notesOf(s, t).map((n) => n.vel),
    [90, 42],
  )
  c.mute = true
  assert.equal(notesOf(s, t).length, 1)
})
