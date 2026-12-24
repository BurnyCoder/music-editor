# Build and verification on Windows

Install [Node.js](https://nodejs.org/) 24 or newer, [uv](https://docs.astral.sh/uv/), Git and Edge. The desktop app itself ships its own runtime. The development checks use the project environment and a local graphics session on Windows x64. Start from the repository root in PowerShell.

```powershell
git clone https://github.com/BurnyCoder/music-editor.git
Set-Location music-editor
uv sync --frozen
npm ci
npm run check
npm run build
npm start
```

The build pins the [GeneralUser GS](https://www.schristiancollins.com/generaluser.php) SoundFont to a source revision, verifies its digest and bundles it locally with the [bank license](../assets/GeneralUser-LICENSE.txt). Its author permits software use and notes incomplete historical provenance for some samples. The script downloads the instrument bank alone. The music in the upstream repository is excluded. See [build script](../scripts/build.mjs) and [lockfile](../package-lock.json). An initial build needs network access. The installed editor runs offline.

The optional environment variable STUDIO_PROFILE chooses a separate local profile. No API keys are needed. The development app reads .env if it exists. Keep real music in the ignored songs directory. Only put authorized MIDI there. The optional local check reads each file there and compares a copy in scratch with Mido. The multitrack UI case expects the first matching file to be a playable multitrack piece. Local test profiles and the working copy stay under scratch. Treat this folder as private.

## Run the checks

```powershell
npm test
node scripts/check.mjs
npm run verify
npm run package
```

Run the resulting installer. A customized installation path requires changing the variable below. Close the normal app before the tests. The scripts use isolated Windows profiles and briefly display test windows. The native test sends a file name only to the common dialog owned by the test instance.

```powershell
$env:STUDIO_EXE = "$env:LOCALAPPDATA\Programs\Notara Studio\Notara Studio.exe"
node tests/workflow.cjs
node tests/native.cjs
node tests/extended.cjs
node tests/package.cjs
Remove-Item Env:STUDIO_EXE
npm run report
```

The [test launcher](../tests/launch.cjs) switches the browser context offline and checks that the renderer and sampler initialize. The installed tests run the same workflow again. The automated test process mutes external output while checking internal signal levels. Hardware listening tests are separate. [The extended check](../tests/extended.cjs) samples working sets and CPU after a nonzero master signal. For local checks without personal music, omit the songs folder. Private cases then skip and historical result files for those cases remain untouched. Rebuilding the report alone reads the committed measurements and screenshots. Running it after a full check uses updated captures. Inspect all captures before public use.

The [report generator](../scripts/report.py) writes the evidence tables, figures, printable report and site dataset in one command. The first process observation is an archived baseline from the earlier workflow. The [runtime review](../reports/reviews/implementation.md) explains the later changes. The executable is unsigned and packaging is not byte reproducible. Compare SHA-256 against the specific release you downloaded.
