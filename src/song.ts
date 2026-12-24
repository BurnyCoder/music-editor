// The file clock is authoritative. Drawing and audio may transform a view of these ticks.
import type { MidiEvent } from 'midi-file'
export const id = () => crypto.randomUUID() as string
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const grid = (tick: number, unit: number) =>
  Math.max(0, Math.round(Math.round(tick / unit) * unit))
export const programs = [0, 4, 0, 33]
export const channels = [0, 1, 9, 2]
export const kinds = ['piano', 'keyboard', 'drums', 'bass'] as const
export type Kind = (typeof kinds)[number]
export const kindFor = (ch: number, program: number): Kind =>
  ch === 9 ? 'drums' : program >= 32 && program <= 39 ? 'bass' : program < 4 ? 'piano' : 'keyboard'
export type Note = {
  id: string
  pitch: number
  start: number
  len: number
  vel: number
  ch: number
  release: number
  on: number
  off: number
}
export type Clip = {
  id: string
  pid: string
  start: number
  offset: number
  length: number
  mute: boolean
}
export type EventAt = { tick: number; order: number; event: MidiEvent }
export type Mix = { gain: number; pan: number; mute: boolean; solo: boolean }
export type Track = Mix & {
  id: string
  name: string
  kind: Kind
  ch: number
  program: number
  meta: boolean
  events: EventAt[]
  end: number
  clips: Clip[]
}
export type Song = {
  ppq: number
  tracks: Track[]
  patterns: Record<string, Note[]>
  master: number
  warnings: boolean
}
export type Played = Note & { clip: string; pid: string }
export function track(kind: Kind, meta = false): Track {
  const k = kinds.indexOf(kind)
  return {
    id: id(),
    kind,
    ch: channels[k],
    program: programs[k],
    name: '',
    meta,
    gain: 1,
    pan: 0,
    mute: false,
    solo: false,
    events: [],
    end: 0,
    clips: [],
  }
}
export function createClip(s: Song, t: Track, start: number, length: number) {
  const clip = { id: id(), pid: id(), start, offset: 0, length, mute: false }
  s.patterns[clip.pid] = []
  t.clips.push(clip)
  return clip
}
export function setInstrument(t: Track, kind: Kind, s: Song, ch: number) {
  const program = programs[kinds.indexOf(kind)]
  t.kind = kind
  t.program = program
  t.ch = ch
  t.events = t.events.filter(
    ({ event: e }) =>
      e.type !== 'programChange' && !(e.type === 'controller' && [0, 32].includes(e.controllerType)),
  )
  for (const { event: e } of t.events) if ('channel' in e && e.type !== 'channelPrefix') e.channel = ch
  t.events.push({
    tick: 0,
    order: -1,
    event: { type: 'programChange', channel: ch, programNumber: program, deltaTime: 0 },
  })
  for (const c of t.clips) for (const n of s.patterns[c.pid]) n.ch = ch
}
export function addTrack(s: Song, kind: Kind) {
  const t = track(kind)
  const used = new Set(
    s.tracks
      .filter((t) => !t.meta)
      .flatMap((t) => [t.ch, ...t.clips.flatMap((c) => s.patterns[c.pid].map((n) => n.ch))]),
  )
  const free = Array.from({ length: 16 }, (_, i) => i).find((i) => i !== 9 && !used.has(i))
  if (kind !== 'drums' && used.has(t.ch)) {
    if (free === undefined) throw Error('channels')
    t.ch = free
  }
  s.tracks.push(t)
  createClip(s, t, 0, s.ppq * 4)
  setInstrument(t, kind, s, t.ch)
  return t
}
export function newSong(): Song {
  const conductor = track('piano', true)
  conductor.events = [
    { tick: 0, order: 0, event: { type: 'setTempo', microsecondsPerBeat: 500000, deltaTime: 0 } },
    {
      tick: 0,
      order: 1,
      event: {
        type: 'timeSignature',
        numerator: 4,
        denominator: 4,
        metronome: 24,
        thirtyseconds: 8,
        deltaTime: 0,
      },
    },
  ]
  const s: Song = { ppq: 480, master: 0.8, tracks: [conductor], patterns: {}, warnings: false }
  for (const kind of kinds) addTrack(s, kind)
  return s
}
// Offset selects a window on a source pattern. Adjacent windows can share a held note.
export function notesOf(s: Song, t: Track, includeMuted = false): Played[] {
  const result: Played[] = []
  const tails = new Map<string, Played>()
  for (const c of [...t.clips].sort((a, b) => a.start - b.start)) {
    if (c.mute && !includeMuted) continue
    for (const n of s.patterns[c.pid]) {
      const left = Math.max(c.offset, n.start),
        right = Math.min(c.offset + c.length, n.start + n.len)
      if (right <= left && !(n.len === 0 && n.start >= c.offset && n.start < c.offset + c.length))
        continue
      const start = c.start + left - c.offset
      const key = c.pid + ':' + n.id + ':' + (c.start - c.offset)
      const prev = tails.get(key)
      if (prev && prev.start + prev.len === start && left > n.start) {
        prev.len += right - left
        continue
      }
      const item = { ...n, clip: c.id, pid: c.pid, start, len: right - left }
      result.push(item)
      tails.set(key, item)
    }
  }
  return result.sort((a, b) => a.start - b.start || a.on - b.on)
}
export function place(
  s: Song,
  t: Track,
  pitch: number,
  at: number,
  len: number,
  vel: number,
  preferred?: string,
) {
  let c =
    t.clips.find((c) => c.id === preferred && at >= c.start && at < c.start + c.length) ??
    t.clips.find((c) => at >= c.start && at < c.start + c.length)
  if (!c) {
    const before = Math.max(
      0,
      ...t.clips.filter((c) => c.start + c.length <= at).map((c) => c.start + c.length),
    )
    const bar = bars(s, at).at(-1)!
    const start = Math.max(before, bar.start)
    c = createClip(s, t, start, Math.max(bar.start + bar.length, at + len) - start)
  }
  const n = {
    id: id(),
    pitch,
    ch: t.ch,
    start: at - c.start + c.offset,
    len,
    vel,
    release: 0,
    on: 100000000,
    off: 99999999,
  }
  s.patterns[c.pid].push(n)
  const oldLength = c.length
  for (const sibling of t.clips)
    if (sibling.pid === c.pid && sibling.offset === c.offset && sibling.length === oldLength)
      sibling.length = Math.max(sibling.length, at + len - c.start)
  return n
}
export function duplicate(s: Song, t: Track, c: Clip, linked: boolean) {
  const copy = { ...c, id: id(), start: c.start + c.length }
  if (!linked) unique(s, copy)
  t.clips.push(copy)
  return copy
}
export function unique(s: Song, c: Clip) {
  const notes = s.patterns[c.pid]
  c.pid = id()
  s.patterns[c.pid] = notes.map((n) => ({ ...n }))
}
export function split(_s: Song, t: Track, c: Clip, at: number) {
  if (at <= c.start || at >= c.start + c.length) return
  const d = at - c.start
  t.clips.push({ ...c, id: id(), start: at, length: c.length - d, offset: c.offset + d })
  c.length = d
}
export function endOf(s: Song) {
  let end = 0
  for (const t of s.tracks) {
    end = Math.max(end, t.end)
    for (const c of t.clips) if (s.patterns[c.pid].length) end = Math.max(end, c.start + c.length)
  }
  return end || s.ppq * 4
}
function changes(s: Song, type: 'setTempo' | 'timeSignature') {
  return s.tracks
    .flatMap((t) => t.events.filter((x) => x.event.type === type))
    .sort((a, b) => a.tick - b.tick || a.order - b.order)
}
export function setTempo(s: Song, bpm: number, at = 0) {
  const point = changes(s, 'setTempo')
    .filter((x) => x.tick <= at)
    .at(-1)
  const tempo = Math.round(60000000 / clamp(bpm, 20, 400))
  if (point?.event.type === 'setTempo') point.event.microsecondsPerBeat = tempo
  else
    s.tracks[0].events.push({
      tick: 0,
      order: -2,
      event: { type: 'setTempo', deltaTime: 0, microsecondsPerBeat: tempo },
    })
}
// Integrate each constant-tempo interval and invert it for recording and seeking.
export function clock(s: Song) {
  const map = [{ tick: 0, sec: 0, rate: 0.5 / s.ppq }]
  for (const { tick, event: e } of changes(s, 'setTempo'))
    if (e.type === 'setTempo') {
      const last = map.at(-1)!
      map.push({
        tick,
        sec: last.sec + (tick - last.tick) * last.rate,
        rate: e.microsecondsPerBeat / 1e6 / s.ppq,
      })
    }
  function at(x: number, key: 'sec' | 'tick') {
    let lo = 0,
      hi = map.length
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1
      if (map[mid][key] <= x) lo = mid
      else hi = mid
    }
    return map[lo]
  }
  return {
    seconds: (tick: number) => {
      const a = at(tick, 'tick')
      return a.sec + (tick - a.tick) * a.rate
    },
    tick: (sec: number) => {
      const a = at(sec, 'sec')
      return Math.round(a.tick + (sec - a.sec) / a.rate)
    },
    bpm: (tick: number) => Math.round(60 / (s.ppq * at(tick, 'tick').rate)),
  }
}
export type Bar = { start: number; length: number; num: number; den: number }
export function bars(s: Song, until: number) {
  const meters = changes(s, 'timeSignature')
  let start = 0,
    i = 0,
    num = 4,
    den = 4
  const list: Bar[] = []
  while (start <= until && list.length < 50000) {
    while (meters[i] && meters[i].tick <= start) {
      const e = meters[i++].event
      if (e.type === 'timeSignature') {
        num = e.numerator
        den = e.denominator
      }
    }
    const length = Math.max(
      1,
      Math.min(Math.round((s.ppq * 4 * num) / den), (meters[i]?.tick ?? Infinity) - start),
    )
    list.push({ start, length, num, den })
    start += length
  }
  return list
}
