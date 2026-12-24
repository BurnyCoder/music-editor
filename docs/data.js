const report = {
  "version": "1.0.0",
  "pkg": {
    "installer": "Notara-Studio-Setup-1.0.0.exe",
    "bytes": 150011480,
    "sha256": "2210efdcfa5f1c6dc50532c5b8ba21780a2f89db87d59a27d65f596dd2111a3b",
    "files": [
      "desktop/main.cjs",
      "desktop/preload.cjs",
      "desktop/sessions.cjs",
      "dist/Notices.txt",
      "dist/app.css",
      "dist/app.js",
      "dist/bravura.woff2",
      "dist/index.html",
      "dist/studio.sf2",
      "dist/worklet.js",
      "package.json"
    ],
    "installedMatches": true
  },
  "rows": [
    {
      "case": "unchanged",
      "events": 11,
      "drift": 0,
      "maxTicks": 0
    },
    {
      "case": "pitch",
      "events": 11,
      "drift": 0,
      "maxTicks": 0
    },
    {
      "case": "rounded",
      "events": 11,
      "drift": 2,
      "maxTicks": 3
    }
  ],
  "groups": {
    "Model, engine and recovery": [
      "Each real instrument renders, then mute and solo suppress the correct path",
      "Pitch edit keeps leading rest, velocities, tempo, end, controller and PPQ",
      "Meter changes and timing math use the original beat unit",
      "Invalid MIDI fails without creating a song",
      "Splitting through one note does not add an attack",
      "Linked copy responds to edit until it is detached",
      "Staff hit targets invert VexFlow positions in treble and bass",
      "Seek restores pedal-held key and stop at pedal release",
      "Type 0 channels become separate parts with exact simultaneous positions",
      "Restore a mix, relink a moved file, distinguish a rewritten source and keep the draft"
    ],
    "Development workflow": [
      "Fresh startup with four parts",
      "Staff entry appears in roll",
      "Score pitch edit",
      "Shared undo",
      "Roll drag",
      "Multiple staves",
      "Resizable panels",
      "Pattern link",
      "Make unique",
      "Undo relinks pattern",
      "Independent mixer",
      "Czech controls",
      "MIDI copy and Unicode name",
      "Real-time meter while playing",
      "Restore mixer and draft",
      "Clean MIDI reopen",
      "Computer step entry",
      "Virtual key step entry",
      "Live recording",
      "Drum grid toggles hit",
      "Drum grid maps to notation",
      "Drum pads",
      "Local multitrack import",
      "Local transport advances",
      "Original unchanged"
    ],
    "Installed workflow": [
      "Fresh startup with four parts",
      "Staff entry appears in roll",
      "Score pitch edit",
      "Shared undo",
      "Roll drag",
      "Multiple staves",
      "Resizable panels",
      "Pattern link",
      "Make unique",
      "Undo relinks pattern",
      "Independent mixer",
      "Czech controls",
      "MIDI copy and Unicode name",
      "Real-time meter while playing",
      "Restore mixer and draft",
      "Clean MIDI reopen",
      "Computer step entry",
      "Virtual key step entry",
      "Live recording",
      "Drum grid toggles hit",
      "Drum grid maps to notation",
      "Drum pads",
      "Local multitrack import",
      "Local transport advances",
      "Original unchanged"
    ],
    "Windows file dialogs": [
      "Windows Save As",
      "Windows Open",
      "Czech file name"
    ],
    "Layout, input and live meters": [
      "QWERTZ labels with physical KeyY input",
      "Tempo field isolates keyboard input",
      "Czech toolbar widths at minimum window",
      "Czech layouts at minimum window",
      "Staff remains visible with mixer",
      "Authorized local file produces a nonzero master signal",
      "Stop returns meter to zero"
    ],
    "Local MIDI fidelity": [
      "Independent local MIDI comparison",
      "Source integrity"
    ]
  }
};
