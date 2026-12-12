"""Roadmap video v2: film the page made by roadmap_v2.build, lay the narration under it, print the PDF and the thumbnail.

Frames: Chromium (Playwright) steps the page clock, one JPEG per frame. A frame is filmed again only when something moves:
the animated background is quantized to 10 steps a second, and frames where nothing else moves reuse the last picture.
Audio: every slide clip is slowed to its tempo, padded to its exact length and placed at its start; the closing sting
plays under the logo. Encoding: libx264 at 30 fps, AAC.
"""
import base64, io, json, math, os, subprocess, tempfile
import requests
from cryptography.fernet import Fernet
import roadmap_v2

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 30
STING = os.path.join(HERE, "tools", "closing", "closing.mp3")
LOGO = os.path.join(HERE, "tools", "closing", "logo.png")


def assets():
    """Alumni photos and product screenshots: kept encrypted in the repository (v2/assets.enc, key V2_ASSETS_KEY)."""
    key = os.environ.get("V2_ASSETS_KEY")
    with open(os.path.join(HERE, "v2", "assets.enc"), "rb") as f:
        A = json.loads(Fernet(key.encode()).decrypt(f.read()))
    out = {k: "data:image/jpeg;base64," + v for k, v in A.items()}
    out["logo"] = "data:image/png;base64," + base64.b64encode(open(LOGO, "rb").read()).decode()
    return out


def narration(tl, outro_a, total, work, log):
    """One AAC track: the clips at their starts, the sting at the outro."""
    inputs, parts = [], []
    for n, (s, x) in enumerate(sorted(tl.slides.items(), key=lambda kv: kv[1]["start"])):
        if x.get("url"):
            p = os.path.join(work, f"c{s}.mp3")
            with open(p, "wb") as f:
                f.write(requests.get(x["url"], timeout=120).content)
            inputs += ["-i", p]
        else:   # local tests: silence of the clip's length
            inputs += ["-f", "lavfi", "-t", f"{x['dur'] * x['tempo']:.3f}", "-i", "anullsrc=r=44100:cl=stereo"]
        ms = round(x["start"] * 1000)
        parts.append(f"[{n}:a]aresample=44100,atempo={x['tempo']},apad,atrim=0:{x['dur']:.3f},adelay={ms}|{ms}[a{n}]")
    k = len(parts)
    inputs += ["-i", STING]
    ms = round((outro_a + 0.2) * 1000)
    parts.append(f"[{k}:a]aresample=44100,adelay={ms}|{ms}[a{k}]")
    mix = "".join(f"[a{i}]" for i in range(k + 1)) + f"amix=inputs={k + 1}:normalize=0:dropout_transition=0,apad,atrim=0:{total:.3f}[out]"
    out = os.path.join(work, "narration.m4a")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", ";".join(parts) + ";" + mix,
                    "-map", "[out]", "-ac", "2", "-c:a", "aac", "-b:a", "160k", out], check=True)
    log.append({"step": "audio", "clips": k})
    return out


def render(job, manifest, log=None, work=None):
    """-> {"mp4": bytes, "pdf": bytes, "poster": bytes, "seconds": float}"""
    from playwright.sync_api import sync_playwright
    from pypdf import PdfReader, PdfWriter
    log = log if log is not None else []
    A = assets()
    page_html, scenes, total, tl, outro_a = roadmap_v2.build(job, manifest, A)
    work = work or tempfile.mkdtemp(prefix="rv2_")
    html_path = os.path.join(work, "index.html")
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(page_html.replace("url(fonts/", "url(file://" + os.path.join(HERE, "v2", "fonts") + "/"))
    audio = narration(tl, outro_a, total, work, log)
    video = os.path.join(work, "video.mp4")
    pdf_pages, poster = [], None
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None, args=["--allow-file-access-from-files", "--disable-gpu", "--no-sandbox"])
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        pg.goto("file://" + html_path)
        pg.wait_for_timeout(800)
        iv = pg.evaluate("busy()")
        iv.sort()
        def busy(T):
            for a, z in iv:
                if a - 1 / FPS <= T <= z + 1 / FPS:
                    return True
            return False
        nf = math.ceil(total * FPS)
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                               "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
                               "-pix_fmt", "yuv420p", "-r", str(FPS), "-c:a", "copy", "-t", f"{nf / FPS:.3f}", "-movflags", "+faststart", video],
                              stdin=subprocess.PIPE)
        last, lastsig, shots = None, None, 0
        for fi in range(nf):
            T = fi / FPS
            TB = math.floor(T * 10) / 10
            sig = None if busy(T) else TB
            if sig is None or sig != lastsig or last is None:
                pg.evaluate(f"seek({T:.4f},{TB:.1f})")
                last = pg.screenshot(type="jpeg", quality=88)
                shots += 1
            lastsig = sig
            ff.stdin.write(last)
        ff.stdin.close()
        if ff.wait() != 0:
            raise RuntimeError("ffmpeg failed")
        log.append({"step": "video", "frames": nf, "shots": shots, "seconds": round(total, 1)})
        # PDF: each scene in its final state (vector, text selectable), and the thumbnail
        pg.add_style_tag(content="@page{size:1920px 1080px;margin:0}")
        for i in range(len(scenes)):
            pg.evaluate(f"finalState({i})")
            pg.wait_for_timeout(50)
            if i == 0:
                poster = pg.screenshot(type="jpeg", quality=88)
            pdf_pages.append(pg.pdf(width="1920px", height="1080px", print_background=True, page_ranges="1"))
        b.close()
    w = PdfWriter()
    for pdfb in pdf_pages:
        r = PdfReader(io.BytesIO(pdfb))
        w.add_page(r.pages[0])
    buf = io.BytesIO()
    w.write(buf)
    with open(video, "rb") as f:
        mp4 = f.read()
    return {"mp4": mp4, "pdf": buf.getvalue(), "poster": poster, "seconds": total, "scenes": len(scenes)}
