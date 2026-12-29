#!/usr/bin/env python3
"""Regression tests for InfoReel 4.8 stability fixes in Termux Python helpers."""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from unittest.mock import MagicMock, patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "termux"))


def check(cond, name):
    assert cond, name
    print("PASS", name)


def test_tts_fixes():
    import tts
    safe = tts.sanitize_err("HTTP 401 sk-live-secret Bearer abc999", {"sarvam_key": "sk-live-secret"})
    check("sk-live-secret" not in safe and "abc999" not in safe and "[REDACTED]" in safe, "tts sanitize_err redacts secrets")

    with tempfile.TemporaryDirectory() as td:
        d = Path(td)
        txt = d / "s01.tts.txt"
        txt.write_text("नमस्ते", encoding="utf-8")
        out_mp3 = d / "s01.mp3"
        stale_words = d / "s01.words.json"
        stale_words.write_text("[[0, 1]]", encoding="utf-8")

        def fake_cli(cmd, **kw):
            tmp = Path(cmd[cmd.index("--write-media") + 1])
            tmp.write_bytes(b"a" * 1500)
            return MagicMock(returncode=0)

        with patch.object(tts, "edge_words", side_effect=RuntimeError("old edge-tts")), patch("subprocess.run", side_effect=fake_cli):
            tts.run_edge(txt, out_mp3, {"edge_voice": "hi-IN-MadhurNeural", "voice_speed": 1.0})
        check(out_mp3.is_file() and not stale_words.exists(), "tts run_edge removes stale words.json on CLI fallback")

        def tiny_edge(tf, mp3, voice, rate, tmp):
            tmp.write_bytes(b"x" * 100)
            return [[0.0, 0.5]]

        with patch.object(tts, "edge_words", side_effect=tiny_edge):
            try:
                tts.run_edge(txt, d / "s02.mp3", {"edge_voice": "hi-IN-MadhurNeural", "voice_speed": 1.0})
                check(False, "tts rejects empty audio")
            except RuntimeError:
                check(not (d / "s02.words.json").exists(), "tts does not write words.json for empty audio")


def test_studio_fixes():
    import studio
    with tempfile.TemporaryDirectory() as td:
        d = Path(td)
        info = studio.health(d)
        for key in ("Tesseract", "OCR models", "edge-tts", "Hindi font", "English font", "Storage"):
            check(key in info, f"studio health includes {key}")

        img = d / "shot.png"
        img.write_bytes(b"png")
        base = d / "out"

        def fake_tess(args, **kw):
            Path(str(base) + ".txt").write_text("hello", encoding="utf-8")
            return MagicMock(returncode=0, stdout="", stderr="")

        with patch("subprocess.run", side_effect=fake_tess):
            res = studio.run_ocr(img, base, "eng", "11", "txt")
        check(res["status"] == "OK" and res["bytes"] == 5, "studio run_ocr returns atomic OK status")


def test_ref_video_webm_download():
    import ref_video
    with tempfile.TemporaryDirectory() as td:
        job = Path(td)

        def fake_run(cmd, **kw):
            if "--version" in cmd:
                return MagicMock(returncode=0)
            out_tmpl = cmd[cmd.index("-o") + 1]
            actual = Path(out_tmpl.replace("%(ext)s", "webm"))
            actual.write_bytes(b"v" * 2048)
            return MagicMock(returncode=0, stdout="", stderr="")

        with patch("subprocess.run", side_effect=fake_run), patch.object(
            ref_video, "ffprobe_info", return_value={"width": 640, "height": 360, "duration": 5.0, "rotation": 0}
        ):
            res = ref_video.download_reference(job, {"url": "https://example.test/video"})
        check(res["status"] == "OK" and res["local_path"].endswith(".webm") and Path(res["local_path"]).is_file(), "ref_video keeps downloaded webm extension")
        check(not list(job.glob("*.download.*")), "ref_video cleans temporary download files")


def test_render_tiny_fixes():
    import render
    with tempfile.TemporaryDirectory() as td:
        job = Path(td)
        (job / "article.txt").write_text(("a " * 110) + "year 2026", encoding="utf-8")
        (job / "plan.json").write_text(json.dumps({"facts": ["500 crore"]}), encoding="utf-8")
        stats = render.checked_stats(job, {"type": "data", "stats": [{"value": "500", "label": "amount"}]})
        check(stats == [("500", "AMOUNT")], "render checked_stats separates article and facts with space")

    pill = render.brand_pill("@test", 5.0, "&H0026D7FF&")
    m = re.search(r"\\pos\(\d+,(\d+)\)", pill)
    check(m is not None and int(m.group(1)) >= 70, "render brand_pill sits below top safe zone")

    with tempfile.TemporaryDirectory() as td:
        orig_dir, orig_flag = render.FONT_DIR, render._ICON_DOWNLOAD_FAILED
        render.FONT_DIR = Path(td)
        render._ICON_DOWNLOAD_FAILED = False
        try:
            with patch("urllib.request.urlopen", side_effect=OSError("offline")) as mock_open:
                check(render.material_glyph("warning") is None, "render material_glyph offline returns None")
                check(render.material_glyph("lock") is None, "render material_glyph cached failure returns None")
                check(mock_open.call_count == 1, "render material_glyph skips repeated offline retries")
        finally:
            render.FONT_DIR, render._ICON_DOWNLOAD_FAILED = orig_dir, orig_flag


def test_imgsearch_app_screenshot_aspect():
    import imgsearch
    with tempfile.TemporaryDirectory() as td:
        d = Path(td)
        out_jpg = d / "s01.jpg"
        used = d / "used.json"

        class Resp:
            def __enter__(self): return self
            def __exit__(self, *a): pass
            def read(self, n): return b"i" * 6000

        def fake_save(raw, dst, started, check_logo=True):
            dst.write_bytes(b"j" * 6000)

        with patch.object(imgsearch, "app_screens", return_value=[("https://example.test/p.png", "https://example.test/app", "App credit")]), \
             patch("urllib.request.urlopen", return_value=Resp()), \
             patch.object(imgsearch, "probe_image", return_value=(390, 844)), \
             patch.object(imgsearch, "clean_and_save", side_effect=fake_save):
            page = imgsearch.download_best("app", "", "product", out_jpg, used, app="TestApp", prefer="landscape")
        check(page == "https://example.test/app" and out_jpg.is_file(), "imgsearch accepts portrait app screenshot in landscape mode")


def test_install_sh():
    install_sh = ROOT / "termux" / "install.sh"
    res = subprocess.run(["bash", "-n", str(install_sh)], capture_output=True, text=True)
    check(res.returncode == 0, "install.sh passes bash -n syntax check")
    check("fontconfig-utils" in install_sh.read_text(encoding="utf-8"), "install.sh installs fontconfig-utils")


if __name__ == "__main__":
    test_tts_fixes()
    test_studio_fixes()
    test_ref_video_webm_download()
    test_render_tiny_fixes()
    test_imgsearch_app_screenshot_aspect()
    test_install_sh()
