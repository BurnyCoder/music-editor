import { useEffect, useRef, useState, type PointerEvent as PE } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Link2,
  Unlink,
  Scissors,
  VolumeX,
  Trash2,
  Plus,
  Minus,
  ZoomIn,
  Layers3,
  Repeat2,
} from 'lucide-react'
import { editor as e } from './editor.ts'
import { type Clip, type Track, clamp, grid, kinds, notesOf } from './song.ts'
import { Button, Voice, tint, Toggles, Meter, Lines, Cursor, tickAt, pct, startDrag } from './ui.tsx'

function Clips({ t }: { t: Track }) {
  const { l, p } = e,
    notes = notesOf(e.song, t, true)
  const [drag, setDrag] = useState<Clip | null>(null)
  function begin(ev: PE<HTMLDivElement>, clip: Clip) {
    if (ev.button !== 0) return
    e.choose(t, clip)
    const r = ev.currentTarget.getBoundingClientRect(),
      width = ev.currentTarget.parentElement!.clientWidth
    const side = r.right - ev.clientX < 8 ? 'end' : ev.clientX - r.left < 6 ? 'start' : 'move'
    let target = clip
    startDrag(
      ev,
      (dx) => {
        const step = ev.altKey ? 1 : e.unit
        const delta = Math.round(Math.round(((dx / width) * e.span) / step) * step)
        const d = clamp(delta, Math.max(-clip.start, -clip.offset), clip.length - 1)
        target =
          side === 'end'
            ? { ...clip, length: Math.max(1, clip.length + delta) }
            : side === 'start'
              ? { ...clip, start: clip.start + d, offset: clip.offset + d, length: clip.length - d }
              : { ...clip, start: Math.max(0, clip.start + delta) }
        setDrag(target)
      },
      () => {
        if (target !== clip) e.edit(() => Object.assign(e.c!, target))
        setDrag(null)
      },
    )
  }
  return (
    <div
      className="lane"
      onPointerDown={(ev) => {
        if (ev.button !== 0) return
        const tick = grid(tickAt(ev), e.unit)
        e.choose(t)
        e.p.clip = ''
        e.seek(tick)
      }}
      onDoubleClick={(ev) => {
        if ((ev.target as HTMLElement).closest('.clip')) return
        const rect = ev.currentTarget.getBoundingClientRect()
        e.create(t, grid(e.left + ((ev.clientX - rect.left) * e.span) / rect.width, e.unit))
      }}
    >
      <Lines />
      {t.clips.map((clip, i) => {
        const c = clip.id === drag?.id ? drag : clip
        if (c.start + c.length <= e.left || c.start >= e.right) return null
        const linked = t.clips.filter((x) => x.pid === c.pid).length
        const group = t.clips.findIndex((x) => x.pid === c.pid) + 1
        const ns = notes.filter(
          (n) => n.clip === c.id && n.start >= e.left - e.span && n.start < e.right + e.span,
        )
        const min = ns.reduce((v, n) => Math.min(v, n.pitch), 127),
          max = ns.reduce((v, n) => Math.max(v, n.pitch), 0)
        return (
          <div
            key={clip.id}
            data-clip={i}
            className={
              'clip' +
              (p.clip === c.id ? ' selected' : '') +
              (c.mute ? ' muted' : '') +
              (!ns.length ? ' empty' : '')
            }
            style={{ left: pct(c.start), width: (100 * c.length) / e.span + '%' }}
            onPointerDown={(ev) => begin(ev, clip)}
            title={l('Drag to move or trim the edges', 'Přetažením přesuňte klip nebo upravte okraje')}
          >
            <span style={{ left: c.start < e.left ? (100 * (e.left - c.start)) / c.length + '%' : 0 }}>
              {linked > 1 && <Link2 size={12} />}
              {c.mute && <VolumeX size={12} />}
              {e.name(t)} {String(group).padStart(2, '0')}
              {linked > 1 ? ' ×' + linked : ''}
            </span>
            <svg width="100%" height="20" preserveAspectRatio="none" viewBox="0 0 1000 20">
              {ns.map((n, j) => (
                <rect
                  key={j}
                  x={(1000 * (n.start - clip.start)) / c.length}
                  y={max === min ? 9 : 2 + (14 * (max - n.pitch)) / (max - min)}
                  width={Math.max(0.15, (1000 * n.len) / c.length)}
                  height="2.6"
                />
              ))}
            </svg>
          </div>
        )
      })}
      <Cursor />
    </div>
  )
}
export function Arrangement() {
  const { l, p } = e
  const active = !!e.c
  const lanes = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = lanes.current!,
      row = box.querySelector<HTMLElement>('.strip.chosen')
    const reveal = () => {
      if (
        row &&
        (row.offsetTop < box.scrollTop ||
          row.offsetTop + row.clientHeight > box.scrollTop + box.clientHeight)
      )
        box.scrollTop = row.offsetTop
    }
    const observer = new ResizeObserver(reveal)
    observer.observe(box)
    reveal()
    return () => observer.disconnect()
  }, [p.track])
  const page = (d: number) => {
    p.first = clamp(p.first + d, 0, e.measures.length - p.zoom - 1)
    e.changed()
  }
  const zoom = (d: number) => {
    p.zoom = clamp(p.zoom * d, 1, 16)
    page(0)
  }
  return (
    <section className="arrangement panel">
      <div className="tools">
        <h2>
          <Layers3 />
          {l('Arrangement', 'Aranžmá')}
        </h2>
        <label className="addTrack">
          <Plus size={16} />
          {l('Track', 'Stopa')}
          <select
            aria-label={l('Add track', 'Přidat stopu')}
            value=""
            onChange={(ev) => e.instrument(ev.target.value as Track['kind'], true)}
          >
            <option value="" disabled>
              {l('Add track', 'Přidat stopu')}
            </option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {e.names(k)}
              </option>
            ))}
          </select>
        </label>
        <i className="sep" />
        <Button
          icon={Copy}
          label={l('Independent copy', 'Nezávislá kopie')}
          disabled={!active}
          on={() => e.clipAction('copy')}
        />
        <Button
          icon={Repeat2}
          label={l('Repeat as linked pattern', 'Opakovat jako propojený vzor')}
          disabled={!active}
          on={() => e.clipAction('loop')}
        >
          {l('Repeat', 'Opakovat')}
        </Button>
        <Button
          icon={Unlink}
          label={l('Make unique', 'Osamostatnit')}
          disabled={!e.linked}
          on={() => e.clipAction('unique')}
        />
        <Button
          icon={Scissors}
          label={l('Split at playhead', 'Rozdělit v místě kurzoru')}
          disabled={!active}
          on={() => e.clipAction('split')}
        />
        <Button
          icon={VolumeX}
          label={l('Mute clip', 'Ztlumit klip')}
          active={e.c?.mute}
          disabled={!active}
          on={() => e.clipAction('mute')}
        />
        <Button
          icon={Trash2}
          label={l('Delete clip', 'Odstranit klip')}
          disabled={!active}
          on={() => {
            p.note = ''
            e.remove()
          }}
        />
        <div className="push" />
        <Button
          icon={ChevronLeft}
          label={l('Previous bars', 'Předchozí takty')}
          disabled={!p.first}
          on={() => page(-p.zoom)}
        />
        <span className="small">
          {p.first + 1}–{p.first + p.zoom}
        </span>
        <Button icon={ChevronRight} label={l('Next bars', 'Další takty')} on={() => page(p.zoom)} />
        <i className="sep" />
        <Button
          icon={Minus}
          label={l('Zoom out', 'Oddálit')}
          on={() => zoom(2)}
          disabled={p.zoom === 16}
        />
        <ZoomIn size={15} />
        <Button
          icon={Plus}
          label={l('Zoom in', 'Přiblížit')}
          on={() => zoom(0.5)}
          disabled={p.zoom === 1}
        />
      </div>
      <div className="ruler strip">
        <div className="ruler-title">
          {l('TRACKS', 'STOPY')}
          <span>{e.parts.length}</span>
        </div>
        <div className="axis" onPointerDown={(ev) => e.seek(grid(tickAt(ev), ev.altKey ? 1 : e.unit))}>
          <Lines numbers />
          {e.loop && (
            <div
              className="loopRange"
              style={{
                left: pct(e.loopStart),
                width: (100 * (e.loopEnd - e.loopStart)) / e.span + '%',
              }}
            />
          )}
          <Cursor />
        </div>
      </div>
      <div ref={lanes} className="lanes">
        {e.parts.map((t) => (
          <div key={t.id} style={tint(t)} className={'strip' + (p.track === t.id ? ' chosen' : '')}>
            <div className="track" onClick={() => e.choose(t)}>
              <Voice t={t} />
              <strong title={e.name(t)}>{e.name(t)}</strong>
              <Toggles t={t} />
              <Meter track={t} vertical />
            </div>
            <Clips t={t} />
          </div>
        ))}
      </div>
      <div className="panstrip">
        <input
          type="range"
          min="0"
          max={Math.max(1, e.measures.length - p.zoom - 1)}
          aria-label={l('Timeline position', 'Poloha na časové ose')}
          value={p.first}
          onChange={(ev) => {
            p.first = Number(ev.target.value)
            e.changed()
          }}
        />
      </div>
      <div
        className="vsplit"
        onPointerDown={(ev) => {
          const w = p.side
          startDrag(ev, (dx) => {
            p.side = clamp(w + dx, 182, 370)
            e.changed()
          })
        }}
      />
    </section>
  )
}
