# InfoReel 4.8 Final — Installation & upgrade

## Before upgrading
Stop the existing AutoJs6 engine. Back up your old InfoReel script folder and
`/sdcard/Movies/NewsReel/` (pending jobs, settings, keys, reel assets and outputs).
Do not remove this data folder. Backups may contain private credentials.

## Install on Android
1. Download the repository ZIP from GitHub (or clone with `git clone`), then extract it.
   - ZIP extraction into `/sdcard/Scripts/InfoReel/` typically creates `/sdcard/Scripts/InfoReel/InfoReel/main.js`.
   - A `git clone` into `/sdcard/Scripts/InfoReel/` creates `/sdcard/Scripts/InfoReel/main.js`.
   Use whichever exact path holds `main.js` and `termux/` on your phone.
2. If Termux lacks shared-storage access, run `termux-setup-storage` and allow
   permission.
3. Run the included installer (adjust path if not nested):
   ```bash
   bash /sdcard/Scripts/InfoReel/InfoReel/termux/install.sh
   ```
   This installs dependencies (including `fontconfig-utils` for `fc-list`/`fc-match`/`fc-cache`)
   and updates helpers under `~/.newsreel/`.
   Existing user settings, audio assets, photos and completed jobs are retained.
   Internet access may be needed for packages, fonts and OCR models.
4. Enable the AutoJs6 Accessibility service and overlay permission. Grant
   media/storage and screen capture permissions when prompted. Open the
   extracted `main.js` in AutoJs6, and Run.
5. Hold the REEL badge > Diagnostics and logs to verify the Termux command
   round trip, `edge-tts`, `tesseract`, OCR models, storage, fonts (`Noto Sans Devanagari`
   and `DejaVu Sans`), and binaries.

## Already using 4.7 / 4.8 / either floating patch?
Install this complete project over (or beside) your backed-up project. No
standalone patch is required. All previous floating changes are in `main.js`.
Re-run the included installer so the matching helpers (including `studio.py --ocr`
and `fontconfig-utils`) are installed. Do not run two InfoReel AutoJs6 engines
at the same time. Use Studio > Resume / manage pending to continue an existing saved job.

## Rollback
Stop the script, restore your backup project folder, re-run that version's
Termux installer, then Run its `main.js`. Do not delete NewsReel job data.

## Desktop development and validation
Source modules live in `src/`. Run `python build.py` to regenerate `main.js`.
On Linux/desktop with Python 3, Node.js, FFmpeg/FFprobe, H.264, libass, and Tesseract:
`python tests/run_all.py`. No Android account or online provider is needed
for those tests. Real-device acceptance is separate (`ACCEPTANCE_CHECKLIST.md`).
