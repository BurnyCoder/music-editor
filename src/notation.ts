// SMuFL symbols https://w3c.github.io/smufl/latest/tables/individual-notes.html
// Use VexFlow's diatonic line mapping while keeping horizontal positions time-proportional.
import VexFlow from 'vexflow/core'
import type { Kind } from './song.ts'
import { clamp } from './song.ts'
const drums = [36, 41, 38, 45, 42, 46, 51, 49]
const cache = new Map<string, number>()
export function line(pitch: number, kind: Kind, flat: boolean) {
  if (kind === 'drums') return 1 + Math.max(0, drums.indexOf(pitch)) * 0.5
  const clef = kind === 'bass' ? 'bass' : 'treble',
    key = pitch + clef + flat
  if (!cache.has(key)) {
    const letter = (flat ? 'CDDEEFGGAABB' : 'CCDDEFFGGAAB')[pitch % 12]
    cache.set(key, VexFlow.keyProperties(letter + '/' + (Math.floor(pitch / 12) - 1), clef).line)
  }
  return cache.get(key)!
}
export function linePitch(n: number, kind: Kind) {
  if (kind === 'drums') return drums[clamp(Math.round((n - 1) * 2), 0, 7)]
  const steps = Math.round((n - 3) * 2) + (kind === 'bass' ? 29 : 41)
  return clamp(Math.floor(steps / 7) * 12 + [0, 2, 4, 5, 7, 9, 11][((steps % 7) + 7) % 7], 0, 127)
}
export const lengths = [1, 2, 4, 8, 16, 32]
export const noteSymbol = (d: number, down = false) =>
  String.fromCodePoint(d === 1 ? 0xe1d2 : 0xe1d3 + (Math.log2(d) - 1) * 2 + Number(down))
export const restSymbol = (d: number) => String.fromCodePoint(0xe4e3 + Math.log2(d))
export function nearestDuration(length: number, ppq: number) {
  return lengths.reduce((a, b) =>
    Math.abs(length - (ppq * 4) / a) <= Math.abs(length - (ppq * 4) / b) ? a : b,
  )
}
