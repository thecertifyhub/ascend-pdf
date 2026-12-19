"""python prod.py <in.json> <out.json>: build one approved v2 roadmap (production, Dec 19, 2026).

Same steps as roadmap_job._run_v2 on ascend-pdf: get the job (roadmap_build_job), film the video (in parallel here),
save the PDF and thumbnail (roadmap-export upload slots + roadmap_build_done), upload the video (video_slot, video_done).
The engine module is not imported (it needs WeasyPrint); its two calls are copied below unchanged.
"""
import json, os, re, sys, time, unicodedata
import requests
import film

SUPABASE_URL = os.environ.get("SUPABASE_URL", "https://jbncsigalbtfwkxpgwso.supabase.co")
ANON = ("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpibmNzaWdhbGJ0ZndreHBnd3NvIiwicm9sZSI6ImFub24i"
        "LCJpYXQiOjE3NzcyMDUxODcsImV4cCI6MjA5Mjc4MTE4N30.KML-1uKz7J0YYy0Z3Y8VHZhcrPRd9AR8PqdqbUaP9LY")   # public anon key (as engine.py)
SECRET = os.environ.get("ENGINE_SECRET", "")
TYPES = {"pdf": "application/pdf", "poster": "image/jpeg"}
EXT = {"poster": "jpg"}


def rpc(fn, **params):
    r = requests.post(f"{SUPABASE_URL}/rest/v1/rpc/{fn}", json=params, timeout=120,
                      headers={"apikey": ANON, "Authorization": f"Bearer {ANON}", "Content-Type": "application/json"})
    if r.status_code >= 300:
        raise RuntimeError(f"Supabase {fn} {r.status_code}: {r.text[:300]}")
    return r.json() if r.text else None


def _filename(req, kind):
    name = unicodedata.normalize("NFKD", f"{req.get('first_name', '')} {req.get('last_name', '')}").encode("ascii", "ignore").decode()
    base = re.sub(r"[^A-Za-z0-9]+", "_", name.title()).strip("_")
    return f"Ascend_Roadmap_{base}.{EXT.get(kind, kind)}"


def _url(u):
    return u if not u.startswith("/") else SUPABASE_URL + "/storage/v1" + u


def save(req_id, req, blobs, meta):
    files = [{"kind": k, "filename": _filename(req, k)} for k in blobs]
    r = requests.post(f"{SUPABASE_URL}/functions/v1/roadmap-export", timeout=60,
                      json={"action": "upload", "request_id": req_id, "secret": SECRET, "files": files})
    r.raise_for_status()
    slots, done = r.json(), []
    for f in files:
        slot = slots.get(f["kind"]) or {}
        if not slot.get("signed_url"):
            raise RuntimeError(f"upload slot {f['kind']}: {slot.get('error')}")
        u = requests.put(_url(slot["signed_url"]), data=blobs[f["kind"]], timeout=300,
                         headers={"Content-Type": TYPES[f["kind"]], "x-upsert": "true"})
        if u.status_code >= 300:
            raise RuntimeError(f"upload {f['kind']} {u.status_code}: {u.text[:300]}")
        done.append(dict(f, path=slot["path"], size=len(blobs[f["kind"]])))
    rpc("roadmap_build_done", p_secret=SECRET, p_id=req_id, p_meta=meta, p_files=done)


if __name__ == "__main__":
    a = json.load(open(sys.argv[1]))
    req_id = a["req_id"]
    if not SECRET:
        raise RuntimeError("ENGINE_SECRET is not set on the workflow")
    job = rpc("roadmap_build_job", p_secret=SECRET, p_id=req_id)
    if not job:
        json.dump({"skipped": "not in a buildable status"}, open(sys.argv[2], "w"))
        sys.exit(0)
    if (job.get("request") or {}).get("video_style") != "v2" or job.get("live"):
        raise RuntimeError("not a v2 video roadmap")
    t0, log = time.time(), []
    out = film.render(job, a.get("workers", 8), 3, log)
    meta = {"style": "v2", "seconds": round(out["seconds"]), "scenes": out["scenes"], "render_s": round(time.time() - t0),
            "renderer": "workflow", "timing": {k: v for k, v in out["timing"].items() if k != "pieces"}, "log": log}
    save(req_id, job["request"], {"pdf": out["pdf"], "poster": out["poster"]}, meta)
    r = requests.post(f"{SUPABASE_URL}/functions/v1/roadmap-export", timeout=60,
                      json={"action": "video_slot", "request_id": req_id, "secret": SECRET})
    r.raise_for_status()
    slot = r.json()
    u = requests.put(_url(slot["signed_url"]), data=out["mp4"], timeout=900, headers={"Content-Type": "video/mp4", "x-upsert": "true"})
    if u.status_code >= 300:
        raise RuntimeError(f"video upload {u.status_code}: {u.text[:300]}")
    d = requests.post(f"{SUPABASE_URL}/functions/v1/roadmap-export", timeout=60,
                      json={"action": "video_done", "request_id": req_id, "secret": SECRET, "path": slot["path"]})
    d.raise_for_status()
    json.dump({"ok": True, "render_s": meta["render_s"], "total_s": round(time.time() - t0), "mp4_bytes": len(out["mp4"]),
               "timing": meta["timing"]}, open(sys.argv[2], "w"))
