"""Rebuild published tables, figures, print report and site data from sanitized checks."""
from pathlib import Path
from statistics import median
import datetime as dt
import json
import shutil
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
def data(key):
    return json.loads((root / "results" / f"{key}.json").read_text(encoding="utf-8"))

def save(path, text):
    (root / path).write_text(text.strip() + "\n", encoding="utf-8")

site = root / "docs"
version = json.loads((root / "package.json").read_text())["version"]
pkg, rows = data("package"), data("fidelity")
labels = {"unit":"Model, engine and recovery","desktop":"Development workflow",
          "installed":"Installed workflow","native":"Windows file dialogs",
          "extended":"Layout, input and live meters","local":"Local MIDI fidelity"}
groups = {label:data(key)["checks"] for key,label in labels.items()}
assert all(groups.values()) and pkg["installedMatches"]
assert data("extended")["installed"] and data("native")["installed"]
date = dt.datetime.fromisoformat(data("extended")["when"].replace("Z","+00:00")).date()
cases = ["Untouched round trip","Pitch edit","Deliberate rounding"]
values = [(label,r["events"],r["drift"],r["maxTicks"]) for label,r in zip(cases,rows,strict=True)]
process = []
for title,key in [("First build","process-before"),("Revised build","process")]:
    snapshots=data(key)["snapshots"]
    def summary(field):
        x=[r[field] for r in snapshots]
        return f"{median(x):g} ({min(x):g}–{max(x):g})"
    process.append((title,len(snapshots),summary("cpuPercent"),summary("summedWorkingSetMiB")))
report = dict(version=version, pkg=pkg, rows=rows,groups=groups)
save("docs/data.js","const report = "+json.dumps(report,ensure_ascii=False,indent=2)+";")
for src,target in [("blank","workspace"),("czech","bici")]:
    capture=root/"scratch"/(src+".png")
    if capture.exists():
        shutil.copyfile(capture,site/(target+".png"))
    assert (site/(target+".png")).exists()

def table(headers, items, html=False):
    if html:
        return "<table><tr>"+"".join(f"<th>{h}</th>" for h in headers)+"</tr>"+"".join(
            "<tr>"+"".join(f"<td>{v}</td>" for v in row)+"</tr>" for row in items)+"</table>"
    return "\n".join("| "+" | ".join(map(str,row))+" |" for row in [headers,["---"]*len(headers),*items])

