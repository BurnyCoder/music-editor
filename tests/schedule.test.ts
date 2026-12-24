// These tests inspect scheduling state only. No sound or melodies are generated.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newSong, place } from '../src/song.ts'
import { schedule } from '../src/schedule.ts'
import { readMidi, saveMidi } from '../src/midi.ts'
import { writeMidi, type MidiEvent } from 'midi-file'
test('Seek restores pedal-held key and stop at pedal release', () => {
  const s = newSong(),
    t = s.tracks[1]
  place(s, t, 60, 120, 240, 100)
  for (const [tick, value] of [
    [0, 127],
    [480, 0],
  ])
    t.events.push({
      tick,
      order: 1,
      event: { type: 'controller', channel: 0, controllerType: 64, value, deltaTime: 0 },
    })
  const cues = schedule(s, 410)
  assert.deepEqual(
    cues.filter((v) => v.time <= 0).map((v) => v.event.type),
    ['programChange', 'controller', 'noteOn', 'noteOff'],
  )
  assert.equal(schedule(s, 481).filter((c) => c.event.type === 'noteOn').length, 0)
  assert.equal(schedule(s, 0).find((c) => c.event.type === 'noteOn')?.time, 0.125)
})
test('Type 0 channels become separate parts with exact simultaneous positions', () => {
  const data: MidiEvent[] = [
    { type: 'noteOn', channel: 0, velocity: 90, deltaTime: 23, noteNumber: 60 },
    { type: 'noteOn', channel: 1, velocity: 90, deltaTime: 0, noteNumber: 60 },
    { type: 'noteOff', channel: 0, velocity: 0, deltaTime: 50, noteNumber: 60 },
    { type: 'noteOff', channel: 1, velocity: 0, deltaTime: 0, noteNumber: 60 },
    { type: 'endOfTrack', deltaTime: 1 },
  ]
  const s = readMidi(
    Uint8Array.from(
      writeMidi({ header: { format: 0, numTracks: 1, ticksPerBeat: 96 }, tracks: [data] }),
    ),
  )
  assert.equal(s.tracks.filter((t) => !t.meta).length, 2)
  const copy = readMidi(saveMidi(s))
  assert.deepEqual(
    Object.values(copy.patterns).map((ns) => [ns[0].ch, ns[0].start, ns[0].len]),
    [
      [0, 23, 50],
      [1, 23, 50],
    ],
  )
})
