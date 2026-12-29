# InfoReel 4.8 Final — cumulative release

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
