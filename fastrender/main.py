"""Test only (Dec 19, 2026): film the roadmap video in parallel pieces. Production (ascend-pdf) is not touched."""
import os, subprocess, time, platform
from render import TaskContext, Workflows

app = Workflows(default_timeout=1800)


def ffmpeg():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


@app.task(plan="4c-8g")
def probe(ctx: TaskContext) -> dict:
    """Can this machine run Chromium and ffmpeg? One screenshot, 30 encoded frames."""
    from playwright.sync_api import sync_playwright
    out = {"cpus": os.cpu_count(), "python": platform.python_version(), "os": platform.platform()}
    t = time.time()
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--disable-gpu", "--no-sandbox"])
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        pg.set_content("<body style='margin:0;background:#245741;color:#fff;font:80px sans-serif'>Probe</body>")
        shot = pg.screenshot(type="jpeg", quality=88)
        out["chromium"] = b.version
        b.close()
    out["shot_bytes"] = len(shot)
    ff = ffmpeg()
    r = subprocess.run([ff, "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", "30", "-c:v", "mjpeg", "-i", "-",
                        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "/tmp/p.mp4"],
                       input=shot * 1 if False else b"".join([shot] * 30), capture_output=True)
    out["ffmpeg_rc"] = r.returncode
    out["ffmpeg_err"] = r.stderr.decode()[-500:]
    out["mp4_bytes"] = os.path.getsize("/tmp/p.mp4") if r.returncode == 0 else 0
    out["fc_list"] = subprocess.run("fc-list | wc -l", shell=True, capture_output=True, text=True).stdout.strip()
    out["seconds"] = round(time.time() - t, 2)
    return out


if __name__ == "__main__":
    app.start()