timing = ["Case","Events","Times changed","Max shift (ticks)"]
perf = ["Build","Samples","CPU %","Summed working set (MiB)"]
counts = [(name,len(x)) for name,x in groups.items()]
results = f"""# Windows verification · {date}

Build {version} · {pkg['bytes']/1e6:.1f} MB · Windows x64 · unsigned. [Installer identity](../results/package.json) includes the SHA-256 digest and application inventory.

{table(["Check group","Passed"],counts)}

Groups overlap. Each pass name is in the corresponding [raw result](../results). No sample from a private MIDI file is published.

## Timing

{table(timing,values)}

[Independent comparison](../tests/fidelity.py) measured event times in ticks, the smallest stored time units. The rounded control intentionally changes the onset and release. A separate [local check](../results/local.json) compared the private multitrack input with a fresh Mido read and rechecked the original bytes.

## Process observations

{table(perf,process)}

Medians with full observed ranges. [Initial run](../results/process-before.json) and [final run](../results/process.json) use a short sequence of process samples during playback. These are correlated observations on a single Windows machine. Working sets include shared pages. Runtime load, file caching and start position can vary. The comparison cannot isolate the effect of one code change. See [the review](reviews/implementation.md) for limitations.
"""
save("reports/summary.md",results)
save("results/SHA256SUMS.txt",pkg["sha256"]+"  "+pkg["installer"])
url="https://github.com/BurnyCoder/music-editor"
base=url+"/blob/main/"
style="""<style>
*{box-sizing:border-box}body{margin:0;color:#171c32;font:15px/1.53 'Segoe UI',sans-serif}
h1,h2,p{margin:0 0 12px}h1{font-size:36px;line-height:1.08;letter-spacing:-1.3px}h2{font-size:19px;margin-top:18px}a{color:#5943b3}small{color:#596382}
figure{display:flex;align-items:center;margin:20px 0;gap:12px}
figure b{display:block;color:#5943ad;font-size:1.02em}
figure div{border-top:5px solid #9175e5;padding:12px;flex:1;background:#f0edff;min-height:98px;border-radius:6px}
figure div:nth-child(3){background:#e5f6f1;border-color:#32b79e}
figure div:last-child{background:#ffefd9;border-color:#eb9e54}
table{width:100%;border-collapse:collapse;font-size:14px;margin:12px 0}td,th{padding:7px 10px;text-align:left;border-bottom:1px solid #dfe1e8}th{background:#201c38;color:#fff}
img{display:block;width:100%;border-radius:8px}article{break-after:page}article:last-child{break-after:auto}
@media print{body{font-size:14px;line-height:1.43}th,td{padding:5px 9px}table{font-size:13px}}
.poster{padding:56px;background:#151728;color:#fff;width:1200px}
.poster h1{font-size:58px}.poster p{color:#bbc6e7;font-size:24px}.poster figure{color:#101321;font-size:22px}
.poster small{color:#baabff;font-size:21px}.poster td,.poster th{font-size:22px;padding:12px}.poster h2{font-size:34px}
.poster.full{width:1280px}.poster.full img{margin:30px 0}
</style>"""
diagram="""<figure><div><b>Enter</b>Local MIDI, staff, keys, roll or pads</div>→<div><b>Edit once</b>Integer ticks, parts, patterns and undo</div>→<div><b>Resolve repeats</b>Playback and MIDI share one event list</div></figure>"""
article=f"""<article><small>ENGINEERING REPORT &nbsp; / &nbsp; NOTARA STUDIO {version} &nbsp; / &nbsp; {date}</small>
<h1>Keeping performed timing intact across a score and a piano roll</h1>
<p>Libor “Burny” Burian · Hypercurious Lab · burian.lib@gmail.com</p>
<h2>Abstract</h2><p>An editor should let a player change pitch without erasing deliberate timing. We tested one Windows implementation using a second MIDI reader. In the isolated fixture, the untouched and pitch-only cases each had zero unintended timestamp changes. The rounded control exposed changed timestamps. The checks concern persistence. They do not measure musical quality or transcription accuracy.</p>
<h2>Context and contribution</h2><p><a href="https://eita-nakamura.github.io/articles/Nakamura_etal_RhythmTranscriptionOfPolyphonicMIDIPerformances_SMC2016.pdf">Nakamura et al. (SMC 2016)</a> found that explicitly modeling voices helped with polyrhythm, with different outcomes on ordinary polyphony. Here the staff is an editable approximation and the exact performance remains available. The contribution is an integrated implementation and a reproducible check of this separation. We make no new inference claim.</p>
<h2>Architecture</h2>{diagram}
<p>A tick is an integer subdivision of a quarter note. Each tempo interval contributes elapsed seconds equal to its tick count times seconds per quarter divided by ticks per quarter. During recording we invert that calculation. The <a href="{base}src/song.ts">model</a> stores note identity separately from a placement. A split can show two note fragments while keeping one attack. Shared patterns refer to the same notes until detached.</p>
<p>The <a href="{base}src/editors.tsx">staff</a> uses VexFlow positions and Bravura symbols. The <a href="{base}src/bus.ts">sound engine</a> shares one bank across independent stereo renderers. Only the local draft stores the monitor mix and editing layout. A file digest helps distinguish newer external edits from the last local snapshot.</p>
<h2>Study design</h2><p>The <a href="{base}reports/preregistration.md">protocol</a> specified a failure for any unintended timing change. <a href="{base}tests/fidelity.py">Mido</a> wrote the fixture and read the output. The editor used a separate JavaScript parser. An intentional pitch change was included in the expected events before comparison. We compared the full ordered messages, including releases and end markers.</p></article>
<article><small>NOTARA STUDIO &nbsp; / &nbsp; RESULTS</small>
<h1>Event timing and desktop checks</h1>
<h2>File comparison</h2>{table(timing,values,True)}
<p>The first two cases preserved all expected messages. Rounding the onset to a visible grid while keeping duration constant displaced both endpoints. This negative control shows the reader can detect the timing fault. A separate authorized <a href="{base}tests/local.cjs">local-file check</a> compared every track of a multitrack file. The file stays private.</p>
<h2>Workflow coverage</h2>{table(["Group","Passed checks"],counts,True)}
<p>These groups overlap. Playwright drove the app under an isolated user profile. The <a href="{base}tests/native.py">native checks</a> exercised real Windows file dialogs with a Czech filename. The QWERTZ check sent a physical key code and inspected the label. It cannot certify every operating system layout. The application archive and bank were compared with the installation.</p>
<h2>Workload observations</h2>{table(perf,process,True)}
<p>Values show medians and observed ranges from <a href="{base}tests/extended.cjs">Electron process metrics</a>. A revision skipped silent synthesizers and narrowed updates to the playheads. The summed working sets can count shared pages more than once. Samples within each short run are correlated. No confidence interval, speedup or population inference is justified. See <a href="{base}reports/summary.md">raw result links</a>.</p></article>
<article><small>NOTARA STUDIO &nbsp; / &nbsp; INTERFACE AND LIMITS</small><h1>What the tests leave open</h1>
<img src="{(site/'workspace.png').as_uri()}"><small>Figure. Installed editor, blank profile. No personal song is shown.</small>
<h2>What changed after review</h2><p>Opening a dock could hide the staff. The revision reserves space for the active editor and follows the selected pitch. Native file tests initially targeted the wrong process. Restricting the automation to the actual Electron browser process and its single visible file-name field fixed that check. Draft recovery now retains a moved file’s identity across restarts.</p>
<h2>Limits and implications</h2><p>A nonzero buffer verifies a signal in software. It does not measure loudspeaker output, latency or individual glitches. The rolling staff approximates dense voices and rhythmic groups. Device-specific MIDI may sound different. A short playback test and one private import do not establish interoperability with every file or Windows setup. The unsigned installer includes a <a href="https://github.com/mrbumpy409/GeneralUser-GS/blob/main/documentation/LICENSE.txt">bank with a sample provenance caveat</a>.</p>
<p>Reproduce from the <a href="{url}">source repository</a> using the pinned dependencies and <a href="{base}docs/build.md">build guide</a>. Additional sources appear in the <a href="{base}reports/standardized-methods-review.md">technical review</a> and <a href="{base}reports/state-of-the-art-review.md">design comparison</a>.</p>
<small>AI statement. Codex wrote this codebase and paper from the exact specification provided by a human. Human cleanup and rewriting are in progress.</small></article>"""

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="msedge",headless=True)
    page=browser.new_page(viewport={"width":1280,"height":920})
    # File navigation allows local images to print without sending data to a service.
    paper=root/"scratch"/"paper.html"
    paper.parent.mkdir(exist_ok=True)
    paper.write_text('<!doctype html><meta charset="utf-8"><title>Notara Studio · Technical report</title>'+style+article,encoding="utf-8")
    page.goto(paper.as_uri())
    page.pdf(path=str(root/"reports/paper.pdf"),format="A4",print_background=True,margin={s:"16mm" for s in ("top","bottom","left","right")})
    shutil.copyfile(root/"reports/paper.pdf",site/"paper.pdf")
    for full,name in [(False,"overview"),(True,"poster")]:
        extra=f'<img src="{(site/"workspace.png").as_uri()}"><h2>Timing control</h2>'+table(timing,values,True) if full else ''
        page.set_content(style+f'<main class="poster {"full" if full else ""}"><small>NOTARA STUDIO / WINDOWS MIDI EDITOR</small><h1>Change pitch. Keep the timing.</h1><p>One shared performance drives the score, piano roll and arrangement.</p>{diagram}{extra}<p>{rows[1]["drift"]} unexpected shifts in the pitch edit · {rows[2]["drift"]} detected in the deliberately rounded control.</p><small>Single note test · Independent read with Mido · {date}</small></main>')
        page.locator("main").screenshot(path=str(site/f"{name}.png"))
    page.goto((site/"index.html").as_uri())
    page.locator("#cs").click()
    assert page.locator("#shot").get_attribute("src")=="bici.png"
    page.select_option("#case","2")
    assert page.locator("#output").inner_text().startswith(str(rows[2]["drift"]))
    for width in [1280,380]:
        page.set_viewport_size({"width":width,"height":810})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    browser.close()
print("Rebuilt tables, figures, paper and interactive release page")
