# Conformance checks

The reference is the input event sequence. The comparison is a separate read after saving. Only authorized local files are checked by the optional local command. Public tests use isolated inputs.

| Area | Comparison | Result |
|---|---|---|
| [File fidelity](fidelity/experiment.md) | Untouched copy, pitch edit, intentional rounding | [Absolute tick changes](../../results/fidelity.json) |
| [Windows workflow](windows/experiment.md) | Installed app, clean MIDI reopen and local draft | [Checks](../../results/installed.json) and [real Windows dialogs](../../results/native.json) |
| [Additional checks](windows/learnings.md) | Small window, Czech input labels and live signal | [Recorded observations](../../results/extended.json) |

The [verification summary](../summary.md) lists group sizes, timing outcomes and process observations. See [protocol](../preregistration.md) and [lessons](learnings.md).
