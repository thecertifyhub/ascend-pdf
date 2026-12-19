"""Test only (Dec 19, 2026): the same filming as roadmap_v2_render.render, split across several Chromium processes.

Every frame is drawn from the page clock (seek(T)), so a piece filmed on its own gives the same pictures as the
single pass. The pieces are encoded with the production settings and joined without re-encoding, then the
narration is laid under them exactly as in production.
"""
import io, math, os, subprocess, sys, tempfile, time, threading
import multiprocessing as mp

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
FPS = 30
_pg = None


def ffmpeg_on_path():
    """Production calls "ffmpeg" by name; here it comes from imageio-ffmpeg (static build with libx264 and aac)."""
    import imageio_ffmpeg
    exe = imageio_ffmpeg.get_ffmpeg_exe()
    d = os.path.join(tempfile.gettempdir(), "ffbin")
    os.makedirs(d, exist_ok=True)
    link = os.path.join(d, "ffmpeg")
    if not os.path.exists(link):
        os.symlink(exe, link)
    os.environ["PATH"] = d + os.pathsep + os.environ.get("PATH", "")


def _open(html_path):
    from playwright.sync_api import sync_playwright
    p = sync_playwright().start()
    b = p.chromium.launch(args=["--allow-file-access-from-files", "--disable-gpu", "--no-sandbox"])
    pg = b.new_page(viewport={"width": 1920, "height": 1080})
    pg.goto("file://" + html_path)
    pg.wait_for_timeout(800)
    return pg


def _init(html_path):
    global _pg
    ffmpeg_on_path()
    _pg = _open(html_path)


def _busy_fn(iv):
    def busy(T):
        for a, z in iv:
            if a - 1 / FPS <= T <= z + 1 / FPS:
                return True
        return False
    return busy


def film_piece(a):
    """Frames f0..f1-1 -> one H.264 file, same encoder settings as production."""
    f0, f1, iv, out = a
    busy = _busy_fn(iv)
    t = time.time()
    tmp = out + ".part.mp4"
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                           "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                           # same colour tags as the live server's ffmpeg writes (tv range, bt470bg)
                           "-color_range", "tv", "-colorspace", "bt470bg", "-r", str(FPS), tmp],
                          stdin=subprocess.PIPE)
    last, lastsig, shots = None, None, 0
    for fi in range(f0, f1):
        T = fi / FPS
        TB = math.floor(T * 10) / 10
        sig = None if busy(T) else TB
        if sig is None or sig != lastsig or last is None:
            _pg.evaluate(f"seek({T:.4f},{TB:.1f})")
            last = _pg.screenshot(type="jpeg", quality=88)
            shots += 1
        lastsig = sig
        ff.stdin.write(last)
    ff.stdin.close()
    if ff.wait() != 0:
        raise RuntimeError(f"ffmpeg failed on piece {f0}-{f1}")
    os.rename(tmp, out)
    return {"f0": f0, "f1": f1, "shots": shots, "s": round(time.time() - t, 1)}


def split(nf, iv, pieces):
    """Cut the frames into pieces of about equal work: a frame that needs a new screenshot costs 1, a reused one 0.05."""
    busy = _busy_fn(iv)
    cost, lastsig = [], None
    for fi in range(nf):
        T = fi / FPS
        TB = math.floor(T * 10) / 10
        sig = None if busy(T) else TB
        cost.append(1.0 if (sig is None or sig != lastsig) else 0.05)
        lastsig = sig
    total = sum(cost)
    cuts, acc, k = [0], 0.0, 1
    for fi, c in enumerate(cost):
        acc += c
        if k < pieces and acc >= total * k / pieces:
            cuts.append(fi + 1)
            k += 1
    cuts.append(nf)
    cuts = sorted(set(cuts))
    return [(cuts[i], cuts[i + 1]) for i in range(len(cuts) - 1)]


def render(job, workers, pieces_per_worker=3, log=None):
    """-> {"mp4", "pdf", "poster", "seconds", "scenes", "timing"}"""
    import roadmap_v2, roadmap_v2_render as R
    from pypdf import PdfReader, PdfWriter
    ffmpeg_on_path()
    log = log if log is not None else []
    t0 = time.time()
    A = R.assets()
    page_html, scenes, total, tl, outro_a = roadmap_v2.build(job, job.get("voice") or [], A)
    work = tempfile.mkdtemp(prefix="fr_")
    html_path = os.path.join(work, "index.html")
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(page_html.replace("url(fonts/", "url(file://" + os.path.join(ROOT, "v2", "fonts") + "/"))
    timing = {"build_s": round(time.time() - t0, 1)}

    # narration in the background (downloads + mix), same function as production
    audio = {}
    def mk_audio():
        ta = time.time()
        audio["path"] = R.narration(tl, outro_a, total, work, log)
        timing["audio_s"] = round(time.time() - ta, 1)
    th = threading.Thread(target=mk_audio)
    th.start()

    pg = _open(html_path)
    iv = sorted(pg.evaluate("busy()"))
    nf = math.ceil(total * FPS)
    ranges = split(nf, iv, workers * pieces_per_worker)
    tf = time.time()
    ctx = mp.get_context("spawn")
    pool = ctx.Pool(workers, initializer=_init, initargs=(html_path,))
    jobs = [(a, z, iv, os.path.join(work, f"p{i:03d}.mp4")) for i, (a, z) in enumerate(ranges)]
    res = pool.map_async(film_piece, jobs, chunksize=1)

    # PDF pages and the thumbnail meanwhile, on the main page (production does this after filming, same calls)
    tp = time.time()
    pg.add_style_tag(content="@page{size:1920px 1080px;margin:0}")
    pdf_pages, poster = [], None
    for i in range(len(scenes)):
        pg.evaluate(f"finalState({i})")
        pg.wait_for_timeout(50)
        if i == 0:
            poster = pg.screenshot(type="jpeg", quality=88)
        pdf_pages.append(pg.pdf(width="1920px", height="1080px", print_background=True, page_ranges="1"))
    timing["pdf_s"] = round(time.time() - tp, 1)

    parts = res.get()
    pool.close(); pool.join()
    timing["film_s"] = round(time.time() - tf, 1)
    th.join()

    # join the pieces (no re-encode) and lay the narration under them, as production does in one pass
    tj = time.time()
    lst = os.path.join(work, "list.txt")
    with open(lst, "w") as f:
        for j in jobs:
            f.write(f"file '{j[3]}'\n")
    video = os.path.join(work, "video.mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst, "-i", audio["path"],
                    "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "copy", "-t", f"{nf / FPS:.3f}",
                    "-movflags", "+faststart", video], check=True)
    timing["join_s"] = round(time.time() - tj, 1)
    w = PdfWriter()
    for pdfb in pdf_pages:
        w.add_page(PdfReader(io.BytesIO(pdfb)).pages[0])
    buf = io.BytesIO()
    w.write(buf)
    timing["total_s"] = round(time.time() - t0, 1)
    timing["frames"] = nf
    timing["shots"] = sum(p["shots"] for p in parts)
    timing["pieces"] = parts
    with open(video, "rb") as f:
        mp4 = f.read()
    return {"mp4": mp4, "pdf": buf.getvalue(), "poster": poster, "seconds": total, "scenes": len(scenes), "timing": timing}
