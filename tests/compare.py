"""Check semantic equality locally. The report never copies file paths or MIDI messages."""
import sys
from pathlib import Path
from mido import MidiFile

def canonical(path):
    song = MidiFile(path, charset="latin1")
    tracks = []
    for track in song.tracks:
        tick = 0
        events = []
        for message in track:
            tick += message.time
            data = message.dict()
            data["time"] = tick
            if message.type == "note_on" and message.velocity == 0:
                data["type"] = "note_off"
            events.append(data)
        tracks.append(events)
    return song.ticks_per_beat, tracks

if __name__ == "__main__":
    original, saved = map(canonical, sys.argv[1:3])
    if original != saved:
        print("Independent reader found changed events")
        raise SystemExit(1)
    print("Independent reader matched all tracks, events, end times and PPQ.")
