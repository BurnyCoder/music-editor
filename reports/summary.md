# Windows verification · 2026-12-24

Build 1.0.0 · 150.0 MB · Windows x64 · unsigned. [Installer identity](../results/package.json) includes the SHA-256 digest and application inventory.

| Check group | Passed |
| --- | --- |
| Model, engine and recovery | 10 |
| Development workflow | 25 |
| Installed workflow | 25 |
| Windows file dialogs | 3 |
| Layout, input and live meters | 7 |
| Local MIDI fidelity | 2 |

Groups overlap. Each pass name is in the corresponding [raw result](../results). No sample from a private MIDI file is published.

## Timing

| Case | Events | Times changed | Max shift (ticks) |
| --- | --- | --- | --- |
| Untouched round trip | 11 | 0 | 0 |
| Pitch edit | 11 | 0 | 0 |
| Deliberate rounding | 11 | 2 | 3 |

[Independent comparison](../tests/fidelity.py) measured event times in ticks, the smallest stored time units. The rounded control intentionally changes the onset and release. A separate [local check](../results/local.json) compared the private multitrack input with a fresh Mido read and rechecked the original bytes.

## Process observations

| Build | Samples | CPU % | Summed working set (MiB) |
| --- | --- | --- | --- |
| First build | 5 | 14.89 (14.49–15.5) | 1087 (1034–1194) |
| Revised build | 5 | 11.02 (9.58–11.64) | 997 (967–1011) |

Medians with full observed ranges. [Initial run](../results/process-before.json) and [final run](../results/process.json) use a short sequence of process samples during playback. These are correlated observations on a single Windows machine. Working sets include shared pages. Runtime load, file caching and start position can vary. The comparison cannot isolate the effect of one code change. See [the review](reviews/implementation.md) for limitations.
