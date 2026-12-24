# Desktop and packaging

Run the [Windows sequence](../../../docs/build.md). The [workflow](../../../tests/workflow.cjs) tests editing, undo, resizing, duplication, recording, step entry, MIDI export, automatic restore, plain reopen and an authorized local source. The dialog check uses Windows automation. The browser test separately substitutes a known save path. The file inventory check compares the installed archive and unpacked bank with the build.

The [extended checks](../../../tests/extended.cjs) were added after a layout issue in an early capture. The workload check uses Electron process metrics over a short playback window. See [results](../../summary.md).
