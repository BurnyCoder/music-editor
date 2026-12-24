import type { CSSProperties, ReactNode, PointerEvent as PE } from 'react'
import { Piano, KeyboardMusic, Drum, Guitar, type LucideIcon } from 'lucide-react'
import { editor as e } from './editor.ts'
import { kinds, type Track, clamp } from './song.ts'
export const tone = (t: Track) => ['#a698ff', '#69cafa', '#ffaf72', '#53dbba'][kinds.indexOf(t.kind)]
export function tint(t: Track) {
  return { '--tone': tone(t) } as CSSProperties
}
export function Voice({ t, size = 18 }: { t: Track; size?: number }) {
  const Icon = [Piano, KeyboardMusic, Drum, Guitar][kinds.indexOf(t.kind)]
  return (
    <i className="voice" style={tint(t)}>
      <Icon size={size} />
    </i>
  )
}
export function Button({
  icon: Icon,
  label,
  active = false,
  on,
  disabled,
  children,
  cls = '',
  size = 16,
}: {
  icon?: LucideIcon
  label: string
  active?: boolean
  on: () => void
  disabled?: boolean
  children?: ReactNode
  cls?: string
  size?: number
}) {
  return (
    <button
      type="button"
      className={'button ' + cls + (active ? ' active' : '')}
      disabled={disabled}
      title={label}
      aria-label={label}
      onClick={on}
    >
      {Icon && <Icon size={size} />}
      {children}
    </button>
  )
}
export function startDrag(
  ev: PE,
  move: (x: number, y: number) => void,
  finish?: (x: number, y: number) => void,
) {
  ev.preventDefault()
  ev.stopPropagation()
  const el = ev.currentTarget as HTMLElement
  el.setPointerCapture(ev.pointerId)
  const delta = (p: PointerEvent): [number, number] => [p.clientX - ev.clientX, p.clientY - ev.clientY]
  const update = (p: PointerEvent) => move(...delta(p))
  const end = (p: PointerEvent) => {
    window.removeEventListener('pointermove', update)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    if (p.type === 'pointerup') finish?.(...delta(p))
  }
  window.addEventListener('pointermove', update)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}
export const tickAt = (ev: PE<HTMLElement | SVGSVGElement>) => {
  const r = ev.currentTarget.getBoundingClientRect()
  return e.left + clamp((ev.clientX - r.left) / r.width, 0, 0.999999) * e.span
}
export const pct = (at: number) => (100 * (at - e.left)) / e.span + '%'
export function Cursor() {
  return <div className="cursor" />
}
export function Lines({ fine = false, numbers = false }: { fine?: boolean; numbers?: boolean }) {
  return (
    <>
      {e.measures.slice(e.p.first, e.p.first + e.p.zoom).map((b, i) => (
        <div
          key={i}
          style={{
            left: pct(b.start),
            width: (100 * b.length) / e.span + '%',
            backgroundSize: 100 / (b.num * (fine ? Math.max(1, e.p.step / b.den) : 1)) + '% 100%',
          }}
          className={'bar' + (fine ? ' fine' : '')}
        >
          {numbers && <span>{e.p.first + i + 1}</span>}
        </div>
      ))}
    </>
  )
}
export function Meter({ track, vertical = false }: { track?: Track; vertical?: boolean }) {
  const idx = track ? e.song.tracks.indexOf(track) : e.song.tracks.length
  return (
    <span className={'meter' + (vertical ? ' vertical' : '')} data-meter={idx}>
      <b />
    </span>
  )
}
export function Toggles({ t }: { t: Track }) {
  const { l } = e
  return (
    <div className="toggles">
      {(['mute', 'solo'] as const).map((key, i) => (
        <button
          key={key}
          aria-pressed={t[key]}
          className={t[key] ? key : ''}
          title={i ? l('Solo', 'Sólo') : l('Mute', 'Ztlumit')}
          onClick={(ev) => {
            ev.stopPropagation()
            e.edit(() => {
              const row = e.song.tracks.find((a) => a.id === t.id)!
              row[key] = !row[key]
            }, key + t.id)
          }}
        >
          {i ? 'S' : 'M'}
        </button>
      ))}
    </div>
  )
}
export function Num({
  value,
  min,
  max,
  label,
  on,
  unit = '',
}: {
  value: number
  min: number
  max: number
  label: string
  on: (v: number) => void
  unit?: string
}) {
  return (
    <label className="num" title={label}>
      <input
        key={value}
        aria-label={label}
        type="number"
        defaultValue={value}
        min={min}
        max={max}
        onKeyDown={(ev) => {
          if (ev.key === 'Enter') ev.currentTarget.blur()
        }}
        onBlur={(ev) => {
          const n = ev.currentTarget.valueAsNumber
          if (Number.isFinite(n) && n !== value) on(clamp(Math.round(n), min, max))
          else ev.currentTarget.value = String(value)
        }}
      />
      {unit}
    </label>
  )
}
