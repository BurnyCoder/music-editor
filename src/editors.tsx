import { useState, useRef, useLayoutEffect, type PointerEvent as PE } from 'react'
import {
  Music2,
  Grid2X2,
  AlignStartHorizontal,
  Trash2,
  Magnet,
  ArrowDown,
  ArrowUp,
  ScanLine,
  Link2,
  ChevronDown,
} from 'lucide-react'
import { editor as e, pads, padLabels } from './editor.ts'
import { Button, Lines, Cursor, startDrag, pct, tickAt, Num, tint } from './ui.tsx'
import { grid, clamp, kinds, type Played, type Track } from './song.ts'
import { line, linePitch, nearestDuration, noteSymbol, restSymbol, lengths } from './notation.ts'
export function NoteTools() {
  const { l, p, t, note } = e
  return (
    <div className="tools notetools" style={tint(t)}>
      <label className="instrument">
        <i />
        {e.names(t.kind)}
        <ChevronDown size={14} />
        <select
          aria-label={l('Instrument', 'Nástroj')}
          value={t.kind}
          onChange={(ev) => e.instrument(ev.target.value as Track['kind'])}
        >
          {kinds.map((k) => (
            <option key={k} value={k}>
              {e.names(k)}
            </option>
          ))}
        </select>
      </label>
      <div className="durations">
        {lengths.map((d) => (
          <Button
            key={d}
            label={'1/' + d}
            active={p.duration === d}
            on={() => {
              p.duration = d
              if (note) e.modify({ len: e.length })
              else e.changed()
            }}
          >
            <span className="music">{noteSymbol(d)}</span>
          </Button>
        ))}
      </div>
      <i className="sep" />
      <label className="snap">
        <Magnet size={15} />
        <select
          aria-label={l('Snap grid', 'Mřížka')}
          value={p.step}
          onChange={(ev) => {
            p.step = Number(ev.target.value)
            e.changed()
          }}
        >
          {[1, 2, 4, 8, 12, 16, 24, 32].map((d) => (
            <option value={d} key={d}>
              1/{d}
            </option>
          ))}
        </select>
      </label>
      <Button
        icon={ScanLine}
        disabled={!e.c}
        label={l('Quantize selection or clip', 'Kvantizovat výběr nebo klip')}
        on={() => e.quantize()}
      >
        {l('Quantize', 'Kvantizovat')}
      </Button>
      {e.linked && (
        <label className="snap">
          <Link2 size={14} />
          <select
            value={Number(e.uniqueOnly)}
            onChange={(v) => {
              e.uniqueOnly = !!Number(v.target.value)
              e.render()
            }}
          >
            <option value={0}>{l('All linked repeats', 'Všechna opakování')}</option>
            <option value={1}>{l('This repeat', 'Toto opakování')}</option>
          </select>
        </label>
      )}
      <div className="push" />
      {note && (
        <>
          <Button
            icon={ArrowDown}
            label={l('Lower a semitone', 'O půltón níž')}
            on={() => e.modify({ pitch: note.pitch - 1 })}
          />
          <b>{e.pitch(note.pitch)}</b>
          <Button
            icon={ArrowUp}
            label={l('Raise a semitone', 'O půltón výš')}
            on={() => e.modify({ pitch: note.pitch + 1 })}
          />
        </>
      )}
      <span className="small">{l('Velocity', 'Úhoz')}</span>
      <Num
        label={l('Velocity', 'Úhoz')}
        min={1}
        max={127}
        value={note?.vel ?? p.velocity}
        on={(vel) => {
          p.velocity = vel
          if (note) e.modify({ vel })
          else e.changed()
        }}
      />
      <Button
        icon={Trash2}
        label={l('Delete note', 'Odstranit notu')}
        disabled={!note}
        on={() => e.remove()}
      />
    </div>
  )
}
function noteDrag(ev: PE<HTMLElement>, t: Track, n: Played, staff: boolean, changeSize = false) {
  ev.stopPropagation()
  e.select(n, t)
  if (ev.button === 2) {
    e.remove()
    return
  }
  const original = e.note
  if (!original) return
  e.audition(n.pitch, t)
  const target = ev.currentTarget,
    area = target.closest('.notearea')!.getBoundingClientRect()
  const factor = e.span / area.width
  startDrag(
    ev,
    (x, y) => {
      target.style.transform = changeSize ? 'none' : 'translate(' + x + 'px,' + y + 'px)'
      if (changeSize) target.style.width = Math.max(4, n.len / factor + x) + 'px'
    },
    (x, y) => {
      target.style.transform = ''
      if (changeSize) target.style.width = (100 * n.len) / e.span + '%'
      if (Math.abs(x) < 3 && Math.abs(y) < 3) return
      const dx = Math.round(Math.round((x * factor) / e.unit) * e.unit)
      if (changeSize) e.modify({ len: original.len + dx })
      else {
        const pitch = staff
          ? Math.abs(y) < 3
            ? n.pitch
            : linePitch(line(n.pitch, t.kind, e.p.flat) - Math.round(y / 5) / 2, t.kind)
          : n.pitch - Math.round(y / 20)
        e.modify({ pitch, start: Math.max(e.c!.offset, original.start + dx) })
      }
    },
  )
}
const isSharp = (n: number) => [1, 3, 6, 8, 10].includes(n % 12)
function Staff({ t }: { t: Track }) {
  const { p } = e
  const notes = e.notes(t).filter((n) => n.start + n.len > e.left && n.start < e.right)
  const visible = e.measures.slice(p.first, p.first + p.zoom)
  const [ghost, preview] = useState<{ pos: number; pitch: number } | null>(null)
  const center = 3
  const ys = notes.map((n) => line(n.pitch, t.kind, p.flat))
  const top = clamp(60 + Math.max(0, ys.reduce((a, b) => Math.max(a, b), center) - 5) * 10, 60, 470)
  const bottom = clamp(60 + Math.max(0, 1 - ys.reduce((a, b) => Math.min(a, b), center)) * 10, 60, 470)
  const y = (pitch: number) => top + (center - line(pitch, t.kind, p.flat)) * 10
  const position = (ev: PE<HTMLDivElement>) => ({
    pos: Math.min(e.right - 1, grid(tickAt(ev), e.unit)),
    pitch: linePitch(
      center - Math.round((ev.clientY - ev.currentTarget.getBoundingClientRect().top - top) / 5) / 2,
      t.kind,
    ),
  })
  const clef = t.kind === 'bass' ? '\ue062' : t.kind === 'drums' ? '\ue069' : '\ue050'
  const rests: { tick: number; d: number }[] = []
  const symbols: { n: Played; start: number; d: number; tied: boolean; len: number }[] = []
  for (const b of visible) {
    const end = b.start + b.length
    const group = notes.filter((n) => n.start < end && n.start + n.len > b.start)
    let cursor = b.start
    function fill(to: number) {
      const q = e.song.ppq
      while (to - cursor >= q / 8 && rests.length < 512) {
        const d = lengths.find((v) => Math.round((4 * q) / v) <= to - cursor) ?? 32
        rests.push({ tick: cursor, d })
        cursor += Math.max(1, Math.round((4 * q) / d))
      }
    }
    if (!group.length) {
      rests.push({ tick: b.start + b.length * 0.5, d: 1 })
      continue
    }
    for (const n of group) {
      const start = Math.max(b.start, n.start),
        len = Math.min(n.start + n.len, end) - start
      fill(start)
      cursor = Math.max(cursor, start + len)
      const pos = clamp(grid(start, e.song.ppq / 4), b.start, end - 1)
      symbols.push({
        n,
        start: pos,
        d: nearestDuration(len, e.song.ppq),
        tied: n.start + n.len > end,
        len,
      })
    }
    fill(end)
  }
  return (
    <div
      className={'staff' + (t.id === p.track ? ' current' : '')}
      style={{ height: top + bottom }}
      onContextMenu={(v) => v.preventDefault()}
    >
      <div className="staffhead" onClick={() => e.choose(t)}>
        {p.layout === 'score' && <b>{e.name(t)}</b>}
        <div className="stafflines" style={{ top: top - 20 }} />
        <span
          className="clef music"
          style={{ top: top + (t.kind === 'bass' ? -10 : t.kind === 'drums' ? 0 : 10) }}
        >
          {clef}
        </span>
        <span className="sig" style={{ top: top - 22 }}>
          {visible[0]?.num}
          <br />
          {visible[0]?.den}
        </span>
      </div>
      <div
        className="notearea sheetarea"
        onPointerLeave={() => preview(null)}
        onPointerMove={(ev) => {
          if (!ev.buttons) preview(position(ev))
        }}
        onPointerDown={(ev) => {
          if (ev.button !== 0) return
          const { pos, pitch } = position(ev)
          e.add(pitch, pos, e.length, p.velocity, t)
          preview(null)
        }}
      >
        <div className="stafflines" style={{ top: top - 20 }} />
        {visible.map((b, i) => (
          <div key={i} style={{ left: pct(b.start), top: top - 20 }} className="measure">
            <small>{p.first + i + 1}</small>
            {i > 0 && (b.num !== visible[i - 1].num || b.den !== visible[i - 1].den) && (
              <b>
                {b.num}/{b.den}
              </b>
            )}
          </div>
        ))}
        {rests.map((r, i) => (
          <span
            key={i}
            className="music rest"
            style={{ left: pct(r.tick), top: top + (r.d === 1 ? -10 : 0) }}
          >
            {restSymbol(r.d)}
          </span>
        ))}
        {symbols.map(({ n, start, d, tied, len }, i) => {
          const yy = y(n.pitch),
            up = yy > top,
            active = p.note === n.id && p.clip === n.clip
          const down = !up && d !== 1
          const sign = isSharp(n.pitch) && t.kind !== 'drums'
          return (
            <div
              key={i}
              className={'glyph' + (active ? ' picked' : '')}
              style={{ left: pct(start), top: yy }}
              data-score={n.pitch}
              onPointerEnter={() => preview(null)}
              onPointerMove={(ev) => ev.stopPropagation()}
              onPointerDown={(ev) => noteDrag(ev, t, n, true)}
              title={e.pitch(n.pitch)}
            >
              {Array.from({ length: Math.max(0, Math.floor(Math.abs(yy - top) / 10) - 2) }, (_, i) => (
                <i key={i} style={{ top: top - yy + Math.sign(yy - top) * (30 + i * 10) }} />
              ))}
              {sign && <span className="music accidental">{p.flat ? '\ue260' : '\ue262'}</span>}
              <span className="music">
                {t.kind === 'drums' && [42, 46, 49, 51].includes(n.pitch)
                  ? '\ue0a9'
                  : noteSymbol(d, down)}
              </span>
              {tied && (
                <strong
                  className="tie"
                  style={{ width: 'calc(' + (100 * len) / e.span + 'cqw - 1px)' }}
                />
              )}
            </div>
          )
        })}
        {ghost && (
          <div className="glyph ghost" style={{ left: pct(ghost.pos), top: y(ghost.pitch) }}>
            <span className="music">{noteSymbol(p.duration)}</span>
            <small>{e.pitch(ghost.pitch)}</small>
          </div>
        )}
        <Cursor />
      </div>
    </div>
  )
}
export function Score() {
  const { p } = e
  const body = useRef<HTMLDivElement>(null)
  // Keep the selected staff visible when another panel changes the available height.
  useLayoutEffect(() => {
    const v = body.current!
    const center = () => {
      const staff = v.querySelector<HTMLElement>('.current')
      if (!staff) return
      const target =
        staff.querySelector<HTMLElement>('.picked') ?? staff.querySelector<HTMLElement>('.stafflines')!
      const r = target.getBoundingClientRect(),
        box = v.getBoundingClientRect()
      if (r.top < box.top + 4 || r.bottom > box.bottom - 4 || p.layout !== 'score')
        v.scrollTop += (r.top + r.bottom - box.top - box.bottom) / 2
    }
    const observer = new ResizeObserver(center)
    observer.observe(v)
    center()
    return () => observer.disconnect()
  }, [p.track, p.layout, p.note, e.note?.pitch, p.first])
  return (
    <div className="scorepanel subpanel">
      <div className="caption">
        <Music2 size={15} />
        {e.l('Sheet music', 'Notový zápis')}
        <div className="push" />
        <span>{e.name(e.t)}</span>
      </div>
      <div className="scorebody" ref={body}>
        {(p.layout === 'score' ? e.parts : [e.t]).map((t) => (
          <Staff t={t} key={t.id} />
        ))}
      </div>
    </div>
  )
}
export function Roll() {
  const { p, t, l } = e
  const viewport = useRef<HTMLDivElement>(null)
  const notes = e.notes().filter((n) => n.start < e.right && n.start + n.len >= e.left)
  const center = notes[0]?.pitch ?? (t.kind === 'bass' ? 40 : t.kind === 'drums' ? 40 : 64)
  useLayoutEffect(() => {
    const v = viewport.current!
    v.scrollTop = (127 - center) * 20 - v.clientHeight / 2 + 10
  }, [t.id, t.kind])
  useLayoutEffect(() => {
    const v = viewport.current!
    const reveal = () => {
      const pitch = e.note?.pitch ?? center,
        offset = (127 - pitch) * 20
      if (offset < v.scrollTop || offset + 20 > v.scrollTop + v.clientHeight)
        v.scrollTop = offset - v.clientHeight / 2 + 10
    }
    const observer = new ResizeObserver(reveal)
    observer.observe(v)
    reveal()
    return () => observer.disconnect()
  }, [p.note, e.note?.pitch, t.id, p.first])
  const [draft, setDraft] = useState<{ start: number; pitch: number; len: number } | null>(null)
  function draw(ev: PE<HTMLDivElement>) {
    if (ev.button !== 0) return
    const box = ev.currentTarget.getBoundingClientRect(),
      pitch = 127 - Math.floor((ev.clientY - box.top) / 20)
    const start = Math.min(e.right - 1, grid(tickAt(ev), e.unit))
    let len = e.length
    setDraft({ start, pitch, len })
    startDrag(
      ev,
      (x) => {
        if (x > 4) {
          len = Math.max(1, grid((x * e.span) / box.width, e.unit))
          setDraft({ start, pitch, len })
        }
      },
      () => {
        setDraft(null)
        e.add(pitch, start, len)
      },
    )
  }
  return (
    <div className="rollpanel subpanel" style={tint(t)}>
      <div className="caption">
        <AlignStartHorizontal size={15} />
        {l('Piano roll', 'Klavírní mřížka')}
        <div className="push" />
        <span>{l('Draw or drag notes', 'Kreslete nebo přetahujte noty')}</span>
      </div>
      <div className="rollview" ref={viewport} onContextMenu={(ev) => ev.preventDefault()}>
        <div className="rollbody">
          <div className="rolllabels">
            {Array.from({ length: 128 }, (_, i) => 127 - i).map((n) => (
              <button className={isSharp(n) ? 'black' : ''} key={n} onClick={() => e.audition(n)}>
                {t.kind === 'drums' && pads.includes(n)
                  ? padLabels[pads.indexOf(n)][Number(p.cs)]
                  : e.pitch(n)}
              </button>
            ))}
          </div>
          <div className="notearea rollarea" onPointerDown={draw}>
            {Array.from({ length: 128 }, (_, i) => (
              <div key={i} className={isSharp(127 - i) ? 'darkrow' : 'lightrow'} />
            ))}
            <Lines fine />
            <Lines />
            {notes.map((n) => (
              <div
                key={n.clip + n.id}
                data-roll={n.pitch}
                style={{
                  left: pct(n.start),
                  width: (100 * n.len) / e.span + '%',
                  top: (127 - n.pitch) * 20,
                }}
                className={'blocknote' + (p.note === n.id && p.clip === n.clip ? ' picked' : '')}
                onPointerDown={(ev) =>
                  noteDrag(ev, t, n, false, (ev.target as HTMLElement).tagName === 'I')
                }
              >
                {e.pitch(n.pitch)}
                <i />
              </div>
            ))}
            {draft && (
              <div
                className="blocknote ghost"
                style={{
                  left: pct(draft.start),
                  width: (100 * draft.len) / e.span + '%',
                  top: (127 - draft.pitch) * 20,
                }}
              />
            )}
            <Cursor />
          </div>
        </div>
      </div>
    </div>
  )
}
export function Steps() {
  const { p } = e,
    notes = e.notes(),
    bar = e.measures[p.first]
  const count = Math.max(1, Math.min(64, Math.round((bar.length * 4) / e.song.ppq)))
  return (
    <div className="subpanel">
      <div className="caption">
        <Grid2X2 size={16} />
        {e.l('Drum steps', 'Bicí sekvencer')} · {e.l('Bar', 'Takt')} {p.first + 1}
      </div>
      <div className="steps">
        {pads.map((pitch, i) => (
          <div className="stepRow" key={pitch}>
            <button onClick={() => e.audition(pitch)}>{padLabels[i][Number(p.cs)]}</button>
            {Array.from({ length: count }, (_, j) => {
              const at = bar.start + Math.round((j * bar.length) / count)
              const hit = notes.find(
                (n) =>
                  n.pitch === pitch &&
                  n.start >= at &&
                  n.start < bar.start + Math.round(((j + 1) * bar.length) / count),
              )
              return (
                <button
                  key={j}
                  className={'step' + (j % 8 < 4 ? ' alt' : '') + (hit ? ' hit' : '')}
                  aria-pressed={!!hit}
                  aria-label={padLabels[i][Number(p.cs)] + ' ' + (j + 1)}
                  onClick={() => {
                    if (hit) {
                      e.select(hit)
                      e.remove()
                    } else e.add(pitch, at, Math.round(bar.length / count))
                  }}
                />
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
