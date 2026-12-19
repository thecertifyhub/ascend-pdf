import json, os, platform, subprocess, sys, time
import film
film.ffmpeg_on_path()
from playwright.sync_api import sync_playwright
out = {"python": platform.python_version(), "os": platform.platform()}
t = time.time()
with sync_playwright() as p:
    b = p.chromium.launch(args=["--disable-gpu", "--no-sandbox"])
    pg = b.new_page(viewport={"width": 1920, "height": 1080})
    pg.set_content("<body style='margin:0;background:#245741;color:#fff;font:80px sans-serif'>Probe</body>")
    shot = pg.screenshot(type="jpeg", quality=88)
    out["chromium"] = b.version
    b.close()
r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", "30", "-c:v", "mjpeg", "-i", "-",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "/tmp/p.mp4"], input=shot * 1 and b"".join([shot] * 30), capture_output=True)
out["ffmpeg_rc"] = r.returncode
out["ffmpeg_err"] = r.stderr.decode()[-300:]
out["fc_list"] = subprocess.run("fc-list 2>/dev/null | wc -l", shell=True, capture_output=True, text=True).stdout.strip()
out["probe_s"] = round(time.time() - t, 2)
json.dump(out, open(sys.argv[2], "w"))
