// All instruments use the bundled bank. No media capture, plug-in or network permission.
import type { Song, Track } from './song.ts'
import { schedule } from './schedule.ts'
export class Engine {
  ctx = new AudioContext({ latencyHint: 'interactive' })
  node?: AudioWorkletNode
  ready = false
  onMeter = (peaks: number[]) => {}
  onReady = (ok: boolean) => {}
  async init() {
    try {
      const [_, bank] = await Promise.all([
        this.ctx.audioWorklet.addModule('worklet.js'),
        fetch('studio.sf2').then((r) => r.arrayBuffer()),
      ])
      const node = (this.node = new AudioWorkletNode(this.ctx, 'studio', {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2],
      }))
      node.connect(this.ctx.destination)
      node.onprocessorerror = () => this.onReady(false)
      node.port.onmessage = ({ data: d }) => {
        if (d.ready || d.failed) {
          this.ready = !!d.ready
          this.onReady(this.ready)
        }
        if (d.peaks) this.onMeter(d.peaks)
      }
      node.port.postMessage({ bank }, [bank])
    } catch {
      this.onReady(false)
    }
  }
  mix(song: Song) {
    this.node?.port.postMessage({
      mix: song.tracks.map(({ pan, gain, mute, solo }) => ({ pan, gain, mute, solo })),
      master: song.master,
    })
  }
  start(song: Song, from: number) {
    void this.ctx.resume()
    this.mix(song)
    const queue = schedule(song, from)
    const at = this.ctx.currentTime + 0.035
    this.node?.port.postMessage({ queue, at })
    return at
  }
  stop() {
    this.node?.port.postMessage({ stop: true })
  }
  key(song: Song, t: Track, pitch: number, velocity: number) {
    if (!this.ready) return
    void this.ctx.resume()
    this.node?.port.postMessage({
      live: true,
      index: song.tracks.findIndex((a) => a.id === t.id),
      channel: t.ch,
      program: t.program,
      pitch,
      velocity,
    })
  }
}
