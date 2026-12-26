# Notara Studio · English

[Česká příručka](prirucka.md) · [Windows download](https://github.com/BurnyCoder/music-editor/releases/latest) · [Source and test results](https://github.com/BurnyCoder/music-editor)

## Start a song

Run the Windows x64 installer. Choose the installation folder, finish setup and launch Notara Studio from Start. The installer is unsigned. Download it from the project release and compare its SHA-256 with the [release record](https://github.com/BurnyCoder/music-editor/blob/main/results/package.json) if you need to verify the file.

Use **Open** for a local .mid or .midi file. The editor also accepts a MIDI file path as a launch argument when closed. No songs are bundled. You can start with the empty Piano, Keyboard, Drums and Bass parts. **+ Track** adds a part. Select the track header and choose an instrument above the score to replace its sound. The keyboard instrument uses an electric piano preset. Replacing the instrument simplifies that track to one program and channel. Use Undo to restore the import.

In the current source build, choose **CS** to see recognized English track names in Czech. For example, `lead guitar` appears as **Sólová kytara**. Choose **EN** to see the original names again. Unrecognized names stay as written, and the language setting leaves the names in exported MIDI files unchanged.

## Enter and arrange

- **Split** shows the arrangement, staff and roll. **Tracks first** and **Score first** have editor tabs. Drag the horizontal separators or the border beside the track names. Use Preferences to reset the panels, choose sharps or flats and select QWERTY or QWERTZ labels independently of language.
- Pick a note length. Click the staff or drag on the roll. Drag a note to change its pitch or position. Drag its right edge in the roll to change duration. The arrow keys move the selected note, with Shift for octave jumps. Choose velocity for note strength. Right-click a note to erase it.
- Use the ruler to seek. Zoom or scroll below the tracks to reach other bars. **Quantize** snaps the selected note or the chosen clip’s source notes to the grid. Merely viewing the score leaves timing untouched.
- Click **Keyboard** for the piano or choose **Drums** for pads and the step grid. The computer keyboard follows the printed key labels. **Step entry** writes notes while stopped. Use **Record** for live entry and **Stop** to return to the start. In drum view, scroll the arrangement until the desired measure is first in view to edit its steps.
- Double-click an empty lane to make a clip. Drag the center to move, or either edge to trim. Select a clip, place the playhead inside and use the scissors to split. Copy makes an independent placement. **Repeat** links a pattern. **Make unique** detaches a placement. Choose the repeat scope before editing. The transport loop plays the selected clip or visible bars.
- **Mixer** adjusts gain and pan. M mutes a track and S isolates a solo. Double-click pan to center. The meters turn red on overload. The master controls overall level.

## Keep your work

Use **Save MIDI as** for a separate copy. The first save of an imported file opens Save As. The original is protected. Standard MIDI export expands repeats, excludes muted clips, and retains recorded timing and supported MIDI controller events. Track mute, solo, local volume and pan are monitoring settings. They do not silence or rebalance the MIDI export.

Local drafts restore the mix, note spelling, links and layout on this Windows account. Open the history clock for a separate recovery copy. If another program changed the file, the editor preserves an earlier draft. For a moved song, open it in its new folder to reconnect matching content. Personal drafts and logs are stored under the application's Windows user data directory. Back up the MIDI yourself if moving between computers. Uninstalling or deleting local data can lose local settings.

| Command | Shortcut |
|---|---|
| Play or pause · record · start | Space · R · Home |
| New · open · save · save a copy | Ctrl+N · Ctrl+O · Ctrl+S · Ctrl+Shift+S |
| Undo · redo · duplicate clip | Ctrl+Z · Ctrl+Y · Ctrl+D |
| Remove selection · clear note selection | Delete · Esc |

## Limits

The rolling staff is an editable interpretation. Complex voices, tuplets, accidentals and rests can differ from a printed edition. MIDI files with device messages, custom bank instructions or multiple ports may sound different. The app preserves extra events where possible but does not emulate arbitrary devices. Program changes and controllers stay at their original timeline positions when moving clips. File support covers standard Type 0 and Type 1 with ticks per quarter note. Type 2, SMPTE timing, audio files, MIDI hardware and audio recording are outside this release.
