// File identity includes content. An older draft must never replace external edits.
const fs = require('node:fs'),
  path = require('node:path')
const { randomUUID, createHash } = require('node:crypto')
const digest = (data) => createHash('sha256').update(data).digest('hex')
const read = (file, def = null) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return def
  }
}
function atomic(file, data, beforeCommit) {
  const tmp = file + '.' + randomUUID() + '.tmp'
  try {
    fs.writeFileSync(tmp, data, { flag: 'wx', flush: true })
    beforeCommit?.()
    fs.renameSync(tmp, file)
  } finally {
    fs.rmSync(tmp, { force: true })
  }
}
function midiFile(file) {
  if (!/\.midi?$/i.test(file) || !path.isAbsolute(file) || fs.statSync(file).size > 16 * 1024 * 1024)
    throw Error('invalid')
  return fs.readFileSync(file)
}
class Sessions {
  constructor(root) {
    this.dir = path.join(root, 'sessions')
    fs.mkdirSync(this.dir, { recursive: true })
    this.index = path.join(this.dir, 'index.json')
    this.list = read(this.index, [])
    this.refs = new Map()
  }
  token(file = '', hash = '', owned = false, key = randomUUID()) {
    const ref = randomUUID()
    this.refs.set(ref, { file, hash, owned, key })
    return { ref, name: path.basename(file), owned }
  }
  draft(rec) {
    return rec && /^[a-f0-9-]+$/.test(rec.key) ? read(path.join(this.dir, rec.key + '.json')) : null
  }
  open(file) {
    const bytes = midiFile(file),
      hash = digest(bytes)
    const same = this.list.find((x) => x.file === file && x.hash === hash)
    const other = this.list.find((x) => x.file === file)
    const moved = this.list.find((x) => x.hash === hash && x.file !== file && !fs.existsSync(x.file))
    const rec = same || other || moved
    const reason = same ? 'match' : other ? 'changed' : moved ? 'moved' : 'plain'
    return {
      ...this.token(file, hash, !!same?.owned, same?.key),
      bytes,
      draft: this.draft(rec),
      reason,
    }
  }
  last() {
    const rec = this.list[0]
    if (!rec) return this.token()
    if (rec.file && fs.existsSync(rec.file)) return this.open(rec.file)
    // A missing file may have moved. Keep its old identity available to the relink flow.
    return {
      ...this.token('', '', false, rec.file ? undefined : rec.key),
      draft: this.draft(rec),
      name: path.basename(rec.file),
      reason: rec.file ? 'missing' : 'match',
    }
  }
  history() {
    return this.list
      .slice(0, 20)
      .map(({ key, file, date }) => ({ key, name: path.basename(file), date }))
  }
  recover(key) {
    const rec = this.list.find((x) => x.key === key)
    if (!rec) throw Error('invalid')
    return { ...this.token(), draft: this.draft(rec), name: path.basename(rec.file), reason: 'missing' }
  }
  remember(ref, draft) {
    const rec = this.refs.get(ref)
    if (!rec || !draft?.song?.tracks) throw Error('invalid')
    const saved = { ...rec, date: Date.now() }
    atomic(path.join(this.dir, rec.key + '.json'), JSON.stringify(draft))
    const next = [saved, ...this.list.filter((x) => x.key !== rec.key)]
    atomic(this.index, JSON.stringify(next))
    this.list = next
  }
  save(ref, file, data) {
    const rec = this.refs.get(ref)
    if (
      !rec ||
      !path.isAbsolute(file) ||
      !/\.midi?$/i.test(file) ||
      !(data instanceof Uint8Array) ||
      data.length > 16 * 1024 * 1024 ||
      Buffer.from(data.slice(0, 4)).toString() !== 'MThd'
    )
      throw Error('invalid')
    const same = file.toLowerCase() === rec.file.toLowerCase()
    if (same && !rec.owned) throw Error('protect')
    atomic(file, data, () => {
      if (same && (!fs.existsSync(file) || digest(midiFile(file)) !== rec.hash)) throw Error('changed')
    })
    return this.token(file, digest(data), true, same ? rec.key : undefined)
  }
}
module.exports = { Sessions, atomic }
