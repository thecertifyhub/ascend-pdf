"""Test only (Dec 19, 2026): film the roadmap video in parallel pieces. Production (ascend-pdf) is not touched."""
import json, os, subprocess, sys, tempfile, time, platform
from render import Retry, TaskContext, Workflows

HERE = os.path.dirname(os.path.abspath(__file__))
app = Workflows(default_timeout=3600, default_retry=Retry(max_retries=0, wait_duration_ms=1000))


def _script(name, payload):
    """Run a helper in its own process (Playwright's sync API cannot run inside the SDK's event loop)."""
    d = tempfile.mkdtemp()
    i, o = os.path.join(d, "in.json"), os.path.join(d, "out.json")
    json.dump(payload, open(i, "w"))
    t = time.time()
    r = subprocess.run([sys.executable, os.path.join(HERE, name), i, o], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"{name} failed: {r.stderr[-3000:]}")
    out = json.load(open(o))
    out["wall_s"] = round(time.time() - t, 1)
    out["cpus"] = os.cpu_count()
    return out


@app.task(plan="4c-8g")
def probe(ctx: TaskContext) -> dict:
    return _script("probe_run.py", {})


@app.task(plan="4c-8g")
def film4(ctx: TaskContext, slots: dict) -> dict:
    return _script("runner.py", {"job_url": slots["job_url"], "slots": slots, "workers": 4})


@app.task(plan="8c-32g")
def film8(ctx: TaskContext, slots: dict) -> dict:
    return _script("runner.py", {"job_url": slots["job_url"], "slots": slots, "workers": 8})


@app.task(plan="4c-8g")
def compare(ctx: TaskContext, live: str, test: str, still_slots: list) -> dict:
    return _script("compare.py", {"live": live, "test": test, "still_slots": still_slots})



@app.task(plan="2c-4g")
def stills(ctx: TaskContext, live: str, test: str, times: list) -> dict:
    return _script("stills.py", {"live": live, "test": test, "times": times})



@app.task(plan="8c-32g", timeout_seconds=2400)
def build(ctx: TaskContext, req_id: str) -> dict:
    """Production: film and save one approved v2 roadmap (started by ascend-pdf, which falls back to its own render)."""
    return _script("prod.py", {"req_id": req_id, "workers": 8})


if __name__ == "__main__":
    app.start()
