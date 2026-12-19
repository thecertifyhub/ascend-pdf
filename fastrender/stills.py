"""python stills.py <in.json> <out.json>: live (left) and test (right) at the given times, as small JPEGs (base64)."""
import base64, json, os, subprocess, sys, tempfile
import film
if __name__ == "__main__":
    film.ffmpeg_on_path()
    a = json.load(open(sys.argv[1]))
    w = tempfile.mkdtemp()
    out = []
    for t in a["times"]:
        p = os.path.join(w, f"s{t}.jpg")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", f"{t:.3f}", "-i", a["live"], "-ss", f"{t:.3f}", "-i", a["test"],
                        "-filter_complex", "[0:v][1:v]hstack,scale=1600:-2", "-frames:v", "1", "-q:v", "4", p], check=True)
        out.append({"t": t, "jpg": base64.b64encode(open(p, "rb").read()).decode()})
    json.dump({"stills": out}, open(sys.argv[2], "w"))
