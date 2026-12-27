"""Ascend PDF converter: HTML in, PDF out, rendered with WeasyPrint.

POST /pdf   header  X-Api-Key: <PDF_API_KEY>
            body    JSON {"html": "<full html>", "filename": "Report.pdf"}
            returns application/pdf, plus check headers:
              X-Pages        number of pages
              X-Fonts        fonts embedded in the PDF
              X-Dashes       em/en dashes found in the HTML text (must be 0)
GET  /health  returns ok (used to wake the free server up)

POST /intake?key=<PDF_API_KEY>     Zoho Forms webhook (multipart with files). Stores the
                                   submission in Supabase and starts the report job.
POST /jobs/<id>/run                (X-Api-Key header or ?key=) re-runs a stored job.
"""
import os, re, hmac
from flask import Flask, request, Response, jsonify
from weasyprint import HTML

app = Flask(__name__)
API_KEY = os.environ.get("PDF_API_KEY", "")
SUPABASE_PDF_KEY = os.environ.get("SUPABASE_PDF_KEY", "")   # used by the Supabase function zoho-sign-draft
app.config["MAX_CONTENT_LENGTH"] = 40 * 1024 * 1024


def _authorized():
    k = request.headers.get("X-Api-Key") or request.args.get("key") or ""
    return bool(API_KEY) and hmac.compare_digest(k, API_KEY)


@app.get("/health")
def health():
    return "ok"


_UNSUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "page", "unsubscribe", "index.html")


@app.get("/unsubscribe")
@app.get("/unsubscribe/")
def unsubscribe_page():
    # Dec 21, 2026: public opt-out page. The link carries the email + a signed token;
    # the page's one button calls the Supabase RPC optout_signed (anon), nothing is recorded here.
    with open(_UNSUB, encoding="utf-8") as f:
        body = f.read()
    r = Response(body, mimetype="text/html")
    r.headers["Cache-Control"] = "no-store"
    r.headers["X-Robots-Tag"] = "noindex"
    return r


_EXAM = os.path.join(os.path.dirname(os.path.abspath(__file__)), "page", "exam", "index.html")
_EXAM_ADMIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "page", "exam-admin", "index.html")


def _static_page(path):
    with open(path, encoding="utf-8") as f:
        r = Response(f.read(), mimetype="text/html")
    r.headers["Cache-Control"] = "no-store"
    r.headers["X-Robots-Tag"] = "noindex"
    return r


@app.get("/exam")
@app.get("/exam/")
def exam_page():
    # Dec 26, 2026: exam simulator (replaces ClassMarker). Login = the client portal's Supabase Auth.
    return _static_page(_EXAM)


@app.get("/exam-admin")
@app.get("/exam-admin/")
def exam_admin_page():
    return _static_page(_EXAM_ADMIN)


# Dec 27, 2026: test.ascendleadershipgroup.ca serves the simulator at its root (client) and /admin.
# /exam and /exam-admin keep working on every host (links already sent, review links).
@app.get("/")
def root_page():
    if request.host.split(":")[0].lower().startswith("test."):
        return _static_page(_EXAM)
    return Response("Not found", status=404)


@app.get("/admin")
@app.get("/admin/")
def admin_page():
    if request.host.split(":")[0].lower().startswith("test."):
        return _static_page(_EXAM_ADMIN)
    return Response("Not found", status=404)


@app.post("/pdf")
def pdf():
    k = request.headers.get("X-Api-Key", "")
    if not ((API_KEY and hmac.compare_digest(k, API_KEY)) or (SUPABASE_PDF_KEY and hmac.compare_digest(k, SUPABASE_PDF_KEY))):
        return jsonify(error="unauthorized"), 401
    data = request.get_json(silent=True) or {}
    html = data.get("html") or ""
    if not html.strip():
        return jsonify(error="html is empty"), 400
    name = re.sub(r"[^A-Za-z0-9_.-]", "_", data.get("filename") or "report.pdf")

    text_only = re.sub(r"<style.*?</style>|<[^>]+>", " ", html, flags=re.S)
    dashes = len(re.findall("[–—]", text_only))

    doc = HTML(string=html).render()
    pdf_bytes = doc.write_pdf()
    fonts = sorted({f.name.decode(errors="ignore").lstrip("/").split("+", 1)[-1] for f in doc.fonts.values()})

    return Response(pdf_bytes, mimetype="application/pdf", headers={
        "Content-Disposition": f'attachment; filename="{name}"',
        "X-Pages": str(len(doc.pages)),
        "X-Fonts": ",".join(fonts),
        "X-Dashes": str(dashes),
        "Access-Control-Expose-Headers": "X-Pages, X-Fonts, X-Dashes",
    })


@app.post("/intake")
def intake():
    if not _authorized():
        return jsonify(error="unauthorized"), 401
    import engine
    form, resume, linkedin = engine.parse_submission(request)
    job_id = engine.store_intake(form, resume, linkedin)
    engine.start_job(job_id)
    return jsonify(ok=True, id=job_id, resume=bool(resume), linkedin=bool(linkedin))


@app.post("/roadmap/<req_id>/build")
def roadmap_build(req_id):
    """Builds the personalized roadmap PPTX + PDF for an approved request, in the background."""
    if not _authorized():
        return jsonify(error="unauthorized"), 401
    import roadmap_job
    started = roadmap_job.start(req_id)
    return jsonify(ok=True, started=started), 202


@app.post("/roadmap/<req_id>/poster")
def roadmap_poster(req_id):
    """Makes the video thumbnail (slide 1) for a roadmap already built, without rebuilding it."""
    if not _authorized():
        return jsonify(error="unauthorized"), 401
    import roadmap_job
    try:
        return jsonify(ok=True, **roadmap_job.make_poster(req_id))
    except Exception as e:
        return jsonify(ok=False, error=f"{type(e).__name__}: {e}"[:500]), 500


@app.post("/tools/tempo")
def tools_tempo():
    """Listening tests: one MP3 re-timed at several speeds (pitch kept). Body {"src": <signed url>,
    "outs": [{"tempo": 0.98, "put_url": <signed upload url>}, ...]}. Runs in the background."""
    if not _authorized():
        return jsonify(error="unauthorized"), 401
    import threading, urllib.request, roadmap_timing
    b = request.get_json(silent=True) or {}
    def work():
        src = roadmap_timing.fetch(b["src"])
        for o in b.get("outs") or []:
            out = roadmap_timing.stretch(src, float(o["tempo"]))
            req = urllib.request.Request(o["put_url"], data=out, method="PUT", headers={"Content-Type": "audio/mpeg"})
            urllib.request.urlopen(req, timeout=120).read()
    threading.Thread(target=work, daemon=True).start()
    return jsonify(ok=True, outs=len(b.get("outs") or [])), 202


@app.route("/jobs/<job_id>/run", methods=["GET", "POST"])
def run_job(job_id):
    if not _authorized():
        return jsonify(error="unauthorized"), 401
    import engine
    started = engine.start_job(job_id)
    if request.method == "GET":
        return Response("<p style='font-family:sans-serif'>Report generation restarted. You will receive the review email when it is ready.</p>" if started
                        else "<p style='font-family:sans-serif'>This report is already being generated.</p>", mimetype="text/html")
    return jsonify(ok=True, started=started)
