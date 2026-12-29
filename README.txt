InfoReel 4.8 FINAL — All-in-One
================================
AutoJs6 + Termux | Android | 1080x1920 reels, 25 FPS

Includes the complete 4.7 image/photo fixes, the native floating-window
controller, and the compact-window image download fix. No extra patch required.

START HERE
1. Stop your old AutoJs6 script and back up your existing project.
2. Extract the InfoReel folder to your Scripts location.
3. Follow INSTALL.md to install/update Termux helpers.
4. Open the included main.js in AutoJs6 and Run.
5. New reel > Provider window > Automatic native floating (default).

FILES
main.js             Ready-to-run AutoJs6 script
project.json        AutoJs6 project metadata (version 4.8)
src/ + build.py     Modular editable source; python build.py rebuilds main.js
termux/             Existing installer and renderer/helpers
tests/              Desktop regression and real final-MP4 integration tests
verification/       Release test log and historical verification
docs/history/       Previous changelogs, fix matrices and documentation
INSTALL.md          Installation, upgrade, rollback
USER_GUIDE.md       Workflow and compact floating controls
CHANGELOG.md        Integrated fixes at a glance
KNOWN_LIMITATIONS.md  Device-dependent behavior
ACCEPTANCE_CHECKLIST.md  Real-phone acceptance checklist
TESTING_REPORT.md   Current validation status

IMPORTANT: Your actual HyperOS/AutoJs6 UI and cloud providers need phone testing.
A visible compact window is intended to work; a fully collapsed thumbnail with
no interactive content may need restoring. No root or Shizuku is required by
the implemented accessibility path. No jobs, credentials, or private assets are
included in this release.
