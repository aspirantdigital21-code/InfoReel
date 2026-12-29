# InfoReel 4.8 Final — cumulative release

## 4.8.1: Stability fixes & CI verification
- **Scene editing (`src/pipeline.js`):** Editing a visual prompt or search query on a dual-slot scene (`sXX` + `sXXr`) now regenerates both slots instead of wiping the sibling image; added toast feedback for invalid narration (non-Devanagari) or too-short visual prompts, `.trim()` on `render.status`, and low-storage warnings before render/backup.
- **Atomic OCR & compact downloads (`src/capture.js`, `src/source.js`, `termux/studio.py`):** Added `studio.py --ocr` atomic status-file completion for menu, screen, and photo OCR; fixed hyphenated/extended download menu labels (`full-size`, `original`, `to device`, `to gallery`), centered OCR menu taps across the full phrase, dismissed open same-provider popup windows before fallback, moved Gemini framing hint before the receipt instruction, and allowed `analyzePhotoProvider()` to read scrolled/hidden provider nodes.
- **TTS, download & search hardening (`termux/tts.py`, `termux/ref_video.py`, `termux/imgsearch.py`):** Prevented stale `.words.json` on Edge CLI fallback and empty audio, sanitized `.tts.err` and status logs, handled non-MP4 `yt-dlp` container extensions with `--merge-output-format mp4` and cleanup, preserved `end_time: 0` cleanly, pruned >7-day image search cache files, and exempted App Store screenshots from aspect filtering.
- **Termux diagnostics & cleanup (`termux/install.sh`, `termux/studio.py`, `src/menu.js`, `src/reference.js`, `src/ui.js`):** Installed `fontconfig-utils` (resolving missing `fc-list`/`fc-match`/`fc-cache`), checked exact `Noto Sans Devanagari`, `tesseract`, OCR models, and `edge-tts` in Diagnostics, expanded `cleanOldTempFiles()` for `ref_raw_*`, `originals/`, and helper artifacts on completed reels, added confirmed cleanup for old/discarded unfinished folders, guarded `end_time: null` and overflow option 0 in reference timing, restricted on-screen URL scraping to non-launcher/non-provider apps, and removed duplicate `setBadge()` branches.
- **Minimal `termux/render.py` fixes (no rewrite):** Cached offline icon download failure with 4s timeout and atomic write, moved `brand_pill()` top offset from `56` to `76` (below `TOP_SAFE_ZONE = 70`), and added the missing space between `article.txt` and `facts` in `checked_stats()`.
- **Tests:** Added `tests/test_stability_fixes.py`, `tests/test_stability_fixes.js`, and updated `tests/test_floating.js`.

## 4.8: Both floating patches integrated
- Automatic native floating launch/reuse for the selected Gemini or ChatGPT app.
- Per-job Provider window: Automatic native floating or Normal/full screen.
- Scoped accessibility to the selected provider, with window-relative image detection.
- Compact visible windows are no longer rejected at the old 30% size cutoff.
- Direct download action, image-specific overflow menu, viewer download and local
  OCR menu fallback; keep the original downloaded full-resolution file.
- Includes same-provider popup windows, validates window geometry before taps,
  and checks other app/keyboard occlusion.
- Moves the RENDER/processing badge away from the compact window on overlap;
  hides it during coordinate actions when necessary.
- Actual minimized-thumbnail behavior remains OS-dependent; bounded restore and
  normal-window fallback are retained.
- Compact/floating regression suite included in tests/run_all.py.

## 4.7: Image and photo reliability
- Preserve generated originals and record provenance; configurable non-destructive
  Gemini edge framing (not a universal watermark erase).
- Bounded technical retries, distinct generic scene illustration, local editorial
  fallback if the provider cannot generate an image.
- Photo capture/gallery/path and provider/Offline OCR/manual analysis options;
  source approval required before script generation.
- Scene-level review/regeneration and original-image controls.

## 4.6 and earlier: complete correction set retained
- Auto/Manual/Off reference modes with explicit skip and safe cancel.
- Publisher metadata/body preserved; candidate title/source/duration/thumbnail
  when available, Show More and Retry; manual local/gallery/URL selection.
- Reference trim/crop/panel sizing, Fit/Fill, blur, preview and reset/replace.
- Narration-based placement with explicit overflow decisions; shared 25-FPS
  frame planner, reference recovery and incompatible asset-cache invalidation.
- Unified job settings, multiple pending jobs, script/visual/individual image/audio
  review, safe checkpoint pause, completed reel menu.
- Termux diagnostics and actual backup action, source and panel image credits.
- Existing CardFix effects, voice engines, image modes, branding, reference
  renderer, captions, cover and output layout retained.

Historical details: docs/history/. No new renderer or unrelated redesign.
