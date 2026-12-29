# InfoReel 4.8 — User guide

## Create
1. Open a source article/photo, or prepare a topic/link.
2. Tap the floating REEL badge and select article, photo, topic, link or resume.
3. Review duration, AI provider, image mode, voice, reference mode and Provider window.
   **Automatic native floating** is the default; choose Normal/full screen if desired.
4. Photo input: Screen, gallery or file path, then provider analysis, offline OCR
   or manual description; approve the source.
5. Reference (unless Off): Auto suggests available candidates; Manual allows
   URL/gallery/path. Review the processed preview, trim, crop, panel size,
   Fit/Fill and blur, and explicitly approve or skip. Cancel preserves pending work.
6. Review script; generate voiceover, approve narration-based timing; if footage
   overflows choose a permitted adjustment or skip explicitly.
7. Review each image (including fallback labels or original/generated framing),
   play narration, edit the line/prompt, regenerate the selected image or replace
   with a gallery file. Editing can invalidate related assets.
8. Approve, render, then use Play, Share, Cover, Copy Caption or Open Folder.

## Floating Gemini / ChatGPT
- InfoReel attempts to start the chosen app as a native floating window and
  reuses a visible existing floating window without unnecessarily relaunching.
- You may make it small while content remains visible. The compact detector
  and download actions use the provider's own window bounds. The badge moves
  away on overlap; taps use verified provider UI wherever possible.
- If a visible image's download control is not exposed, InfoReel tries its
  image menu, viewer and local menu OCR. OCR is not the output image: only the
  downloaded image file is used.
- A fully collapsed OS-managed thumbnail may not expose touchable controls.
  Restoration/normal fallback may be needed; keeping truly hidden content
  interactive is not guaranteed. Direct concurrent interaction with an app
  or keyboard can compete with automation.
- If the OEM cannot launch floating mode, the session can continue normally.

## Studio — long-press REEL badge when idle
Create, Resume/manage pending, Reference settings, AI provider, Image source,
Voice, Branding and captions, Edit script, Regenerate selected assets,
Completed reels, Diagnostics and logs, Backup and cleanup, Discard pending,
Close toolbar.

Long-press while busy or double-press Volume Down to request a checkpoint
pause. Termux may finish its active command first. An external reference
preview has a floating Return control. User data stays in
`/sdcard/Movies/NewsReel/`. Keep backups private.
