// A metadata-only import exercises the same labels without a private MIDI file.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeMidi } from 'midi-file'
import { readMidi, saveMidi } from '../src/midi.ts'
import { track } from '../src/song.ts'
import { trackName } from '../src/track-names.ts'

test('Czech track names follow the language switch and leave MIDI metadata intact', () => {
  const names = {
    vocals: 'Zpěv',
    leadbrass: 'Sólové žestě',
    underbrass: 'Doprovodné žestě',
    organ: 'Varhany',
    warmstrings: 'Hřejivé smyčce',
    'bass pedals': 'Basové pedály',
    slapbass: 'Slapová basa',
    'lead guitar': 'Sólová kytara',
    whistle: 'Píšťalka',
    'drive guitar': 'Zkreslená kytara',
    effect: 'Efekt',
    crash: 'Činel crash',
    hihats: 'Činely hi-hat',
    drums: 'Bicí',
  }
  const bytes = Uint8Array.from(
    writeMidi({
      header: { format: 1, numTracks: Object.keys(names).length, ticksPerBeat: 480 },
      tracks: Object.keys(names).map((text) => [
        { type: 'trackName', text, deltaTime: 0 },
        { type: 'programChange', channel: 0, programNumber: 4, deltaTime: 0 },
        { type: 'endOfTrack', deltaTime: 0 },
      ]),
    }),
  )
  const song = readMidi(bytes)
  const displayed = (cs: boolean) => song.tracks.map((t) => trackName(t, cs))
  assert.deepEqual(displayed(true), Object.values(names))
  assert.deepEqual(saveMidi(song), bytes)
  assert.deepEqual(displayed(false), Object.keys(names))
})

test('Only whole labels match, and unnamed tracks still use their instrument', () => {
  const t = track('bass')
  assert.equal(trackName(t, true), 'Basa')
  assert.equal(trackName(t, false), 'Bass')
  for (const name of ['Lead Brass', 'LEAD_BRASS', 'lead-brass']) {
    assert.equal(trackName({ ...t, name }, true), 'Sólové žestě')
    assert.equal(trackName({ ...t, name }, false), name)
  }
  for (const name of ['Lead guitar 2', 'My drums', 'V o c a l s', 'Varhany', 'constructor']) {
    assert.equal(trackName({ ...t, name }, true), name)
  }
})
