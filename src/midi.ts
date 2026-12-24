// SMF byte encoding belongs to https://github.com/carter-thaxton/midi-file.
// The editor owns the mapping between event pairs and notes in a placement.
import { parseMidi, writeMidi, type MidiEvent } from 'midi-file'
import {
  createClip,
  kindFor,
  notesOf,
  track,
  id,
  type Note,
  type EventAt,
  type Song,
  type Track,
} from './song.ts'

// Validate outer chunk lengths before giving a parser a potentially truncated file.
function validate(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (
    bytes.length < 14 ||
    bytes.length > 16 * 1024 * 1024 ||
    view.getUint32(0) !== 0x4d546864 ||
    view.getUint32(4) !== 6
  )
    throw Error('invalid')
  if (view.getUint16(8) > 1 || !view.getUint16(12) || view.getUint16(12) >= 32768)
    throw Error('unsupported')
  const count = view.getUint16(10)
  if (!count || count > 256 || (view.getUint16(8) === 0 && count !== 1)) throw Error('invalid')
  let p = 14
  for (let i = 0; i < count; i++) {
    if (p + 8 > bytes.length || view.getUint32(p) !== 0x4d54726b) throw Error('invalid')
    p += 8 + view.getUint32(p + 4)
    if (p > bytes.length) throw Error('invalid')
  }
  if (p !== bytes.length) throw Error('invalid')
}
export function readMidi(bytes: Uint8Array): Song {
  validate(bytes)
  const file = parseMidi(bytes)
  const s: Song = {
    ppq: file.header.ticksPerBeat!,
    tracks: [],
    patterns: {},
    master: 0.8,
    warnings: false,
  }
  let total = 0
  for (const raw of file.tracks) {
    const groups = new Map<number, EventAt[]>()
    let tick = 0
    raw.forEach((event, order) => {
      tick += event.deltaTime
      if (++total > 500000 || tick > 0xfffffff || event.deltaTime < 0 || !Number.isInteger(tick))
        throw Error('unsupported')
      if (
        (event.type === 'setTempo' && !event.microsecondsPerBeat) ||
        (event.type === 'timeSignature' && (!event.numerator || event.denominator > 128))
      )
        throw Error('invalid')
      if ('data' in event) event.data = Array.from(event.data)
      if (['sysEx', 'endSysEx', 'unknownMeta', 'portPrefix'].includes(event.type)) s.warnings = true
      const group =
        file.header.format === 0 && 'channel' in event && event.type !== 'channelPrefix'
          ? event.channel
          : -1
      if (!groups.has(group)) groups.set(group, [])
      groups.get(group)!.push({ tick, order, event })
    })
    if (raw.at(-1)?.type !== 'endOfTrack') throw Error('invalid')
    for (const [, events] of [...groups].sort(([a], [b]) => a - b)) {
      const t = track('piano', true)
      s.tracks.push(t)
      t.end = tick
      const open = new Map<number, EventAt[]>(),
        notes: Note[] = []
      for (const e of events) {
        const ev = e.event
        if (ev.type === 'endOfTrack') continue
        if (ev.type === 'trackName') t.name = ev.text.trim().slice(0, 100)
        if (ev.type === 'programChange' && t.meta) {
          t.ch = ev.channel
          t.program = ev.programNumber
        }
        if (ev.type === 'noteOn' || ev.type === 'noteOff') {
          const key = ev.channel * 128 + ev.noteNumber
          if (ev.noteNumber > 127 || ev.velocity > 127) throw Error('invalid')
          if (ev.type === 'noteOn') {
            if (t.meta) t.ch = ev.channel
            t.meta = false
            if (!open.has(key)) open.set(key, [])
            open.get(key)!.push(e)
            continue
          }
          const start = open.get(key)?.shift()
          if (start?.event.type === 'noteOn') {
            notes.push({
              id: id(),
              start: start.tick,
              len: e.tick - start.tick,
              ch: ev.channel,
              pitch: ev.noteNumber,
              vel: start.event.velocity,
              release: ev.velocity,
              on: start.order,
              off: e.order,
            })
            continue
          }
          s.warnings = true
        }
        t.events.push(e)
      }
      for (const pending of open.values())
        if (pending.length) {
          s.warnings = true
          t.events.push(...pending)
        }
      const pc = events.find((e) => e.event.type === 'programChange' && e.event.channel === t.ch)
      if (pc?.event.type === 'programChange') {
        t.program = pc.event.programNumber
        t.meta = false
      }
      t.kind = kindFor(t.ch, t.program)
      if (!t.meta) {
        const c = createClip(s, t, 0, tick || s.ppq * 4)
        s.patterns[c.pid] = notes
      }
    }
  }
  if (!s.tracks.some((t) => !t.meta)) {
    const t = track('piano')
    s.tracks.push(t)
    createClip(s, t, 0, s.ppq * 4)
  }
  return s
}
const byTick = (a: EventAt, b: EventAt) => a.tick - b.tick || a.order - b.order
export function trackEvents(s: Song, t: Track): EventAt[] {
  const events = [...t.events]
  for (const n of notesOf(s, t)) {
    const base = { channel: n.ch, noteNumber: n.pitch, deltaTime: 0 }
    events.push(
      { tick: n.start, order: n.on, event: { ...base, type: 'noteOn', velocity: n.vel } },
      { tick: n.start + n.len, order: n.off, event: { ...base, type: 'noteOff', velocity: n.release } },
    )
  }
  return events.sort(byTick)
}
export function timeline(s: Song) {
  return s.tracks
    .flatMap((t, index) => trackEvents(s, t).map((e) => ({ ...e, index })))
    .sort((a, b) => a.tick - b.tick || a.index - b.index || a.order - b.order)
}
export function saveMidi(s: Song) {
  const tracks = s.tracks.map((t) => {
    const result: MidiEvent[] = []
    let prev = 0
    for (const { event, tick } of trackEvents(s, t)) {
      if (!Number.isSafeInteger(tick) || tick < prev || tick > 0xfffffff) throw Error('unsupported')
      result.push({ ...event, deltaTime: tick - prev })
      prev = tick
    }
    result.push({ type: 'endOfTrack', deltaTime: Math.max(0, t.end - prev) })
    return result
  })
  return Uint8Array.from(
    writeMidi(
      { header: { format: 1, numTracks: tracks.length, ticksPerBeat: s.ppq }, tracks },
      { running: false },
    ),
  )
}
