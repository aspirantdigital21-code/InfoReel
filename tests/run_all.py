#!/usr/bin/env python3
import subprocess,sys
from pathlib import Path
root=Path(__file__).resolve().parent
for name in ["test_metadata_contract.py","test_auto_timing.py","test_ref_layout.py","test_ffmpeg_ref.py","test_integration_render.py","test_reference.js","test_studio.py","test_photo_image_fixes.js","test_floating.js","test_image_frame.py","test_stability_fixes.py","test_stability_fixes.js","test_full_render.py"]:
    print("\n===",name,"===",flush=True)
    subprocess.run(["node" if name.endswith(".js") else sys.executable,str(root/name)],check=True)
print("ALL SUITES PASSED")
