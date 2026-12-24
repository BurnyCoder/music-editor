// The score, roll, timeline, mixer and keyboard share a single transaction history.
import {
  newSong,
  endOf,
  notesOf,
  clock,
  place,
  grid,
  clamp,
  unique,
  createClip,
  duplicate,
  split,
  addTrack,
  setInstrument,
  bars,
  type Kind,
  type Song,
  type Track,
  type Played,
  type Note,
  type Clip,
} from './song.ts'
import { readMidi, saveMidi } from './midi.ts'
import { Engine } from './audio.ts'
type Prefs = {
  cs: boolean
  layout: 'split' | 'tracks' | 'score'
  tab: 'roll' | 'sheet' | 'steps'
  dock: 'keys' | 'mix' | ''
  height: number
  ratio: number
  side: number
  zoom: number
  first: number
  step: number
  duration: number
  velocity: number
  octave: number
  flat: boolean
  qwertz: boolean
  track: string
  clip: string
  note: string
  tick: number
}
type Draft = { song: Song; p: Prefs; dirty: boolean }
type Result = {
  ref: string
  name: string
  owned: boolean
  bytes?: Uint8Array
  draft?: Draft
  reason?: string
  error?: string
}
type Recent = { key: string; name: string; date: number }
declare global {
  interface Window {
    studio: {
      last(): Promise<Result>
      fresh(): Promise<Result>
      open(cs: boolean): Promise<Result | null>
      save(ref: string, data: Uint8Array, as: boolean, cs: boolean): Promise<Result | null>
      draft(ref: string, d: Draft): boolean
      history(): Promise<Recent[]>
      recover(key: string): Promise<Result>
    }
  }
}
const labels: Record<Kind, [string, string]> = {
  piano: ['Piano', 'Klavír'],
  keyboard: ['Keyboard', 'Klávesy'],
  drums: ['Drums', 'Bicí'],
  bass: ['Bass', 'Basa'],
}
export const pads = [36, 38, 42, 46, 41, 45, 49, 51]
export const padLabels = [
  ['Kick', 'Kopák'],
  ['Snare', 'Virbl'],
  ['Closed hat', 'Zavřená hi-hat'],
  ['Open hat', 'Otevřená hi-hat'],
  ['Low tom', 'Nízký tom'],
  ['Tom', 'Tom'],
  ['Crash', 'Crash'],
  ['Ride', 'Ride'],
]
const mapping = [
  'KeyA',
  'KeyW',
  'KeyS',
  'KeyE',
  'KeyD',
  'KeyF',
  'KeyT',
  'KeyG',
  'KeyY',
  'KeyH',
  'KeyU',
  'KeyJ',
  'KeyK',
  'KeyO',
  'KeyL',
  'KeyP',
  'Semicolon',
]
export function pitchName(p: number, cs = false, flat = false) {
  const name = (
    flat
      ? ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', cs ? 'B' : 'B♭', cs ? 'H' : 'B']
      : ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', cs ? 'H' : 'B']
  )[p % 12]
  return name + (Math.floor(p / 12) - 1)
}
const defaults: Prefs = {
  cs: false,
  layout: 'split',
  tab: 'sheet',
  dock: '',
  height: 284,
  ratio: 0.46,
  side: 222,
  zoom: 4,
  first: 0,
  step: 16,
  duration: 4,
  velocity: 96,
  octave: 4,
  flat: false,
  qwertz: false,
  track: '',
  clip: '',
  note: '',
  tick: 0,
}
type Snapshot = { song: Song; track: string; clip: string; note: string }
type Press = {
  at: number
  track: string
  pitch: number
  velocity: number
  mode: 'record' | 'step' | 'listen'
}
export class Editor {
  song = newSong()
  p = { ...defaults }
  engine = new Engine()
  audio = 'loading'
  dirty = false
  ready = false
  file: Result = { ref: '', owned: false, name: '' }
  dialog: '' | 'help' | 'history' | 'settings' = ''
  recent: Recent[] = []
  message = ''
  error = false
  private toastId = 0
  private draftTimer = 0
  private pending = false
  private revision = 0
  private listeners = new Set<() => void>()
  undoStack: Snapshot[] = []
  redoStack: Snapshot[] = []
  playing = false
  recording = false
  stepInput = false
  loop = false
  loopStart = 0
  loopEnd = 0
  until = 0
  private lastDisplay = ''
  uniqueOnly = false
  held = new Map<string, Press>()
  time = clock(this.song)
  measures = bars(this.song, this.song.ppq * 64)
  private lastMix = ''
  private mixAt = 0
  get t() {
    return this.song.tracks.find((t) => t.id === this.p.track) ?? this.parts[0]
  }
  get c() {
    return this.t.clips.find((c) => c.id === this.p.clip)
  }
  get note() {
    return this.c && this.song.patterns[this.c.pid].find((n) => n.id === this.p.note)
  }
  get parts() {
    return this.song.tracks.filter((t) => !t.meta)
  }
  get unit() {
    return (this.song.ppq * 4) / this.p.step
  }
  get length() {
    return Math.max(1, Math.round((this.song.ppq * 4) / this.p.duration))
  }
  get linked() {
    return !!this.c && this.t.clips.filter((c) => c.pid === this.c!.pid).length > 1
  }
  get left() {
    return this.measures[this.p.first]?.start ?? 0
  }
  get right() {
    return (
      this.measures[this.p.first + this.p.zoom]?.start ?? this.left + this.p.zoom * this.song.ppq * 4
    )
  }
  get span() {
    return this.right - this.left
  }
  l = (en: string, cs: string) => (this.p.cs ? cs : en)
  names = (k: Kind) => labels[k][Number(this.p.cs)]
  name = (t: Track) => t.name || this.names(t.kind)
  pitch = (n: number) => pitchName(n, this.p.cs, this.p.flat)
  title = () => this.file.name || this.l('Untitled', 'Bez názvu')
  notes = (t = this.t) => notesOf(this.song, t, true)
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  snapshot = () => this.revision
  render = () => {
    this.revision++
    this.listeners.forEach((fn) => fn())
  }
  changed = () => {
    this.render()
    if (!this.ready) return
    this.pending = true
    window.clearTimeout(this.draftTimer)
    this.draftTimer = window.setTimeout(this.flush, 420)
  }
  flush = () => {
    if (!this.pending || !this.file.ref) return true
    try {
      if (window.studio.draft(this.file.ref, { song: this.song, p: this.p, dirty: this.dirty })) {
        this.pending = false
        return true
      }
    } catch {}
    this.toast(this.l('Local draft could not be saved', 'Místní koncept nelze uložit'), true)
    return false
  }
  toast = (message: string, error = false) => {
    this.message = message
    this.error = error
    this.render()
    window.clearTimeout(this.toastId)
    this.toastId = window.setTimeout(
      () => {
        this.message = ''
        this.render()
      },
      error ? 7500 : 3000,
    )
  }
  init = async () => {
    this.engine.onReady = (ok) => {
      this.audio = ok ? 'ready' : 'error'
      this.engine.mix(this.song)
      this.render()
    }
    this.engine.onMeter = (peaks) => {
      document.querySelectorAll<HTMLElement>('[data-meter]').forEach((n) => {
        const v = peaks[Number(n.dataset.meter)] ?? 0
        const db = 20 * Math.log10(Math.max(0.001, v))
        n.style.setProperty('--level', String(clamp((db + 60) / 60, 0, 1)))
        n.classList.toggle('over', v > 1)
      })
    }
    void this.engine.init()
    window.addEventListener('beforeunload', (e) => {
      this.releaseAll()
      if (
        !this.flush() &&
        !confirm(this.l('Draft save failed. Close anyway?', 'Koncept nelze uložit. Přesto zavřít?'))
      )
        e.preventDefault()
    })
    window.addEventListener('blur', this.releaseAll)
    window.addEventListener('keydown', this.keyDown)
    window.addEventListener('keyup', (e) => this.up(e.code))
    const f = await window.studio.last()
    if (!(await this.load(f))) await this.load(await window.studio.fresh())
    this.ready = true
    this.render()
    this.frame()
  }
  private fail = (key: string) => {
    const errors: Record<string, string[]> = {
      unsupported: [
        'Unsupported MIDI format or time division',
        'Nepodporovaný formát MIDI nebo časové dělení',
      ],
      invalid: ['Invalid or incomplete MIDI file', 'Neplatný nebo neúplný soubor MIDI'],
      changed: [
        'File changed on disk. Save a separate copy.',
        'Soubor se změnil. Uložte samostatnou kopii.',
      ],
      protect: [
        'Choose another name to protect the original',
        'Pro zachování originálu vyberte jiný název',
      ],
      channels: ['All melodic MIDI channels are used', 'Všechny melodické kanály MIDI jsou obsazené'],
    }
    this.toast(
      errors[key]?.[Number(this.p.cs)] ??
        this.l('File operation failed', 'Operace se souborem se nezdařila'),
      true,
    )
  }
  async load(f: Result | null) {
    if (!f) return false
    if (f.error) {
      this.fail(f.error)
      return false
    }
    let restore = f.draft
    if (f.reason === 'changed') {
      restore = undefined
      this.toast(
        this.l(
          'The MIDI changed. Older draft available in History.',
          'Soubor MIDI se změnil. Starší koncept najdete v historii.',
        ),
        true,
      )
    }
    if (
      f.reason === 'moved' &&
      !confirm(
        this.l(
          'Matching file found. Reconnect its local session?',
          'Nalezen shodný soubor. Připojit místní relaci?',
        ),
      )
    )
      restore = undefined
    let song
    try {
      song = restore?.song ?? (f.bytes ? readMidi(f.bytes) : newSong())
    } catch (e) {
      this.fail(e instanceof Error && e.message === 'unsupported' ? 'unsupported' : 'invalid')
      return false
    }
    this.stop()
    this.song = song
    this.dirty = !!restore?.dirty || f.reason === 'missing'
    this.file = { ref: f.ref, name: f.name, owned: f.owned }
    const { cs, layout, height, side, ratio, qwertz } = this.p
    this.p = { ...defaults, cs, layout, height, side, ratio, qwertz, ...restore?.p }
    if (!restore) this.focus(this.parts[0])
    this.undoStack = []
    this.redoStack = []
    this.loop = false
    this.loopStart = 0
    this.loopEnd = 0
    this.stepInput = false
    this.dialog = ''
    this.rebuild()
    this.changed()
    if (song.warnings && !restore)
      this.toast(
        this.l(
          'Device messages are preserved. Playback may differ.',
          'Zprávy zařízení zůstanou v souboru. Přehrávání se může lišit.',
        ),
      )
    return true
  }
  async open(fresh = false) {
    this.stop()
    if (!this.flush()) return
    const f = fresh ? await window.studio.fresh() : await window.studio.open(this.p.cs)
    await this.load(f)
  }
  async history() {
    this.stop()
    if (!this.flush()) return
    this.recent = await window.studio.history()
    this.dialog = 'history'
    this.render()
  }
  async recover(key: string) {
    if (this.flush()) await this.load(await window.studio.recover(key))
  }
  async save(as = false) {
    this.pause()
    if (
      this.song.warnings &&
      !confirm(
        this.l(
          'Some device or unmatched events cannot be previewed. Preserve these in the MIDI copy?',
          'Některé zprávy zařízení nebo nepárové události nelze přehrát. Zachovat je v kopii MIDI?',
        ),
      )
    )
      return
    try {
      const f = await window.studio.save(this.file.ref, saveMidi(this.song), as, this.p.cs)
      if (!f) return
      if (f.error) {
        this.fail(f.error)
        return
      }
      this.file = f
      this.dirty = false
      this.changed()
      if (this.flush()) this.toast(this.l('MIDI saved', 'MIDI uloženo'))
    } catch {
      this.fail('file')
    }
  }
  private state = (): Snapshot => ({
    song: this.song,
    track: this.p.track,
    clip: this.p.clip,
    note: this.p.note,
  })
  private rebuild() {
    this.time = clock(this.song)
    this.measures = bars(this.song, Math.max(endOf(this.song), this.p.tick) + this.song.ppq * 96)
    this.p.first = clamp(this.p.first, 0, Math.max(0, this.measures.length - this.p.zoom - 1))
    this.engine.mix(this.song)
    this.lastDisplay = ''
  }
  edit(fn: () => void, mixKey = '') {
    const prev = this.state()
    this.song = structuredClone(this.song)
    try {
      fn()
    } catch (e) {
      this.song = prev.song
      this.fail((e as Error).message)
      return
    }
    if (!mixKey || this.lastMix !== mixKey || Date.now() - this.mixAt > 500) this.undoStack.push(prev)
    this.lastMix = mixKey
    this.mixAt = Date.now()
    if (this.undoStack.length > 40) this.undoStack.shift()
    this.redoStack = []
    this.dirty = true
    if (mixKey) this.engine.mix(this.song)
    else {
      this.rebuild()
      if (this.playing && !this.recording) this.startAt(this.p.tick)
    }
    this.changed()
  }
  undo(redo = false) {
    const next = (redo ? this.redoStack : this.undoStack).pop()
    if (!next) return
    this.pause()
    ;(redo ? this.undoStack : this.redoStack).push(this.state())
    const { song, ...p } = next
    this.song = song
    Object.assign(this.p, p)
    this.dirty = true
    this.rebuild()
    this.changed()
  }
  focus(t: Track, c?: Clip, n = '') {
    if (this.p.track !== t.id) {
      this.p.octave = t.kind === 'bass' ? 2 : 4
      this.uniqueOnly = false
      if (this.p.tab === 'steps' && t.kind !== 'drums') this.p.tab = 'sheet'
    }
    this.p.track = t.id
    this.p.clip =
      c?.id ??
      t.clips.find((c) => c.start <= this.p.tick && this.p.tick < c.start + c.length)?.id ??
      t.clips[0]?.id ??
      ''
    this.p.note = n
  }
  choose(t: Track, c?: Clip, n = '') {
    this.focus(t, c, n)
    this.changed()
  }
  instrument(k: Kind, add = false) {
    this.edit(() => {
      if (add) {
        this.focus(addTrack(this.song, k))
        return
      }
      const used = this.parts
        .filter((t) => t !== this.t)
        .flatMap((t) => [t.ch, ...t.clips.flatMap((c) => this.song.patterns[c.pid].map((n) => n.ch))])
      const available = Array.from({ length: 16 }, (_, i) => i).find(
        (i) => i !== 9 && !used.includes(i),
      )
      const ch =
        k === 'drums' ? 9 : this.t.ch !== 9 && !used.includes(this.t.ch) ? this.t.ch : available
      if (ch === undefined) throw Error('channels')
      setInstrument(this.t, k, this.song, ch)
      this.p.octave = k === 'bass' ? 2 : 4
      if (k !== 'drums' && this.p.tab === 'steps') this.p.tab = 'sheet'
    })
  }
  private detach() {
    if (this.uniqueOnly && this.linked) unique(this.song, this.c!)
  }
  add(
    pitch: number,
    at: number,
    len = this.length,
    velocity = this.p.velocity,
    t = this.t,
    hear = true,
  ) {
    at = Math.max(0, Math.round(at))
    pitch = clamp(pitch, 0, 127)
    this.edit(() => {
      const row = this.song.tracks.find((r) => r.id === t.id)!
      const c =
        row.clips.find((c) => c.id === this.p.clip && at >= c.start && at < c.start + c.length) ??
        row.clips.find((c) => at >= c.start && at < c.start + c.length)
      this.focus(row, c)
      if (c) this.detach()
      const n = place(this.song, row, pitch, at, Math.max(1, len), velocity, c?.id)
      this.focus(
        row,
        row.clips.find(
          (c) => this.song.patterns[c.pid].includes(n) && at >= c.start && at < c.start + c.length,
        ),
        n.id,
      )
    })
    if (hear) this.audition(pitch)
  }
  select(n: Played, t = this.t) {
    this.choose(
      t,
      t.clips.find((c) => c.id === n.clip),
      n.id,
    )
  }
  modify(patch: Partial<Note>) {
    if (!this.note) return
    this.edit(() => {
      this.detach()
      const n = this.note!
      Object.assign(n, patch)
      n.pitch = clamp(n.pitch, 0, 127)
      n.vel = clamp(n.vel, 1, 127)
      n.len = Math.max(1, n.len)
      n.start = Math.max(0, n.start)
      const c = this.c!
      const oldLength = c.length
      if (patch.start !== undefined || patch.len !== undefined)
        for (const a of this.t.clips)
          if (a.pid === c.pid && a.offset === c.offset && a.length === oldLength)
            a.length = Math.max(a.length, n.start + n.len - a.offset)
    })
  }
  remove() {
    if (!this.c) return
    this.edit(() => {
      if (this.note) {
        this.detach()
        const k = this.c!.pid
        this.song.patterns[k] = this.song.patterns[k].filter((n) => n.id !== this.p.note)
        this.p.note = ''
      } else if (this.c) {
        const c = this.c
        this.t.clips = this.t.clips.filter((x) => x !== c)
        if (!this.t.clips.some((x) => x.pid === c.pid)) delete this.song.patterns[c.pid]
        this.p.clip = ''
      }
    })
  }
  quantize() {
    if (!this.c) return
    this.edit(() => {
      this.detach()
      const c = this.c!
      const notes = this.note ? [this.note] : this.song.patterns[c.pid]
      for (const n of notes) {
        const pos = grid(n.start, this.unit)
        if (pos < c.offset + c.length) n.start = pos
      }
    })
  }
  clipAction(action: 'copy' | 'loop' | 'unique' | 'split' | 'mute') {
    if (!this.c) return
    if (
      action === 'split' &&
      (this.p.tick <= this.c.start || this.p.tick >= this.c.start + this.c.length)
    ) {
      this.toast(this.l('Place the playhead inside the clip', 'Umístěte kurzor dovnitř klipu'))
      return
    }
    this.edit(() => {
      const c = this.c!
      if (action === 'copy' || action === 'loop')
        this.focus(this.t, duplicate(this.song, this.t, c, action === 'loop'))
      else if (action === 'split') split(this.song, this.t, c, this.p.tick)
      else if (action === 'unique') unique(this.song, c)
      else c.mute = !c.mute
    })
  }
  create(t: Track, tick: number) {
    this.edit(() => {
      const row = this.song.tracks.find((x) => x.id === t.id)!
      const bar = this.measures.findLast((m) => m.start <= tick)!
      this.focus(row, createClip(this.song, row, tick, bar.length))
    })
  }
  private auditionOff = new Map<string, number>()
  audition(pitch: number, t = this.t) {
    const key = t.id + ':' + pitch
    window.clearTimeout(this.auditionOff.get(key))
    this.engine.key(this.song, t, pitch, this.p.velocity)
    this.auditionOff.set(
      key,
      window.setTimeout(() => {
        this.engine.key(this.song, t, pitch, 0)
        this.auditionOff.delete(key)
      }, 230),
    )
  }
  // Transport advances from the audio clock even if the UI skips a frame.
  origin = 0
  startSec = 0
  now() {
    return this.playing
      ? this.time.tick(this.startSec + Math.max(0, this.engine.ctx.currentTime - this.origin))
      : this.p.tick
  }
  private startAt(at: number) {
    this.p.tick = at
    this.startSec = this.time.seconds(at)
    this.origin = this.engine.start(this.song, at)
    this.until = this.loop ? this.loopEnd : endOf(this.song)
  }
  toggle(rec = false) {
    if (this.playing) {
      this.pause()
      return
    }
    if (!this.engine.ready) {
      this.toast(this.l('Instruments are loading', 'Nástroje se načítají'))
      return
    }
    this.playing = true
    this.recording = rec
    let at = this.p.tick
    if (this.loop && (at < this.loopStart || at >= this.loopEnd)) at = this.loopStart
    else if (!rec && !this.loop && at >= endOf(this.song)) at = 0
    this.startAt(at)
    this.render()
  }
  setLoop() {
    this.loop = !this.loop
    this.loopStart = this.c?.start ?? this.left
    this.loopEnd = this.c ? this.c.start + this.c.length : this.right
    if (this.playing) this.startAt(this.loop ? this.loopStart : this.p.tick)
    this.render()
  }
  pause() {
    this.releaseAll()
    this.playing = false
    this.recording = false
    this.engine.stop()
    this.changed()
  }
  stop() {
    this.pause()
    this.seek(0)
  }
  seek(tick: number) {
    this.p.tick = Math.max(0, Math.round(tick))
    if (this.playing) this.startAt(this.p.tick)
    if (this.p.tick < this.left || this.p.tick >= this.right) this.follow()
    this.changed()
  }
  follow() {
    if (this.p.tick >= this.measures.at(-1)!.start - this.song.ppq * 40) this.rebuild()
    this.p.first = clamp(
      this.measures.findLastIndex((m) => m.start <= this.p.tick),
      0,
      this.measures.length - this.p.zoom - 1,
    )
    this.render()
  }
  frame = () => {
    if (this.playing) {
      this.p.tick = this.now()
      if (this.p.tick >= this.until) {
        if (this.loop) {
          this.releaseAll()
          this.startAt(this.loopStart)
        } else if (!this.recording) {
          this.pause()
          this.p.tick = this.until
        }
      }
      if (this.p.tick >= this.right || this.p.tick < this.left) this.follow()
    }
    const pos = (this.p.tick - this.left) / this.span
    const css = pos < 0 || pos > 1 ? '-300%' : pos * 100 + '%'
    // Avoid invalidating all descendants of the document on every animation frame.
    const display = css + '@' + this.revision
    if (this.lastDisplay !== display) {
      this.lastDisplay = display
      document.querySelectorAll<HTMLElement>('.cursor').forEach((el) => {
        if (el.style.left !== css) el.style.left = css
      })
    }
    const bar = this.measures.findLastIndex((m) => m.start <= this.p.tick),
      a = this.measures[bar]
    const el = document.getElementById('clock')
    if (a && el) {
      const beat = (this.song.ppq * 4) / a.den,
        rel = (this.p.tick - a.start) / beat
      const label = [bar + 1, Math.floor(rel) + 1, Math.floor((rel % 1) * 4) + 1]
        .map((x, i) => String(x).padStart(i ? 2 : 3, '0'))
        .join(' . ')
      if (el.textContent !== label) el.textContent = label
      if (this.playing) {
        const tempo = document.querySelector<HTMLInputElement>('.readout input')
        if (
          tempo &&
          document.activeElement !== tempo &&
          tempo.valueAsNumber !== this.time.bpm(this.p.tick)
        )
          this.render()
      }
    }
    requestAnimationFrame(this.frame)
  }
  keyLabel(pitch: number) {
    const code = mapping[pitch - 12 * (this.p.octave + 1)]
    return code === 'Semicolon'
      ? this.p.qwertz
        ? 'Ů'
        : ';'
      : code === 'KeyY' && this.p.qwertz
        ? 'Z'
        : code?.slice(-1)
  }
  down(code: string, pitch: number) {
    if (this.held.has(code) || pitch > 127 || pitch < 0) return
    this.held.set(code, {
      at: this.now(),
      track: this.t.id,
      pitch,
      velocity: this.p.velocity,
      mode: this.recording ? 'record' : this.stepInput && !this.playing ? 'step' : 'listen',
    })
    this.engine.key(this.song, this.t, pitch, this.p.velocity)
    this.render()
  }
  up(code: string) {
    const event = this.held.get(code)
    if (!event) return
    this.held.delete(code)
    const t = this.parts.find((t) => t.id === event.track)
    if (!t) return
    this.engine.key(this.song, t, event.pitch, 0)
    if (event.mode !== 'listen') {
      const length = event.mode === 'step' ? this.length : Math.max(1, this.now() - event.at)
      this.add(event.pitch, event.at, length, event.velocity, t, false)
      if (event.mode === 'step' && !this.held.size) this.seek(event.at + length)
    }
    this.render()
  }
  releaseAll = () => {
    for (const key of [...this.held.keys()]) this.up(key)
  }
  keyDown = (e: KeyboardEvent) => {
    if (
      (e.target instanceof HTMLInputElement && e.target.type !== 'range') ||
      e.target instanceof HTMLSelectElement ||
      e.target instanceof HTMLTextAreaElement
    )
      return
    if (e.key === 'Escape') {
      this.dialog = ''
      this.p.note = ''
      this.releaseAll()
      this.render()
      return
    }
    if (this.dialog || !this.ready || e.altKey || e.repeat) return
    if (e.ctrlKey || e.metaKey) {
      if (!['KeyZ', 'KeyY', 'KeyS', 'KeyO', 'KeyN', 'KeyD'].includes(e.code)) return
      e.preventDefault()
      if (e.code === 'KeyS') void this.save(e.shiftKey)
      else if (e.code === 'KeyO' || e.code === 'KeyN') void this.open(e.code === 'KeyN')
      else if (e.code === 'KeyD') this.clipAction('copy')
      else this.undo(e.code === 'KeyY' || e.shiftKey)
      return
    }
    if (e.code === 'Space') {
      e.preventDefault()
      this.toggle()
      return
    }
    if (e.code === 'Home') {
      this.seek(0)
      return
    }
    if (e.code === 'Delete' || e.code === 'Backspace') {
      e.preventDefault()
      this.remove()
      return
    }
    if (this.note && e.code.startsWith('Arrow')) {
      e.preventDefault()
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        this.modify({
          pitch: this.note.pitch + (e.code === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 12 : 1),
        })
        this.audition(this.note!.pitch)
      } else
        this.modify({
          start: this.note.start + Math.round(this.unit) * (e.code === 'ArrowLeft' ? -1 : 1),
        })
      return
    }
    if (e.code === 'KeyR') {
      this.toggle(true)
      return
    }
    const i = mapping.indexOf(e.code)
    if (i >= 0) {
      e.preventDefault()
      this.down(e.code, this.t.kind === 'drums' ? pads[i % 8] : 12 * (this.p.octave + 1) + i)
    }
  }
}
export const editor = new Editor()
