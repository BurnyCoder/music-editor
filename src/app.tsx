// The desktop shell composes the same editor surfaces in all three layouts.
import { useEffect, useSyncExternalStore, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import {
  FilePlus2,
  FolderOpen,
  Save,
  SaveAll,
  Undo2,
  Redo2,
  SkipBack,
  Square,
  Play,
  Pause,
  Circle,
  Repeat,
  Settings2,
  HelpCircle,
  History,
  PanelsTopLeft,
  AudioLines,
  Music2,
  Grid2X2,
  AlignStartHorizontal,
  PanelTop,
  PanelBottom,
} from 'lucide-react'
import { editor as e } from './editor.ts'
import { setTempo, clamp } from './song.ts'
import { Arrangement } from './arrangement.tsx'
import { NoteTools, Roll, Score, Steps } from './editors.tsx'
import { Dock, Footer, Dialog } from './docks.tsx'
import { Button, Num, startDrag } from './ui.tsx'
import './styles.css'
function Header() {
  const { l, p } = e,
    bar = e.measures.findLast((m) => m.start <= p.tick) ?? e.measures[0]
  return (
    <>
      <header>
        <div className="brand">
          <svg viewBox="0 0 36 36">
            <path
              d="M4 23V13M11 29V6L25 29V6M32 13V23"
              stroke="currentColor"
              fill="none"
              strokeWidth="4.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Notara <span>Studio</span>
        </div>
        <i className="sep" />
        <Button icon={FilePlus2} label={l('New song', 'Nová skladba')} on={() => e.open(true)} />
        <Button icon={FolderOpen} label={l('Open MIDI', 'Otevřít MIDI')} on={() => e.open()}>
          {l('Open', 'Otevřít')}
        </Button>
        <Button icon={Save} label={l('Save MIDI', 'Uložit MIDI')} on={() => e.save()}>
          {l('Save', 'Uložit')}
        </Button>
        <Button icon={SaveAll} label={l('Save MIDI as', 'Uložit MIDI jako')} on={() => e.save(true)} />
        <Button icon={History} label={l('Local drafts', 'Místní koncepty')} on={() => e.history()} />
        <div className="filename" title={e.title()}>
          {e.dirty ? '● ' : ''}
          {e.title()}
        </div>
        <div className="push" />
        <Button
          icon={Undo2}
          label={l('Undo', 'Zpět')}
          disabled={!e.undoStack.length}
          on={() => e.undo()}
        />
        <Button
          icon={Redo2}
          label={l('Redo', 'Znovu')}
          disabled={!e.redoStack.length}
          on={() => e.undo(true)}
        />
        <i className="sep" />
        <div className="segment lang">
          {['EN', 'CS'].map((lang, i) => (
            <Button
              key={lang}
              label={i ? 'Česky' : 'English'}
              active={p.cs === !!i}
              on={() => {
                p.cs = !!i
                e.changed()
              }}
            >
              {lang}
            </Button>
          ))}
        </div>
        <Button
          icon={Settings2}
          label={l('Preferences', 'Předvolby')}
          on={() => {
            e.dialog = 'settings'
            e.render()
          }}
        />
        <Button
          icon={HelpCircle}
          label={l('Quick guide', 'Stručný návod')}
          on={() => {
            e.dialog = 'help'
            e.render()
          }}
        />
      </header>
      <div className="transport">
        <Button icon={SkipBack} label={l('To start', 'Na začátek')} on={() => e.seek(0)} />
        <Button icon={Square} cls="solid" label={l('Stop', 'Zastavit')} on={() => e.stop()} />
        <Button
          icon={e.playing ? Pause : Play}
          cls="play solid"
          size={18}
          label={e.playing ? l('Pause', 'Pozastavit') : l('Play', 'Přehrát')}
          on={() => e.toggle()}
        />
        <Button
          icon={Circle}
          cls="record solid"
          active={e.recording}
          label={l('Record', 'Nahrávat')}
          on={() => e.toggle(true)}
        />
        <Button
          icon={Repeat}
          label={l('Loop selected clip or visible bars', 'Smyčka klipu nebo zobrazených taktů')}
          active={e.loop}
          on={() => e.setLoop()}
        />
        <div className="readout">
          <b id="clock">001 . 01 . 01</b>
          <i className="sep" />
          <Num
            min={20}
            max={400}
            unit=" BPM"
            label={l('Tempo', 'Tempo')}
            value={e.time.bpm(p.tick)}
            on={(v) => e.edit(() => setTempo(e.song, v, p.tick))}
          />
          <i className="sep" />
          <b>
            {bar.num}/{bar.den}
          </b>
        </div>
        <div className="push" />
        <div className="segment layouts">
          <Button
            icon={PanelsTopLeft}
            active={p.layout === 'split'}
            label={l('Split view', 'Rozdělené zobrazení')}
            on={() => {
              p.layout = 'split'
              p.tab = 'sheet'
              e.changed()
            }}
          >
            {l('Split', 'Rozdělit')}
          </Button>
          <Button
            icon={PanelTop}
            active={p.layout === 'tracks'}
            label={l('Tracks first', 'Stopy nahoře')}
            on={() => {
              p.layout = 'tracks'
              p.tab = 'roll'
              e.changed()
            }}
          >
            {l('Tracks first', 'Stopy')}
          </Button>
          <Button
            icon={PanelBottom}
            active={p.layout === 'score'}
            label={l('Score first', 'Partitura')}
            on={() => {
              p.layout = 'score'
              p.tab = 'sheet'
              e.changed()
            }}
          >
            {l('Score first', 'Partitura')}
          </Button>
        </div>
      </div>
    </>
  )
}
function Divider({ bottom = false, height }: { bottom?: boolean; height: number }) {
  return (
    <div
      className="resize"
      role="separator"
      aria-orientation="horizontal"
      onPointerDown={(ev) => {
        const { p } = e
        const size = ev.currentTarget.parentElement!.getBoundingClientRect().height
        const ratio = p.ratio
        startDrag(ev, (_, dy) => {
          if (bottom) p.ratio = clamp(ratio + dy / size, 0.2, 0.8)
          else
            p.height =
              clamp(height + dy, 108, size - 185) -
              (p.layout === 'tracks' ? 110 : p.layout === 'score' ? -112 : 0)
          e.changed()
        })
      }}
    >
      <i />
    </div>
  )
}
function App() {
  useSyncExternalStore(e.subscribe, e.snapshot)
  const { l, p } = e
  const [height, resize] = useState(innerHeight)
  useEffect(() => {
    window.addEventListener('resize', () => resize(innerHeight))
    void e.init()
  }, [])
  useEffect(() => {
    document.documentElement.lang = p.cs ? 'cs' : 'en'
    document.title = e.title() + ' — Notara Studio'
  }, [p.cs, e.file.name])
  const dock = p.dock === 'keys' ? 138 : p.dock === 'mix' ? 190 : 0
  const room = height - 165 - dock
  const split = p.layout === 'split' && p.tab !== 'steps'
  const minEditors = split ? (e.t.kind === 'drums' ? 376 : 336) : 205
  const top = clamp(
    p.height + (p.layout === 'tracks' ? 110 : p.layout === 'score' ? -112 : 0),
    106,
    Math.max(108, room - minEditors),
  )
  const drum = e.t.kind === 'drums'
  return (
    <div
      id="studio"
      style={{ '--side': p.side + 'px', '--upper': top + 'px', '--dock': dock + 'px' } as CSSProperties}
      onContextMenu={(v) => v.preventDefault()}
    >
      <Header />
      <div className="workspace">
        <Arrangement />
        <Divider height={top} />
        <section className="lower panel">
          <NoteTools />
          {(drum || p.layout !== 'split') && (
            <div className="editorTabs">
              <Button
                label={l('Sheet music', 'Notový zápis')}
                icon={Music2}
                active={p.tab === 'sheet'}
                on={() => {
                  p.tab = 'sheet'
                  e.changed()
                }}
              >
                {p.layout === 'split' ? l('Notes', 'Noty') : l('Sheet music', 'Notový zápis')}
              </Button>
              {p.layout !== 'split' && (
                <Button
                  label={l('Piano roll', 'Klavírní mřížka')}
                  icon={AlignStartHorizontal}
                  active={p.tab === 'roll'}
                  on={() => {
                    p.tab = 'roll'
                    e.changed()
                  }}
                >
                  {l('Piano roll', 'Klavírní mřížka')}
                </Button>
              )}
              {drum && (
                <Button
                  label={l('Drum steps', 'Bicí sekvencer')}
                  icon={Grid2X2}
                  active={p.tab === 'steps'}
                  on={() => {
                    p.tab = 'steps'
                    e.changed()
                  }}
                >
                  {l('Drum steps', 'Bicí sekvencer')}
                </Button>
              )}
            </div>
          )}
          <div
            className={'editpair' + (split ? ' split' : '')}
            style={{
              gridTemplateRows: split
                ? 'minmax(88px,' + p.ratio + 'fr) 7px minmax(78px,' + (1 - p.ratio) + 'fr)'
                : 'minmax(0,1fr)',
            }}
          >
            {drum && p.tab === 'steps' ? (
              <Steps />
            ) : split ? (
              <>
                <Score />
                <Divider bottom height={0} />
                <Roll />
              </>
            ) : p.tab === 'roll' ? (
              <Roll />
            ) : (
              <Score />
            )}
          </div>
        </section>
      </div>
      <div className="dockslot">
        <Dock />
      </div>
      <Footer />
      {e.message && (
        <div role="status" className={'toast' + (e.error ? ' error' : '')}>
          <AudioLines size={17} />
          {e.message}
        </div>
      )}
      <Dialog />
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
