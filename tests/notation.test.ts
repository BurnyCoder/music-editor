import { test } from 'node:test'
import assert from 'node:assert/strict'
import { line, linePitch, nearestDuration } from '../src/notation.ts'
test('Staff hit targets invert VexFlow positions in treble and bass', () => {
  for (const clef of ['piano', 'bass'] as const)
    for (let pitch = 21; pitch <= 108; pitch++) {
      if (![1, 3, 6, 8, 10].includes(pitch % 12))
        assert.equal(linePitch(line(pitch, clef, false), clef), pitch)
    }
  assert.equal(nearestDuration(119, 120), 4)
})
