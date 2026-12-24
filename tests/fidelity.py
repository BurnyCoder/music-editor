"""Compare absolute event positions with Mido after independent serialize/deserialize."""
import json
from pathlib import Path
import subprocess
from mido import Message, MetaMessage, MidiFile, MidiTrack
from compare import canonical

scratch = Path("scratch")
scratch.mkdir(exist_ok=True)
original = scratch / "single.mid"
song = MidiFile(type=1, ticks_per_beat=120)
song.tracks.append(MidiTrack([
    MetaMessage("set_tempo", tempo=500000), MetaMessage("time_signature"),
    MetaMessage("set_tempo", tempo=750000, time=140), MetaMessage("end_of_track", time=120)
]))
song.tracks.append(MidiTrack([
    Message("program_change", program=33),
    Message("control_change", control=64, value=127, time=123),
    Message("note_on", note=50, velocity=85),
    Message("pitchwheel", pitch=15, time=30),
    Message("note_on", note=50, velocity=0, time=76),
    Message("control_change", control=64, value=0, time=2),
    MetaMessage("end_of_track", time=29)
]))
song.save(original)
subprocess.run(["node", "tests/roundtrip.cjs"], check=True)
rows = []
for case in ("unchanged", "pitch", "rounded"):
    ppq, expected = canonical(original)
    if case == "pitch":
        for ev in expected[1]:
            if ev["type"] in ("note_on", "note_off"):
                ev["note"] += 2
    rate, actual = canonical(scratch / f"{case}.mid")
    assert rate == ppq and len(actual) == len(expected)
    def by_kind(tracks):
        # The rounded control moves a note before the controller that originally shared its tick.
        return sorted([(i, ev["type"], ev["time"], ev) for i, t in enumerate(tracks) for ev in t], key=lambda x:x[:3])
    compare = [(a[-1], b[-1]) for a, b in zip(by_kind(expected), by_kind(actual), strict=True)]
    diffs = [abs(a["time"] - b["time"]) for a, b in compare]
    if case != "rounded":
        assert actual == expected
    else:
        assert sum(d > 0 for d in diffs) == 2 and max(diffs) == 3
    rows.append(dict(case=case, events=len(compare), drift=sum(d > 0 for d in diffs), maxTicks=max(diffs)))
Path("results").mkdir(exist_ok=True)
Path("results/fidelity.json").write_text(json.dumps(rows, indent=2))
print(rows)
