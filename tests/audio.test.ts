// Isolated notes and one drum hit exercise the actual bank. No audio files are created.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Bus } from '../src/bus.ts'
import { newSong } from '../src/song.ts'
test('Each real instrument renders, then mute and solo suppress the correct path', async () => {
  const data = readFileSync('assets/GeneralUser-GS.sf2')
  const b = new Bus(48000, data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))
  const s = newSong()
  const l = new Float32Array(128),
    r = l.slice()
  const peak = () => {
    let p = 0
    for (let i = 0; i < 60; i++) {
      l.fill(0)
      r.fill(0)
      b.process(l, r)
      p = Math.max(p, ...l.map(Math.abs), ...r.map(Math.abs))
    }
    return p
  }
  b.mix(s.tracks, s.master)
  for (const [i, t] of s.tracks.entries()) {
    if (t.meta) continue
    b.reset()
    b.live(i, t.ch, t.program, t.ch === 9 ? 36 : 60, 100)
    assert.ok(peak() > 1e-5, t.kind)
    t.mute = true
    b.mix(s.tracks, s.master)
    assert.equal(peak(), 0)
    t.mute = false
    b.mix(s.tracks, s.master)
  }
  b.reset()
  b.live(1, 0, 0, 60, 90)
  b.live(2, 0, 4, 60, 90)
  s.tracks[1].solo = true
  s.tracks[1].pan = -1
  b.mix(s.tracks, 1)
  assert.ok(peak() > 0)
  assert.ok(r.every((v) => v === 0))
  s.tracks[1].mute = true
  b.mix(s.tracks, 1)
  assert.equal(peak(), 0)
  s.tracks[1].solo = false
  b.mix(s.tracks, 1)
  assert.ok(peak() > 0)
  b.mix(s.tracks, 0)
  assert.equal(peak(), 0)
})
