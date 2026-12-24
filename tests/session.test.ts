import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, renameSync, mkdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { newSong } from '../src/song.ts'
import { saveMidi } from '../src/midi.ts'
const { Sessions, atomic } = createRequire(import.meta.url)('../desktop/sessions.cjs')
test('Restore a mix, relink a moved file, distinguish a rewritten source and keep the draft', () => {
  const root = mkdtempSync(join(tmpdir(), 'notara-check-'))
  try {
    const s = new Sessions(root),
      file = join(root, 'Žluťoučký.mid'),
      moved = join(root, 'moved.mid')
    const song = newSong()
    writeFileSync(file, saveMidi(song))
    const opened = s.open(file)
    song.tracks[1].pan = -0.2
    s.remember(opened.ref, { song, dirty: true })
    assert.equal(s.last().draft.song.tracks[1].pan, -0.2)
    renameSync(file, moved)
    const missing = s.last()
    assert.equal(missing.reason, 'missing')
    s.remember(missing.ref, missing.draft)
    const relink = s.open(moved)
    assert.equal(relink.reason, 'moved')
    s.remember(relink.ref, relink.draft)
    const changed = newSong()
    changed.ppq = 120
    writeFileSync(moved, saveMidi(changed))
    assert.equal(s.open(moved).reason, 'changed')
    assert.throws(() => s.save(relink.ref, moved, saveMidi(song)))
    assert.deepEqual(new Uint8Array(readFileSync(moved)), saveMidi(changed))
    const backup = s.last().draft
    assert.equal(backup.song.tracks[1].pan, -0.2)
    assert.throws(() =>
      atomic(moved, new Uint8Array(4), () => {
        throw Error('interrupted')
      }),
    )
    assert.deepEqual(new Uint8Array(readFileSync(moved)), saveMidi(changed))
    mkdirSync(join(root, 'dir.mid'))
    assert.throws(() => atomic(join(root, 'dir.mid'), 'blocked'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
