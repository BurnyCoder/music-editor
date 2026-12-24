# Independent file comparison

Read the [prior protocol](../../preregistration.md). The [test driver](../../../tests/fidelity.py) writes an isolated off-grid note with a tempo transition, pedal, bend, program and release. A separate [JavaScript step](../../../tests/roundtrip.cjs) writes an unchanged copy, a pitch edit and a deliberately rounded control. Decode all three with Mido. Compare absolute times, ordering and non-time values in both positive cases. For the control, align by message kind because moving an onset can put it before a controller. Require the displacement in [the recorded result](../../../results/fidelity.json).

[The private-file test](../../../tests/compare.py) also checks track ends and normalizes a zero-strength note-on as a release. Personal music is excluded from publication. Replication with another file tests that input only.
