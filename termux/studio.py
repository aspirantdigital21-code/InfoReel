"""Local Termux round-trip diagnostics, atomic OCR, and private backups."""
import json, os, shutil, subprocess, sys, time, zipfile
from pathlib import Path


def cmd(*args):
    try:
        p = subprocess.run(args, capture_output=True, text=True, timeout=8)
        return ((p.stdout or p.stderr).splitlines() or ["NO MATCH / NO OUTPUT"])[0][:240] if p.returncode == 0 else "ERROR (" + str(p.returncode) + ")"
    except Exception as e:
        return "UNAVAILABLE: " + type(e).__name__


def ocr_models_status():
    tess_dir = Path.home() / ".newsreel" / "tessdata"
    missing = [lang for lang in ("hin", "eng") if not (tess_dir / f"{lang}.traineddata").is_file() or (tess_dir / f"{lang}.traineddata").stat().st_size == 0]
    if not missing:
        return "OK (hin, eng)"
    return "MISSING: " + ", ".join(missing)


def health(root):
    hi_match = cmd("fc-match", "Noto Sans Devanagari")
    hi_list = cmd("fc-list", ":lang=hi", "family")
    if hi_list.startswith(("UNAVAILABLE", "ERROR", "NO MATCH")):
        hi_font = hi_list
    else:
        hi_font = hi_match
    info = {
        "Python": sys.version.split()[0],
        "FFmpeg": cmd("ffmpeg", "-version"),
        "FFprobe": cmd("ffprobe", "-version"),
        "yt-dlp": cmd("yt-dlp", "--version"),
        "edge-tts": cmd(sys.executable, "-c", "import edge_tts; import importlib.metadata as m; print(m.version('edge-tts'))"),
        "Tesseract": cmd("tesseract", "--version"),
        "OCR models": ocr_models_status(),
        "Hindi font": hi_font,
        "Hindi fonts (hi)": hi_list,
        "English font": cmd("fc-match", "DejaVu Sans"),
        "Termux service": "OK (Python round trip)",
    }
    try:
        probe = root / ".health_probe"
        probe.write_text("test", encoding="utf-8")
        probe.unlink()
        free_gib = shutil.disk_usage(root).free / 2**30
        msg = "read/write OK; %.1f GiB free" % free_gib
        if free_gib < 2.0:
            msg += " (LOW SPACE)"
        info["Storage"] = msg
    except OSError:
        info["Storage"] = "ERROR: write or disk check failed"
    return info


def run_ocr(img_path, out_base, lang="hin+eng", psm="6", fmt="txt"):
    img = Path(img_path)
    if not img.is_file():
        raise FileNotFoundError(f"OCR input missing: {img}")
    tess_dir = Path.home() / ".newsreel" / "tessdata"
    args = ["tesseract", str(img), str(out_base), "-l", str(lang), "--psm", str(psm)]
    if tess_dir.is_dir():
        args.extend(["--tessdata-dir", str(tess_dir)])
    if fmt == "tsv":
        args.append("tsv")
    proc = subprocess.run(args, capture_output=True, text=True, timeout=60)
    ext = ".tsv" if fmt == "tsv" else ".txt"
    out_file = Path(str(out_base) + ext)
    if proc.returncode != 0 or not out_file.is_file():
        detail = (proc.stderr or proc.stdout or "tesseract failed")[-240:]
        raise RuntimeError(detail)
    return {"status": "OK", "output": str(out_file), "bytes": out_file.stat().st_size}


def backup(root):
    folder = root / "backups"
    folder.mkdir(exist_ok=True)
    dest = folder / ("InfoReel_private_" + time.strftime("%Y%m%d_%H%M%S") + ".zip")
    temp = dest.with_suffix(".tmp")
    try:
        with zipfile.ZipFile(temp, "w", zipfile.ZIP_DEFLATED, allowZip64=True) as z:
            for d in root.iterdir():
                if not d.is_dir() or d.name == "backups":
                    continue
                if d.name != "assets" and ((d / "final.mp4").exists() or (d / "discarded").exists() or not any((d / n).exists() for n in ("job_settings.json", "plan.json", "article.txt"))):
                    continue
                for f in d.rglob("*"):
                    if f.is_file() and not f.is_symlink() and not f.name.endswith((".tmp", ".part")):
                        z.write(f, f.relative_to(root))
        temp.replace(dest)
        return {"status": "OK", "path": str(dest), "bytes": dest.stat().st_size}
    finally:
        temp.unlink(missing_ok=True)


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "--ocr":
        img_path, out_base, out = sys.argv[2], sys.argv[3], Path(sys.argv[4])
        lang = sys.argv[5] if len(sys.argv) > 5 else "hin+eng"
        psm = sys.argv[6] if len(sys.argv) > 6 else "6"
        fmt = sys.argv[7] if len(sys.argv) > 7 else "txt"
        try:
            result = run_ocr(img_path, out_base, lang, psm, fmt)
        except Exception as e:
            result = {"status": "ERROR", "error": str(e)}
    else:
        root, out = Path(sys.argv[2]), Path(sys.argv[3])
        try:
            result = health(root) if mode == "--health" else backup(root) if mode == "--backup" else {"status": "ERROR", "error": "Unknown command"}
        except Exception as e:
            result = {"status": "ERROR", "error": str(e)}
    tmp = out.with_suffix(".tmp")
    tmp.write_text(json.dumps(result), encoding="utf-8")
    tmp.replace(out)
