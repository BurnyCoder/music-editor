# Notara Studio

Notara Studio is an offline MIDI editor for Windows in English and Czech. Click a staff to write a note, adjust it in a piano roll and hear the change from the timeline. Use the built-in piano, keyboard, bass and drums with your computer keyboard or onscreen controls.

**[Download the Windows x64 installer](https://github.com/BurnyCoder/music-editor/releases/latest)** · [English guide](docs/guide.md) · [Česká příručka](docs/prirucka.md) · [Interactive results](https://burnycoder.github.io/music-editor/)

The installer is unsigned. The [release record](results/package.json) includes its SHA-256 digest. The app opens .mid and .midi files. Songs are supplied by the user.

Local drafts keep the editing context, including linked patterns and mix settings. A MIDI copy carries the performance to another editor. A fresh copy cannot reconstruct the pattern links, the original printed score or the local mixer.

![Empty English workspace with tracks, staff and piano roll](docs/workspace.png)

*The installed editor in Split view on a fresh Windows profile. The empty colored clips are ready for input.*

## What you can do

- Choose Split, Tracks first or Score first. Resize the panels and change language without changing note timing.
- In the current source build, **CS** also translates [recognized imported track names](src/track-names.ts). **EN** and [MIDI exports](tests/track-names.test.ts) keep the original names.
- Click or drag notes, enter chords in steps, record live keystrokes or edit a drum grid. Use quantization to deliberately align notes.
- Move, split, trim and loop clips. Edit a linked pattern once or make a single repeat independent.
- Set track and master volume, stereo position, mute and solo. Watch live signal meters while playing.
- Open a user-provided Type 0 or Type 1 MIDI file. Save a separate copy. Use automatic local drafts and the history clock for recovery.

![Czech percussion view with a single test hit](docs/bici.png)

*Czech interface in a separate test profile. The single test hit is visible in the staff and roll.*

## How it works

```mermaid
flowchart LR
  I[Local MIDI] --> M[Notes and integer ticks]
  S[Score] <--> M
  R[Piano roll and pads] <--> M
  M <--> A[Patterns and placements]
  A --> T[Ordered events]
  T --> F[Standard MIDI file]
  T --> P[Offline sound bank]
  P --> B[Track and master mixer]
  A <--> L[Local draft]
  B <--> L
```

The score can round a displayed rhythm while retaining the exact performance. A tick is a fraction of a quarter note. Saving a pitch change should keep the original start and end ticks. A second MIDI reader checked the saved messages against the input. A deliberately rounded comparison exposed timing changes on both the note and release. See the [measured comparison](reports/summary.md), [protocol](reports/preregistration.md) and [technical report](reports/paper.pdf).

![Flow of data through the editor with the timing control](docs/overview.png)

[Conference poster](docs/poster.png) · [Small overview figure](docs/overview.png) · [Experiment notes](reports/experiments/experiments.md) · [Review and limitations](reports/reviews/implementation.md)

## Build from source

Install Node.js 24, npm, uv and Edge on Windows x64. From a clone, run the following in PowerShell.

```powershell
uv sync --frozen
npm ci
npm run check
npm run build
npm test
npm start
```

Run `npm run package` for the installer and `npm run report` to recreate tables, figures, the report and site data. See the [full build and test guide](docs/build.md) for the installed workflow and private input handling.

## Sources and scope

[Milestones](reports/plan.md) · [Verification protocol](reports/preregistration.md) · [Technical review](reports/standardized-methods-review.md) · [Design comparisons](reports/state-of-the-art-review.md) · [Literature](reports/literature-review.md)

The editor uses [Standard MIDI Files](https://midi.org/standard-midi-files), [midi-file](https://github.com/carter-thaxton/midi-file), [SpessaSynth](https://spessasus.github.io/spessasynth_core/getting-started/), [GeneralUser GS](https://www.schristiancollins.com/generaluser.php), [VexFlow](https://github.com/vexflow/vexflow), [Bravura](https://github.com/steinbergmedia/bravura), React, TypeScript and [Electron](https://www.electronjs.org/docs/latest/). Testing uses [Mido](https://mido.readthedocs.io/en/stable/files/midi.html) as an independent reader.

Private files, logs and drafts stay out of source control and packages. Complex voices and tuplets can look different from a printed score. Device-specific playback can differ. The [sound bank notice](assets/GeneralUser-LICENSE.txt) describes historical sample provenance.

Future work includes more accurate notation for overlapping voices and longer playback profiling. Audio effects, external controllers, microphone input, non-MIDI formats and AI features remain deferred.
