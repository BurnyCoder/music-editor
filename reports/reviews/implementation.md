# Implementation review

## File and audio boundaries

Checked the parser and writer against [midi-file](https://github.com/carter-thaxton/midi-file) and the independently decoded output against [Mido](https://mido.readthedocs.io/en/stable/files/midi.html). Reopening a draft alone would hide export errors. The fresh-profile case starts with only an exported MIDI. The pitch check compares every event in order. The deliberately rounded negative control must fail the timing invariant.

Playback uses [SpessaSynth core](https://spessasus.github.io/spessasynth_core/getting-started/) and one processor per sounding part. Check actual sample buffers, silent controls and meter state independently. A nonzero meter cannot establish timing quality, speaker output or absence of clicks. Workload measurements apply only to this machine. Shared pages may appear several times when summing process working sets.

## Findings and changes

- Early screenshots showed the stave could be obscured by the lower dock. Reserve space and reveal the selected staff and piano row on resize.
- An early native test targeted the Electron launcher. It now resolves the app's browser process and requires one visible edit box inside its own Windows dialog.
- Keeping a missing file as an untitled draft could lose the index entry needed for relinking. Keep the original identity until the user can reconnect it. Exercise restart before reconnecting.
- The initial render loop processed all processors even after notes ended. Skip processors with no voices. Update individual playheads instead of invalidating the entire root on each frame. Retest the unchanged workload and the sound controls.
- Extending a pattern during iteration could change the length comparison for its remaining placements. Compare against the length before the edit.

## Security and remaining risk

The sandboxed renderer has no Node integration. A narrow bridge hands out random file references after explicit user actions. The protocol serves only named local assets, rejects arbitrary navigation and denies device permissions. Drafts are local JSON, readable by the Windows user. No lock protects against an external writer changing a file between the final check and rename. Use Save As for shared work. The installer is unsigned.

MIDI parsing checks size, chunk boundaries, PPQ, limits and end markers. Resource limits do not prove safety for every malformed file. SVG score elements are UI data, with imported titles passed as text. No foreign scripts or song libraries are included. The [package inventory](../../results/package.json) gives the shipped application files.
