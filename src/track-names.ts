import type { Kind, Track } from './song.ts'

const instruments: Record<Kind, [string, string]> = {
  piano: ['Piano', 'Klavír'],
  keyboard: ['Keyboard', 'Klávesy'],
  drums: ['Drums', 'Bicí'],
  bass: ['Bass', 'Basa'],
}

export const instrumentName = (kind: Kind, cs: boolean) => instruments[kind][Number(cs)]

// Keep distinct parts even when they share a MIDI program, such as the two brass parts.
const importedLabels = [
  ...Object.values(instruments),
  ['vocals', 'Zpěv'],
  ['lead brass', 'Sólové žestě'],
  ['under brass', 'Doprovodné žestě'],
  ['organ', 'Varhany'],
  ['warm strings', 'Hřejivé smyčce'],
  ['bass pedals', 'Basové pedály'],
  ['slap bass', 'Slapová basa'],
  ['lead guitar', 'Sólová kytara'],
  ['whistle', 'Píšťalka'],
  ['drive guitar', 'Zkreslená kytara'],
  ['effect', 'Efekt'],
  ['crash', 'Činel crash'],
  ['hi hats', 'Činely hi-hat'],
]
// Accept compact names like "leadbrass" without replacing words inside custom names.
const czech = new Map<string, string>()
for (const [en, cs] of importedLabels) {
  const key = en.toLowerCase()
  czech.set(key, cs)
  if (key.includes(' ')) czech.set(key.replaceAll(' ', ''), cs)
}

// Track names are file metadata. Translate only for display and leave the saved text intact.
// https://museinfo.sapp.org/doc/formats/midifile/
export function trackName({ name, kind }: Track, cs: boolean) {
  if (!name) return instrumentName(kind, cs)
  if (!cs) return name
  return czech.get(name.toLowerCase().replace(/[\s_-]+/g, ' ')) ?? name
}
