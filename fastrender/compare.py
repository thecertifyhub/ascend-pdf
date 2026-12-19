"""python compare.py <in.json> <out.json>: the live video against the test video, frame by frame and sound."""
import json, os, re, subprocess, sys, tempfile, requests
import film

def dl(url, p):
    with requests.get(url, stream=True, timeout=600) as r:
        r.raise_for_status()
        with open(p, "wb") as f:
            for c in r.iter_content(1 << 20):
                f.write(c)

def probe(p):
    r = subprocess.run(["ffmpeg", "-i", p], capture_output=True, text=True).stderr
    d = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r)
    return {"duration": round(int(d[1]) * 3600 + int(d[2]) * 60 + float(d[3]), 3) if d else None,
            "streams": [l.strip()[:160] for l in r.splitlines() if "Stream #" in l]}

if __name__ == "__main__":
    film.ffmpeg_on_path()
    a = json.load(open(sys.argv[1]))
    w = tempfile.mkdtemp()
    A, B = os.path.join(w, "live.mp4"), os.path.join(w, "test.mp4")
    dl(a["live"], A); dl(a["test"], B)
    out = {"live": probe(A), "test": probe(B), "live_bytes": os.path.getsize(A), "test_bytes": os.path.getsize(B)}
    # per-frame PSNR (decoded pictures); 99+ dB or "inf" = identical, above ~45 dB = no visible difference
    log = os.path.join(w, "psnr.log")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-i", A, "-i", B, "-lavfi", f"[0:v][1:v]psnr=stats_file={log}", "-f", "null", "-"], check=True)
    vals = []
    for l in open(log):
        m = re.search(r"n:(\d+) .*psnr_avg:(\S+)", l)
        if m:
            v = m[2]
            vals.append((int(m[1]), 1000.0 if v == "inf" else float(v)))
    lows = sorted(vals, key=lambda x: x[1])[:15]
    out["frames_compared"] = len(vals)
    out["frames_identical"] = sum(1 for _, v in vals if v >= 999)
    out["frames_below_45db"] = sum(1 for _, v in vals if v < 45)
    out["frames_below_40db"] = sum(1 for _, v in vals if v < 40)
    segs, cur = [], None
    for n, v in vals:
        if v < 40:
            if cur and n - cur[1] <= 15:
                cur[1] = n; cur[2] = min(cur[2], v)
            else:
                cur = [n, n, v]; segs.append(cur)
    out["low_segments"] = [{"from_s": round((a - 1) / 30, 2), "to_s": round((b - 1) / 30, 2), "min_db": m} for a, b, m in segs]
    out["worst"] = [{"frame": n, "t": round((n - 1) / 30, 2), "db": v} for n, v in lows]
    # sound: decoded audio difference
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", A, "-i", B, "-filter_complex",
                        "[0:a][1:a]amerge=inputs=2,pan=stereo|c0=c0-c2|c1=c1-c3,volumedetect", "-f", "null", "-"],
                       capture_output=True, text=True)
    out["audio_diff"] = [l.split("] ")[-1] for l in r.stderr.splitlines() if "volume" in l]
    # stills of the worst frames, side by side, for a look
    shots = []
    for x in out["worst"][:3]:
        p = os.path.join(w, f"cmp_{x['frame']}.jpg")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", f"{x['t']:.3f}", "-i", A, "-ss", f"{x['t']:.3f}", "-i", B,
                        "-filter_complex", "[0:v][1:v]hstack,scale=1920:-2", "-frames:v", "1", "-q:v", "3", p], check=True)
        if a.get("still_slots"):
            slot = a["still_slots"].pop(0)
            requests.put(slot["url"], data=open(p, "rb").read(), headers={"Content-Type": "image/jpeg", "x-upsert": "true"}, timeout=120)
            shots.append(slot["path"])
    out["stills"] = shots
    json.dump(out, open(sys.argv[2], "w"))
