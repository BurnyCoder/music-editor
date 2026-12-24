# Notara Studio

A Windows music editor for writing MIDI in English or Czech. The goal is to enter a note on a staff, adjust it in a piano roll and hear the same change from the timeline. Piano, keyboard, bass and drums should work without internet access after installation.

Local drafts keep the editing context, including linked patterns and mix settings. A MIDI copy carries the performance to another editor. A fresh copy cannot reconstruct the pattern links, the original printed score or the local mixer.

## Implementation plan

[Milestones](reports/plan.md) · [Verification protocol](reports/preregistration.md) · [Technical review](reports/standardized-methods-review.md) · [Design comparisons](reports/state-of-the-art-review.md) · [Literature](reports/literature-review.md)

The first version uses the [Standard MIDI File format](https://midi.org/standard-midi-files), [SpessaSynth](https://spessasus.github.io/spessasynth_core/getting-started/), [GeneralUser GS](https://www.schristiancollins.com/generaluser.php), [Bravura](https://github.com/steinbergmedia/bravura), React, TypeScript and [Electron](https://www.electronjs.org/docs/latest/). Testing uses [Mido](https://mido.readthedocs.io/en/stable/files/midi.html) as an independent reader. The planned toolchain needs Windows x64, Node 24, npm and uv.

Only open music you have permission to use. Private songs, personal settings, test copies and logs stay out of version control and release packages. No song library is shipped.
