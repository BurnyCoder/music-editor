// A processor per sounding track keeps tracks independent even on shared MIDI channels.
// https://spessasus.github.io/spessasynth_core/getting-started/
import { SpessaSynthProcessor, SoundBankLoader, SpessaLog, type MIDIController } from 'spessasynth_core'
import type { MidiEvent } from 'midi-file'
import type { Mix } from './song.ts'
SpessaLog.setLogLevel(false, false, false)
export class Bus {
  bank
  rate: number
  parts = new Map<number, SpessaSynthProcessor>()
  sounding = new Set<number>()
  peaks: number[] = []
  levels: number[][] = []
  master = 1
  left = new Float32Array(128)
  right = new Float32Array(128)
  constructor(rate: number, data: ArrayBuffer) {
    this.rate = rate
    this.bank = SoundBankLoader.fromArrayBuffer(data)
  }
  part(index: number) {
    let synth = this.parts.get(index)
    if (!synth) {
      synth = new SpessaSynthProcessor(this.rate, { effectsEnabled: false, eventsEnabled: false })
      synth.soundBankManager.addSoundBank(this.bank, 'GM')
      this.parts.set(index, synth)
    }
    return synth
  }
  reset() {
    for (const synth of this.parts.values()) {
      synth.stopAll(true)
      synth.reset()
    }
    this.peaks = []
    this.sounding.clear()
  }
  mix(tracks: Mix[], master: number) {
    const solo = tracks.some((t) => t.solo)
    this.master = master
    this.levels = tracks.map((t) => {
      const g = t.mute || (solo && !t.solo) ? 0 : t.gain
      return [g * Math.min(1, 1 - t.pan), g * Math.min(1, 1 + t.pan)]
    })
  }
  live(i: number, ch: number, program: number, pitch: number, velocity: number) {
    const p = this.part(i)
    if (velocity) {
      this.sounding.add(i)
      p.programChange(ch, program)
      p.noteOn(ch, pitch, velocity)
    } else p.noteOff(ch, pitch)
  }
  event(i: number, e: MidiEvent) {
    if (!('channel' in e)) return
    const p = this.part(i),
      ch = e.channel
    switch (e.type) {
      case 'programChange':
        p.programChange(ch, e.programNumber)
        break
      case 'noteOn':
        this.sounding.add(i)
        p.noteOn(ch, e.noteNumber, e.velocity)
        break
      case 'noteOff':
        p.noteOff(ch, e.noteNumber)
        break
      case 'controller':
        p.controllerChange(ch, e.controllerType as MIDIController, e.value)
        break
      case 'pitchBend':
        p.pitchWheel(ch, 8192 + e.value)
        break
      case 'channelAftertouch':
        p.channelPressure(ch, e.amount)
        break
      case 'noteAftertouch':
        p.polyPressure(ch, e.noteNumber, e.amount)
        break
    }
  }
  process(outL: Float32Array, outR: Float32Array, start = 0, count = outL.length) {
    const { left, right, levels, master, peaks } = this
    // With insert effects disabled there is no tail once the last voice ends.
    for (const i of this.sounding) {
      const p = this.parts.get(i)!
      const gain = levels[i]
      if (!gain) continue
      left.fill(0)
      right.fill(0)
      p.process(left, right, 0, count)
      if (p.voiceCount === 0) this.sounding.delete(i)
      let max = peaks[i] || 0
      for (let j = 0; j < count; j++) {
        const l = left[j] * gain[0],
          r = right[j] * gain[1]
        outL[start + j] += l * master
        outR[start + j] += r * master
        max = Math.max(max, Math.abs(l), Math.abs(r))
      }
      peaks[i] = max
    }
    let max = peaks[levels.length] || 0
    for (let j = start; j < start + count; j++)
      max = Math.max(max, Math.abs(outL[j]), Math.abs(outR[j]))
    peaks[levels.length] = max
  }
}
