import {
  Minus,
  Plus,
  X,
  StepForward,
  Keyboard,
  Volume2,
  SlidersVertical,
  HelpCircle,
  History,
  Settings2,
} from 'lucide-react'
import { editor as e, pads, padLabels } from './editor.ts'
import { Meter, Button, Voice, tint, Toggles } from './ui.tsx'
import type { Track } from './song.ts'
import type { PointerEvent } from 'react'

function Keys() {
  const { p, t, l } = e,
    drums = t.kind === 'drums',
    base = (p.octave + 1) * 12
  const held = Array.from(e.held.values(), (h) => h.pitch)
  const play = (ev: PointerEvent, pitch: number) => {
    ev.currentTarget.setPointerCapture(ev.pointerId)
    e.down('ptr' + ev.pointerId, pitch)
  }
  const release = (ev: PointerEvent) => e.up('ptr' + ev.pointerId)
  let whites = 0
  return (
    <div className="keys" style={tint(t)}>
      <div className="keyinfo">
        <strong>
          <Keyboard size={16} /> {e.name(t)}
        </strong>
        <div>
          <Button
            icon={Minus}
            label={l('Octave down', 'O oktávu níž')}
            disabled={p.octave <= 0 || drums}
            on={() => {
              p.octave--
              e.changed()
            }}
          />
          C{p.octave}
          <Button
            icon={Plus}
            label={l('Octave up', 'O oktávu výš')}
            disabled={p.octave >= 7 || drums}
            on={() => {
              p.octave++
              e.changed()
            }}
          />
        </div>
        <Button
          icon={StepForward}
          label={l('Step entry', 'Krokové zadávání')}
          active={e.stepInput}
          on={() => {
            e.stepInput = !e.stepInput
            e.render()
          }}
        >
          {l('Step entry', 'Krokově')}
        </Button>
      </div>
      <div className={drums ? 'pads' : 'ivories'}>
        {(drums ? pads : Array.from({ length: 25 }, (_, i) => i + base).filter((x) => x <= 127)).map(
          (pitch, i) => {
            const black = !drums && [1, 3, 6, 8, 10].includes(pitch % 12)
            const left = (whites / 15) * 100
            if (!black) whites++
            return (
              <button
                key={i}
                data-keypad={pitch}
                title={e.pitch(pitch)}
                style={black ? { left: left + '%' } : {}}
                className={(black ? 'ebony' : '') + (held.includes(pitch) ? ' pressed' : '')}
                onPointerDown={(ev) => play(ev, pitch)}
                onPointerUp={release}
                onPointerCancel={release}
                onLostPointerCapture={release}
              >
                {drums ? (
                  padLabels[i][Number(p.cs)]
                ) : pitch % 12 === 0 ? (
                  <small>{e.pitch(pitch)}</small>
                ) : null}
                <b>{e.keyLabel(base + i)}</b>
              </button>
            )
          },
        )}
      </div>
    </div>
  )
}
function MixerStrip({ t }: { t?: Track }) {
  const { l } = e,
    level = t?.gain ?? e.song.master
  const name = t ? e.name(t) : l('Master', 'Hlavní výstup')
  const db =
    level === 0
      ? '−∞'
      : (20 * Math.log10(level)).toLocaleString(e.p.cs ? 'cs' : 'en', {
          maximumFractionDigits: 1,
          minimumFractionDigits: 1,
        })
  return (
    <div className={'channel' + (t ? '' : ' master')} style={t ? tint(t) : {}}>
      <strong>
        {t ? <Voice t={t} size={15} /> : <Volume2 size={16} />}
        {name}
      </strong>
      <div className="gain">
        <label>
          {db} dB
          <input
            aria-label={name + ' ' + l('Volume', 'Hlasitost')}
            type="range"
            min="0"
            max="1.5"
            step=".01"
            value={level}
            onChange={(ev) =>
              e.edit(() => {
                if (t) e.song.tracks.find((r) => r.id === t.id)!.gain = ev.target.valueAsNumber
                else e.song.master = ev.target.valueAsNumber
              }, 'gain' + t?.id)
            }
          />
        </label>
        <Meter vertical track={t} />
      </div>
      {t && (
        <>
          <label className="pan">
            <span>{l('Pan', 'Panorama')}</span>
            <input
              aria-label={name + ' ' + l('Pan', 'Panorama')}
              type="range"
              min="-1"
              max="1"
              step=".01"
              value={t.pan}
              onDoubleClick={() =>
                e.edit(() => {
                  e.song.tracks.find((r) => r.id === t.id)!.pan = 0
                }, 'pan' + t.id)
              }
              onChange={(ev) =>
                e.edit(() => {
                  e.song.tracks.find((r) => r.id === t.id)!.pan = ev.target.valueAsNumber
                }, 'pan' + t.id)
              }
            />
            <b>
              {t.pan
                ? Math.round(Math.abs(t.pan) * 100) + (t.pan < 0 ? ' L' : l(' R', ' P'))
                : l('C', 'S')}
            </b>
          </label>
          <Toggles t={t} />
        </>
      )}
    </div>
  )
}
export function Dock() {
  if (!e.p.dock) return null
  return (
    <div className="dock">
      {e.p.dock === 'keys' ? (
        <Keys />
      ) : (
        <div className="mixer">
          <MixerStrip />
          {e.parts.map((t) => (
            <MixerStrip key={t.id} t={t} />
          ))}
        </div>
      )}
      <Button
        icon={X}
        label={e.l('Close panel', 'Zavřít panel')}
        cls="close"
        on={() => {
          e.p.dock = ''
          e.changed()
        }}
      />
    </div>
  )
}
export function Footer() {
  const { p, l } = e
  return (
    <footer>
      <Button
        icon={Keyboard}
        label={l('On-screen keyboard and pads', 'Klaviatura a pady')}
        active={p.dock === 'keys'}
        on={() => {
          p.dock = p.dock === 'keys' ? '' : 'keys'
          e.changed()
        }}
      >
        {e.t.kind === 'drums' ? l('Pads', 'Pady') : l('Keyboard', 'Klaviatura')}
      </Button>
      <Button
        icon={SlidersVertical}
        label={l('Mixer', 'Mixážní pult')}
        active={p.dock === 'mix'}
        on={() => {
          p.dock = p.dock === 'mix' ? '' : 'mix'
          e.changed()
        }}
      >
        {l('Mixer', 'Mixážní pult')}
      </Button>
      <i className="sep" />
      <span className="hint">
        {e.linked
          ? l(
              'Linked pattern · Choose which repeats to edit',
              'Propojený vzor · Zvolte opakování k úpravě',
            )
          : l(
              'Click to add  ·  Drag to move  ·  Right-click to erase',
              'Kliknutím přidáte · Přetažením přesunete · Pravým tlačítkem smažete',
            )}
      </span>
      <div className="push" />
      <span className={'status ' + e.audio}>
        <i />
        {e.audio === 'ready'
          ? l('Audio ready', 'Zvuk připraven')
          : e.audio === 'loading'
            ? l('Loading instruments…', 'Načítání nástrojů…')
            : l('Sound unavailable', 'Zvuk nedostupný')}
      </span>
      <Volume2 size={16} />
      <Meter />
    </footer>
  )
}
export function Dialog() {
  const { p, l, dialog: d } = e
  if (!d) return null
  const close = () => {
    e.dialog = ''
    e.render()
  }
  const Icon = d === 'history' ? History : d === 'settings' ? Settings2 : HelpCircle
  return (
    <div
      className="shade"
      onPointerDown={(ev) => {
        if (ev.currentTarget === ev.target) close()
      }}
    >
      <div className="dialog" role="dialog" aria-modal="true">
        <div className="tools">
          <h2>
            <Icon />
            {d === 'history'
              ? l('Local drafts', 'Místní koncepty')
              : d === 'settings'
                ? l('Preferences', 'Předvolby')
                : l('Quick guide', 'Stručný návod')}
          </h2>
          <div className="push" />
          <Button label={l('Close', 'Zavřít')} icon={X} on={close} />
        </div>
        <div className="dialogbody">
          {d === 'settings' ? (
            <>
              <label>
                {l('Keyboard layout', 'Rozložení klávesnice')}
                <select
                  value={Number(p.qwertz)}
                  onChange={(ev) => {
                    p.qwertz = !!Number(ev.target.value)
                    e.changed()
                  }}
                >
                  <option value="0">QWERTY</option>
                  <option value="1">QWERTZ</option>
                </select>
              </label>
              <label>
                {l('Accidentals', 'Posuvky')}
                <select
                  value={Number(p.flat)}
                  onChange={(ev) => {
                    p.flat = !!Number(ev.target.value)
                    e.changed()
                  }}
                >
                  <option value="0">{l('Sharps', 'Křížky')} ♯</option>
                  <option value="1">{l('Flats', 'Béčka')} ♭</option>
                </select>
              </label>
              <label>
                {l('Panel sizes', 'Velikost panelů')}
                <Button
                  label={l('Reset', 'Obnovit')}
                  on={() => {
                    p.ratio = 0.46
                    p.side = 222
                    p.height = 284
                    e.changed()
                  }}
                >
                  {l('Reset', 'Obnovit')}
                </Button>
              </label>
              <p>Notara Studio · GeneralUser GS · SpessaSynth · Bravura</p>
            </>
          ) : d === 'history' ? (
            <>
              <p>
                {l(
                  'Open a draft as a separate copy. Your MIDI file stays untouched.',
                  'Otevřete koncept jako samostatnou kopii. Soubor MIDI zůstane beze změny.',
                )}
              </p>
              {e.recent.map((r) => (
                <button className="recent" key={r.key} onClick={() => e.recover(r.key)}>
                  {r.name || l('Untitled', 'Bez názvu')}{' '}
                  <time>{new Date(r.date).toLocaleString(p.cs ? 'cs' : 'en')}</time>
                </button>
              ))}
            </>
          ) : (
            <>
              <p>
                {l(
                  'Choose a track. Click the staff or draw on the roll. Drag a note or its right edge to move or resize it. Right-click a note to remove it.',
                  'Vyberte stopu. Klikněte do notové osnovy nebo kreslete v mřížce. Přetáhněte notu nebo její pravý okraj. Pravým tlačítkem notu odstraníte.',
                )}
              </p>
              <p>
                {l(
                  'Click the ruler to seek. Double-click empty track space to create a clip. Drag clip edges to trim. Repeat creates a shared pattern. Make unique separates one copy.',
                  'Kliknutím na pravítko posuňte kurzor. Dvojklikem do stopy vytvoříte klip. Přetažením okrajů klip oříznete. Opakování vytvoří propojený vzor. Osamostatněním kopii oddělíte.',
                )}
              </p>
              <p>
                {l(
                  'Open Keyboard for the key map. Turn on Step entry to write notes while stopped. Press R to record in real time. Select Drums for pads and steps.',
                  'Klaviatura ukáže mapu kláves. Krokové zadávání zapisuje noty při zastaveném přehrávání. Klávesou R spustíte nahrávání. Pro pady a kroky vyberte Bicí.',
                )}
              </p>
              <p>
                {l(
                  'MIDI saves the notes and timing. Pattern links, layout and mix stay in the local draft.',
                  'MIDI ukládá noty a časování. Propojení vzorů, rozložení a mix zůstanou v místním konceptu.',
                )}
              </p>
              {[
                [l('Play or pause', 'Přehrát nebo pozastavit'), l('Space', 'Mezerník')],
                [l('Move a note', 'Posunout notu'), '← ↑ ↓ →'],
                [
                  l('Open · Save · Save as', 'Otevřít · Uložit · Uložit jako'),
                  'Ctrl O · Ctrl S · Ctrl Shift S',
                ],
                [l('Undo · Redo', 'Zpět · Znovu'), 'Ctrl Z · Ctrl Y'],
              ].map(([a, b]) => (
                <label key={a}>
                  {a}
                  <kbd>{b}</kbd>
                </label>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
