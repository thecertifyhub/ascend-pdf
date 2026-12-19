"""Run outside the Workflows event loop: python runner.py <in.json> <out.json>."""
import json, sys, time, requests
import film

def put(url, data, ctype):
    r = requests.put(url, data=data, timeout=900, headers={"Content-Type": ctype, "x-upsert": "true"})
    if r.status_code >= 300:
        raise RuntimeError(f"upload {r.status_code}: {r.text[:300]}")

if __name__ == "__main__":
    a = json.load(open(sys.argv[1]))
    if not a.get("job"):
        a["job"] = requests.get(a["job_url"], timeout=60).json()
    out = film.render(a["job"], a["workers"], a.get("pieces_per_worker", 3))
    tu = time.time()
    s = a["slots"]
    put(s["test.mp4"]["url"], out["mp4"], "video/mp4")
    put(s["test.pdf"]["url"], out["pdf"], "application/pdf")
    put(s["test.jpg"]["url"], out["poster"], "image/jpeg")
    t = out["timing"]
    t["upload_s"] = round(time.time() - tu, 1)
    json.dump({"timing": t, "seconds": out["seconds"], "scenes": out["scenes"], "mp4_bytes": len(out["mp4"]),
               "pdf_bytes": len(out["pdf"]), "paths": {k: v["path"] for k, v in s.items() if isinstance(v, dict)}}, open(sys.argv[2], "w"))
