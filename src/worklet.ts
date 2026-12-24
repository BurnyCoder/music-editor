// Web Audio calls this on its render thread. A boundary inside a quantum splits the block.
import { Bus } from './bus.ts'
import type { Cue } from './schedule.ts'
declare const sampleRate: number, currentFrame: number
declare class AudioWorkletProcessor {
  port: MessagePort
}
declare function registerProcessor(name: string, c: typeof AudioWorkletProcessor): void
class Studio extends AudioWorkletProcessor {
  bus?: Bus
  queue: Cue[] = []
  cursor = 0
  origin = 0
  count = 0
  constructor() {
    super()
    this.port.onmessage = ({ data: d }) => {
      try {
        if (d.bank) {
          this.bus = new Bus(sampleRate, d.bank)
          this.port.postMessage({ ready: true })
          return
        }
        const b = this.bus!
        if (d.mix) b.mix(d.mix, d.master)
        if (d.stop || d.queue) {
          b.reset()
          this.queue = d.queue ?? []
          this.cursor = 0
          this.origin = Math.round(d.at * sampleRate) || currentFrame
        }
        if (d.live) b.live(d.index, d.channel, d.program, d.pitch, d.velocity)
      } catch {
        this.port.postMessage({ failed: true })
      }
    }
  }
  process(_input: Float32Array[][], outputs: Float32Array[][]) {
    const b = this.bus
    if (!b) return true
    const [l, r] = outputs[0]
    let i = 0
    while (i < l.length) {
      const c = this.queue[this.cursor]
      const end = c
        ? Math.min(l.length, Math.round(c.time * sampleRate) + this.origin - currentFrame)
        : l.length
      if (end > i) {
        b.process(l, r, i, end - i)
        i = end
      }
      if (i < l.length) {
        b.event(c.index, c.event)
        this.cursor++
      }
    }
    if (++this.count >= 18) {
      this.count = 0
      this.port.postMessage({ peaks: b.peaks })
      b.peaks = []
    }
    return true
  }
}
registerProcessor('studio', Studio)
