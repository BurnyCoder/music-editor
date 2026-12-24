// Convert the same events used for export to absolute positions on one audio clock.
import type { MidiEvent } from 'midi-file'
import { clock, type Song } from './song.ts'
import { timeline } from './midi.ts'
export type Cue = { time: number; index: number; event: MidiEvent }
export function schedule(song: Song, from: number) {
  const events = timeline(song),
    time = clock(song).seconds,
    zero = time(from)
  const channels = new Map<number, Set<number>>()
  for (const { event: e, index } of events)
    if (e.type === 'noteOn') {
      if (!channels.has(e.channel)) channels.set(e.channel, new Set())
      channels.get(e.channel)!.add(index)
    }
  const list: Cue[] = []
  const held = new Map<string, Cue[]>(),
    pedals = new Set<number>(),
    latched = new Map<number, Cue[]>()
  for (const { event: e, tick, index } of events) {
    if (!('channel' in e) || e.type === 'channelPrefix') continue
    const ch = e.channel,
      offset = tick < from ? 0 : time(tick) - zero
    if (e.type === 'noteOn' || e.type === 'noteOff') {
      const cue = { time: offset, index, event: e }
      if (tick >= from) {
        list.push(cue)
        continue
      }
      // Chase notes that span a seek, including those still held by the pedal.
      const key = index + ':' + ch + ':' + e.noteNumber
      if (!held.has(key)) held.set(key, [])
      if (e.type === 'noteOn') held.get(key)!.push(cue)
      else {
        const on = held.get(key)!.shift()
        if (on && pedals.has(ch)) {
          if (!latched.has(ch)) latched.set(ch, [])
          latched.get(ch)!.push(on, cue)
        }
      }
    } else {
      if (tick < from && e.type === 'controller' && e.controllerType === 64) {
        if (e.value >= 64) pedals.add(ch)
        else {
          pedals.delete(ch)
          latched.delete(ch)
        }
      }
      for (const target of channels.get(ch) ?? [])
        list.push({ time: tick < from ? -1 : offset, index: target, event: e })
    }
  }
  const first = list.findIndex((e) => e.time >= 0)
  list.splice(first < 0 ? list.length : first, 0, ...[...held.values(), ...latched.values()].flat())
  return list
}
