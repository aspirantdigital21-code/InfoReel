# InfoReel 4.8 — real-device acceptance checklist (NOT yet run)

Check actual target AutoJs6 + Termux installation, not just desktop tests.
- [ ] Back up scripts and data. Install new helpers; Diagnostics reports actual command round trip, Python, FFmpeg, FFprobe, yt-dlp, free storage, Hindi/English fonts.
- [ ] New job settings: set each duration, ChatGPT/Gemini, image mode, each voice and Auto/Manual/Off; pending settings remain fixed after changing global defaults.
- [ ] Auto candidates list title, source, duration and thumbnails when present; exercise Show More and Retry. Manual mode only offers manual/gallery/path. Off never prompts for references.
- [ ] Cancel selection and try bad URL/path; stays pending; explicit Skip makes normal reel only.
- [ ] Select video in Android MediaStore gallery; if permissions prevent it use file path. Play external preview, return using floating return button.
- [ ] Trim/crop sliders, panel scale, Fit/Fill, blur strength, reset, replace. Approve only after reviewing preview.
- [ ] Narration anchor review after actual TTS; overflow requires explicit correction or skip. Try trim, alternate scene and adjusted placement, then approve.
- [ ] Remove processed clip, resume exact source/config; modify source dimensions and remove processed clip, verify new preview and affected image cache invalidation.
- [ ] Preview scene thumbnails, play per-scene voice, regenerate selected image, replace with gallery, edit prompt and Hindi line; resume invalidated assets.
- [ ] Long-press pill or double-volume-down during stage; stop at safe checkpoint. Keep pending or explicitly cancel while preserving files. Test multiple pending jobs.
- [ ] Export landscape/portrait/square reference source and normal reel. Inspect captions, CardFix visuals, watermark, sound and transitions.
- [ ] Completed reel: Play, Share, Cover, Copy Caption, Open Folder (file manager fallback copies folder). Check publisher/source and panel photo credits.
- [ ] Private backup ZIP contains assets and pending files; verify restore into separate location. Sanitized logs contain no API keys.

## Floating/compact and photo-specific device checks
- [ ] With Gemini and ChatGPT separately, test open/closed apps and native floating launch.
- [ ] Start a job with a visible compact window around one-quarter screen width.
      Confirm no unintended expansion, image detection, image overflow/download,
      and the pill does not block the window.
- [ ] Resize/move the window mid-generation; confirm the next action uses current bounds.
- [ ] Test accessibility download, overflow popup and local OCR menu fallback;
      confirm the saved file is the actual full-resolution provider download.
- [ ] Try a fully collapsed thumbnail; verify safe restore or documented fallback.
- [ ] Check generated-original framing and technical/refusal fallback, scene review,
      fresh and resumed photo input, gallery and provider/OCR/manual source approval.
