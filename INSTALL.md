# InfoReel 4.8 Final — Installation & upgrade

## Before upgrading
Stop the existing AutoJs6 engine. Back up your old InfoReel script folder and
`/sdcard/Movies/NewsReel/` (pending jobs, settings, keys, reel assets and outputs).
Do not remove this data folder. Backups may contain private credentials.

## Install this ZIP on Android
1. Download `InfoReel_4.8_Final_Complete.zip`, then extract it. It contains a
   single `InfoReel/` project folder. For the path below, extract into
   `/sdcard/Scripts/InfoReel/`, resulting in
   `/sdcard/Scripts/InfoReel/InfoReel/main.js`. You can choose a different
   location, but use that exact location when installing and running.
2. If Termux lacks shared-storage access, run `termux-setup-storage` and allow
   permission.
3. Run the included installer:
   ```bash
   bash /sdcard/Scripts/InfoReel/InfoReel/termux/install.sh
   ```
   This installs dependencies and updates helpers under `~/.newsreel/`.
   Existing user settings, audio assets, photos and completed jobs are retained.
   Internet access may be needed for packages, fonts and OCR models.
4. Enable the AutoJs6 Accessibility service and overlay permission. Grant
   media/storage and screen capture permissions when prompted. Open the
   extracted `InfoReel/main.js` in AutoJs6, and Run.
5. Hold the REEL badge > Diagnostics and logs to verify the Termux command
   round trip, storage, fonts and binaries.

## Already using 4.7 / either floating patch?
Install this complete project over (or beside) your backed-up project. No
standalone patch is required. All previous floating changes are in main.js.
Re-run the included installer so the matching helpers are installed. Do not
run two InfoReel AutoJs6 engines at the same time. Use Studio > Resume / manage
pending to continue an existing saved job.

## Rollback
Stop the script, restore your backup project folder, re-run that version's
Termux installer, then Run its main.js. Do not delete NewsReel job data.

## Desktop development and validation
Source modules live in src/. Run `python build.py` to regenerate main.js.
On Linux/desktop with Python 3, Node.js, FFmpeg/FFprobe, H.264 and libass:
`python tests/run_all.py`. No Android account or online provider is needed
for those tests. Real-device acceptance is separate (ACCEPTANCE_CHECKLIST.md).
