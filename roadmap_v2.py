"""Roadmap video v2 (onboarding style, approved Dec 11, 2026): approved roadmap + voice manifest -> animated HTML page.

Content comes from the deck builder (roadmap.build with keep_slides): every variant (pricing region, CAMA, market gap or
range, outlook, French) is already worded there, so the scenes read the finished text of each named box. Timing comes
from the voice manifest: each slide's clip, its reveal times (the [[n]] markers) and its aligned words.
The page exposes seek(T) and finalState(i); roadmap_v2_render.py films it and prints the PDF.
"""
import base64, html, io, json, math, os, re, unicodedata
from pptx import Presentation
import roadmap

HERE = os.path.dirname(os.path.abspath(__file__))
V2DIR = os.path.join(HERE, "v2")
GAP_S = 1.0          # silence between two slides
LEAD_S = 0.6         # before the first word
WORD_LEAD = 0.15     # an element appears just before its word
ASSET_NAMES = ["harold", "marvin", "angelico", "portal", "quiz"]

# v2-only wording (everything else comes from the deck)
V2 = {
    "EN": {
        "kicker": "Your personalized roadmap",
        "prepared": "Prepared for {name}",
        "agenda": ["Where you stand today", "What the market pays", "What stands between you and the role", "The most logical way to close the gap"],
        "agenda_cue": [["where", "you", "stand"], ["what", "the", "market"], ["what", "stands"], ["the", "most", "logical"]],
        "chapters": ["You today", "The market", "What it takes", "The {cert}", "How we work", "Results & next step"],
        "chapters_cama_last": "Your next step",
        "today": "Today", "next_step": "Next step",
        "gaps_intro": "Beyond the certification, <span style=\"color:#fdb338\">3 gaps</span> remain",
        "pills": ["The {cert}", "A clear structure", "Private mentoring"],
        "pill_cues": [["{cert}"], ["structure"], ["mentoring"]],
        "about": "About the {cert}", "awarded": {"CMRP": "Awarded by SMRP", "CAMA": "Awarded by WPiAM"},
        "awarded_cue": ["awarded"],
        "radar_title": "Five pillars, and <span class=\"gr\">where you stand</span>",
        "target": "Target 8", "strongest": "Strongest", "biggest": "Biggest gap",
        "biggest_cue": ["your", "biggest"], "note_cue": ["that", "is", "exactly"],
        "radar_cmrp": [("Pillars 2, 3 and 5", "Mostly technical"), ("Pillars 1 and 4", "What separates a technician from a leader")],
        "radar_cama": [("Pillar 3", "Largely covered by your CMRP"), ("Pillars 1, 2, 4 and 5", "What makes an asset management leader")],
        "radar_lead_cue": {"CMRP": ["pillars", "one"], "CAMA": ["the", "other", "four"]},
        "note": {"CMRP": "The 8-week program adds the management layer: <b>costs, planning and leadership.</b>",
                 "CAMA": "The 8-week program adds the asset management layer: <b>strategy, risk, information and leadership.</b>"},
        "who": "Who we are", "weeks8": "8 weeks", "weeks8_text": "Private {cert} mentoring, our flagship program",
        "flagship_cue": ["our", "flagship"], "every_cue": ["every", "professional"], "founded_cue": ["the", "firm", "was", "founded"],
        "eight_weeks": "Your <span class=\"gr\">8 weeks</span>",
        "w14_items": ["Learning", "Application", "Mini-project", "Coaching"],
        "w14_subs": ["The knowledge your target role needs", "On real cases from your plant", "One per week, reviewed with you", "A private session every week"],
        "w14_cues": [["learning"], ["application"], ["mini-project"], ["coaching"]],
        "w56_subs": ["Practice that feels like a game", "Resume, LinkedIn and story", "Booked with you"],
        "w56_cues": [["simulators"], ["brand"], ["register"]],
        "w7_cue": ["week", "seven"], "w8_cue": ["week", "eight"], "w8b_cue": ["followed", "by"],
        "w7_sub": "Close the last gaps", "w8b_sub": "Ready for the market", "ready": "Ready for exam day",
        "portal_cap": "Your weekly plan, in the portal",
        "hours": "5 to 6 hours a week", "start_chip": "You choose your start date", "pause_chip": "Pause if life demands it",
        "start_cue": ["you", "choose"], "pause_cue": ["you", "can", "pause"],
        "results": "Results, <span class=\"gr\">not promises</span>",
        "booked": "Your debrief is booked", "recommended": "Recommended",
        "thanks": "Thank you, <span class=\"gr\">{name}</span>", "thanks_noname": "Thank you",
        "attached": "Your written roadmap is attached to the email",
        "tagline": "Learn, Grow, Excel",
    },
    "FR": {
        "kicker": "Votre feuille de route personnalisée",
        "prepared": "Préparée pour {name}",
        "agenda": ["Où vous en êtes aujourd'hui", "Ce que le marché paie", "Ce qui vous sépare du poste", "Le chemin le plus logique"],
        "agenda_cue": [["où", "vous", "en"], ["ce", "que", "le", "marché"], ["ce", "qui", "vous"], ["le", "chemin"]],
        "chapters": ["Votre situation", "Le marché", "Ce qu'il faut", "Le {cert}", "Notre méthode", "Résultats et suite"],
        "chapters_cama_last": "Votre prochaine étape",
        "today": "Aujourd'hui", "next_step": "Prochaine étape",
        "gaps_intro": "Au-delà de la certification, <span style=\"color:#fdb338\">3 écarts</span> demeurent",
        "pills": ["Le {cert}", "Une structure claire", "Un mentorat privé"],
        "pill_cues": [["{cert}"], ["structure"], ["mentorat"]],
        "about": "À propos du {cert}", "awarded": {"CMRP": "Décerné par la SMRP", "CAMA": "Décerné par le WPiAM"},
        "awarded_cue": ["décerné"],
        "radar_title": "Cinq piliers, et <span class=\"gr\">où vous en êtes</span>",
        "target": "Cible 8", "strongest": "Point fort", "biggest": "Plus grand écart",
        "biggest_cue": ["votre", "plus", "grand"], "note_cue": ["c'est", "exactement"],
        "radar_cmrp": [("Piliers 2, 3 et 5", "Surtout techniques"), ("Piliers 1 et 4", "Ce qui distingue un technicien d'un leader")],
        "radar_cama": [("Pilier 3", "Déjà couvert en bonne partie par votre CMRP"), ("Piliers 1, 2, 4 et 5", "Ce qui fait un leader en gestion des actifs")],
        "radar_lead_cue": {"CMRP": ["les", "piliers", "un"], "CAMA": ["les", "quatre", "autres"]},
        "note": {"CMRP": "Le programme de 8 semaines ajoute la couche gestion : <b>coûts, planification et leadership.</b>",
                 "CAMA": "Le programme de 8 semaines ajoute la gestion des actifs : <b>stratégie, risque, information et leadership.</b>"},
        "who": "Qui nous sommes", "weeks8": "8 semaines", "weeks8_text": "Mentorat privé {cert}, notre programme phare",
        "flagship_cue": ["notre", "programme", "phare"], "every_cue": ["toutes", "les", "personnes"], "founded_cue": ["le", "cabinet", "a", "été"],
        "eight_weeks": "Vos <span class=\"gr\">8 semaines</span>",
        "w14_items": ["Apprentissage", "Application", "Mini-projet", "Coaching"],
        "w14_subs": ["Ce que votre poste visé exige", "Sur des cas réels de votre usine", "Un par semaine, revu avec vous", "Une séance privée chaque semaine"],
        "w14_cues": [["l'apprentissage"], ["applications"], ["mini-projet"], ["coaching"]],
        "w56_subs": ["Une pratique qui ressemble à un jeu", "CV, LinkedIn et récit", "Avec vous, au bon moment"],
        "w56_cues": [["simulateurs"], ["marque"], ["inscrivez"]],
        "w7_cue": ["la", "semaine", "sept"], "w8_cue": ["la", "semaine", "huit"], "w8b_cue": ["suivie"],
        "w7_sub": "Combler les derniers écarts", "w8b_sub": "Prêt pour le marché", "ready": "Prêt pour l'examen",
        "portal_cap": "Votre plan de la semaine, dans le portail",
        "hours": "5 à 6 heures par semaine", "start_chip": "Vous choisissez votre date de début", "pause_chip": "Une pause si votre situation l'exige",
        "start_cue": ["vous", "choisissez"], "pause_cue": ["vous", "pouvez", "faire"],
        "results": "Des résultats, <span class=\"gr\">pas des promesses</span>",
        "booked": "Votre débriefing est réservé", "recommended": "Recommandé",
        "thanks": "Merci, <span class=\"gr\">{name}</span>", "thanks_noname": "Merci",
        "attached": "Votre feuille de route écrite est jointe au courriel",
        "tagline": "Apprendre, grandir, exceller",
    },
}
CERT_FULL_CUE = {"CMRP": ["cmrp"], "CAMA": ["cama"]}

esc = lambda s: html.escape(str(s or ""), quote=False)


def _norm(w):
    w = unicodedata.normalize("NFD", str(w).lower())
    w = "".join(c for c in w if unicodedata.category(c) != "Mn").replace("’", "'")
    return re.sub(r"[^a-z0-9'-]+", "", w)


# ------------------------------------------------------------------ deck texts
def deck_texts(job):
    """{slide number: {box name: {"lines": [...], "hidden": bool}}} from the deck built for this roadmap (no drops)."""
    pptx, meta = roadmap.build({**job, "keep_slides": True, "voice": None})
    prs = Presentation(io.BytesIO(pptx))
    D, founder = {}, None
    for i, s in enumerate(prs.slides, 1):
        d = {}
        for sh in s.shapes:
            el = sh._element.find(".//" + roadmap.qn("p:cNvPr"))
            hidden = el is not None and el.get("hidden") == "1"
            if sh.has_text_frame:
                t = sh.text_frame.text.replace("\x0b", "\n")
                d[sh.name] = {"lines": [x.strip() for x in t.split("\n") if x.strip()], "hidden": hidden}
            if sh.name == "founder_image" and sh.shape_type == 13:
                founder = sh.image.blob
        D[i] = d
    return D, meta, founder


def L(D, s, name, k=None):
    x = (D.get(s) or {}).get(name)
    if not x or x["hidden"]:
        return [] if k is None else ""
    return x["lines"] if k is None else (x["lines"][k] if k < len(x["lines"]) else "")


NUM_RE = re.compile(r"[\d][\d\s  .,]*\d|\d")


def num_parts(text):
    """'$36.45' / '36,45 $' / '+$27K' / '~10 000' -> counter parameters, or None when it is not one number."""
    t = text.strip()
    m = list(NUM_RE.finditer(t))
    if len(m) != 1:
        return None
    raw = m[0].group(0)
    pre, suf = t[:m[0].start()], t[m[0].end():]
    seps = re.findall(r"[.,]", raw)
    dec, dsep, ts = 0, ".", ""
    mm = re.search(r"([.,])(\d{1,2})$", raw)
    if mm and not (mm.group(1) == "," and len(mm.group(2)) == 3):
        dec, dsep = len(mm.group(2)), mm.group(1)
        intpart = raw[:mm.start()]
    else:
        intpart = raw
    tsm = re.search(r"[\s  ,.]", intpart)
    if tsm:
        ts = tsm.group(0)
    digits = re.sub(r"[^\d]", "", intpart)
    if not digits:
        return None
    v = float(digits + ("." + mm.group(2) if dec else ""))
    return {"to": v, "dec": dec, "dsep": dsep, "ts": ts, "pre": pre, "suf": suf}


# ------------------------------------------------------------------ timing
class Timeline:
    def __init__(self, manifest):
        self.slides = {}
        t = LEAD_S
        for m in manifest:
            tempo = float(m.get("tempo") or 1)
            dur = m["ms"] / 1000 / tempo
            words = [{"w": _norm(w["w"]), "s": w["s"] / tempo, "e": w["e"] / tempo} for w in (m.get("words") or [])]
            self.slides[m["slide"]] = {"start": t, "dur": dur, "clicks": [c / 1000 for c in (m.get("clicks") or [])],
                                       "words": words, "url": m.get("url"), "tempo": tempo}
            t += dur + GAP_S
        self.end = t - GAP_S

    def has(self, s):
        return s in self.slides

    def start(self, s):
        return self.slides[s]["start"]

    def stop(self, s):
        x = self.slides[s]
        return x["start"] + x["dur"]

    def frac(self, s, f):
        x = self.slides[s]
        return x["start"] + x["dur"] * f

    def click(self, s, k, fallback=None):
        x = self.slides.get(s)
        if not x:
            return fallback or 0
        c = x["clicks"]
        if 0 <= k < len(c):
            return x["start"] + c[k]
        return fallback if fallback is not None else x["start"] + x["dur"] * min(0.9, 0.2 + 0.18 * k)

    def word(self, s, phrase, fallback=None, nth=1, after=None):
        """When the first words of phrase are spoken (nth occurrence, optionally after a time)."""
        x = self.slides.get(s)
        if not x or not phrase:
            return fallback
        p = [_norm(w) for w in phrase if _norm(w)]
        ws, seen = x["words"], 0
        for i in range(len(ws) - len(p) + 1):
            if after is not None and x["start"] + ws[i]["s"] < after:
                continue
            if all(ws[i + j]["w"].startswith(p[j]) or p[j].startswith(ws[i + j]["w"]) and len(ws[i + j]["w"]) > 2 for j in range(len(p))):
                seen += 1
                if seen == nth:
                    return round(x["start"] + max(0, ws[i]["s"] - WORD_LEAD), 3)
        return fallback


# ------------------------------------------------------------------ element helper
def E(inner, x, y, w=None, h=None, fx="up", at=0, d=0.7, cls="", style="", **data):
    if "banner" in cls:
        inner = f"<div>{inner}</div>"
    st = f"left:{x:.0f}px;top:{y:.0f}px;" + (f"width:{w:.0f}px;" if w else "") + (f"height:{h:.0f}px;" if h else "") + style
    da = "".join(f' data-{k}="{html.escape(str(v))}"' for k, v in data.items() if v is not None)
    return f'<div class="el {cls}" style="{st}" data-fx="{fx}" data-at="{at:.3f}" data-d="{d}"{da}>{inner}</div>'


def counter(text, x, y, w, at, d, cls, style="", frm=0):
    p = num_parts(text)
    if not p:
        return E(esc(text), x, y, w, None, "up", at, 0.6, cls, style)
    return E(esc(text), x, y, w, None, "count", at, d, cls, style, frm=frm, to=p["to"], dec=p["dec"], dsep=p["dsep"], ts=p["ts"], pre=p["pre"], suf=p["suf"])


def title(t, at, y=135, size=78):
    return E(t, 0, y, 1920, None, "up", at, 0.7, "h", f"font-size:{size}px")


ICON = {
    "in_progress": '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#fff" stroke="#fde3a8" stroke-width="10"/><path d="M50 10 A40 40 0 0 1 50 90" fill="none" stroke="#fdb338" stroke-width="10" stroke-linecap="round"/></svg>',
    "on_track": '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="#2f9b62"/><path d="M30 52l13 13 27-29" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    "not_started": '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#fff" stroke="#c94a3f" stroke-width="8" stroke-dasharray="14 10"/><path d="M50 30v26" stroke="#c94a3f" stroke-width="10" stroke-linecap="round"/><circle cx="50" cy="70" r="6" fill="#c94a3f"/></svg>',
}
STATUS_CLS = {"on_track": "grn", "in_progress": "amb", "not_started": "red"}


# ------------------------------------------------------------------ scenes
def build(job, manifest, assets):
    """-> (html page, scenes [{a, b, ch, slides}], total seconds, timeline)"""
    req, doc = job["request"], job["doc"]
    lang = "FR" if req.get("language") == "FR" else "EN"
    cama = (doc.get("program") or req.get("program")) == "CAMA"
    cert = "CAMA" if cama else "CMRP"
    X = V2[lang]
    D, meta, founder = deck_texts(job)
    tl = Timeline(manifest)
    cap_name = lambda n: " ".join(w[:1].upper() + w[1:] if w.islower() else w for w in str(n or "").split())   # "souleymane" -> "Souleymane"
    first = cap_name((doc.get("name_voice") or {}).get("say") or req.get("first_name") or "")
    use_name = (doc.get("name_voice") or {}).get("use", True) and bool(first)
    full_name = cap_name(f"{req.get('first_name', '')} {req.get('last_name', '')}")
    out = {}

    def S0(s):
        return tl.start(s)

    # 1 cover
    if tl.has(1):
        s = 1
        tlines = L(D, 1, "title")
        role = tlines[-1] if tlines else ""
        lead = tlines[0] if len(tlines) > 1 else ""
        lead = (f"{first}, " + lead[:1].lower() + lead[1:]) if use_name and lead else lead
        els = [E(esc(X["kicker"]), 0, 205, 1920, None, "up", 0.25, 0.6, "kick"),
               E(esc(lead), 0, 290, 1920, None, "up", 0.5, 0.7, "h fit", "font-size:112px;height:130px;white-space:nowrap", min=60),
               E(f'<span class="gr">{esc(role)}</span>', 60, 418, 1800, None, "up", 0.8, 0.8, "h fit", "font-size:128px;height:150px;white-space:nowrap", min=60),
               E("", 650, 585, 620, 10, "growx", tl.click(1, 0, 6.0), 0.9, "uline", gw=100),
               E(esc(X["prepared"].format(name=full_name)), 0, 618, 1920, None, "fade", 1.4, 0.8, "sub")]
        for i, lab in enumerate(X["agenda"]):
            at = tl.word(1, X["agenda_cue"][i], fallback=tl.click(1, min(i // 2, 1)) + (i % 2) * 1.5)
            els.append(E(f'<div class="n">0{i + 1}</div><div class="t fit" style="height:130px" data-min="24">{esc(lab)}</div>', 105 + i * 435, 730, 400, 220, "up", at, 0.6, "card agenda"))
        out[1] = "".join(els)

    # 2 today and target
    if tl.has(2):
        s = 2
        rows = [("today_role_text", ["today", "most", "aujourd'hui", "dans"]), ("today_employ_text", None),
                ("today_experi_text", ["you", "bring"] if lang == "EN" else ["vous", "cumulez"]), ("today_creden_text", ["along"] if lang == "EN" else ["avec"])]
        els = [title(esc(L(D, 2, "title", 0)).replace(" ", " ", 1), tl.click(2, 0, S0(2)) - 0.3),
               E(f'<div class="lbl">{esc(L(D, 2, "today_label", 0))}</div>', 100, 290, 820, 680, "up", S0(2) - 0.2, 0.7, "card big-card")]
        y, prev = 395, tl.click(2, 0, S0(2))
        for k, (nm, cue) in enumerate(rows):
            ln = L(D, 2, nm)
            if len(ln) < 2:
                continue
            if cue and lang == "EN" and k == 0:
                at = tl.word(2, ["today"], fallback=None) or tl.word(2, ["most", "recently"], fallback=None)
            elif cue and lang == "FR" and k == 0:
                at = tl.word(2, ["aujourd'hui"], fallback=None) or tl.word(2, ["dans", "votre"], fallback=None)
            elif cue:
                at = tl.word(2, cue, fallback=None, after=prev)
            else:
                at = None
            at = at or prev + 1.6
            prev = at
            els.append(E(f'<div class="lbl">{esc(ln[0])}</div><div class="v fit" style="max-height:104px" data-min="24">{esc(" ".join(ln[1:]))}</div>', 150, y, 720, None, "up", at, 0.6, "row-txt"))
            y += 140
        c1, c2 = tl.click(2, 1), tl.click(2, 2)
        tr = L(D, 2, "target_role_text")
        els += [E("&rarr;", 925, 575, 70, 70, "pop", c1, 0.6, "arrow"),
                E(f'<div class="lbl lw">{esc(L(D, 2, "target_label", 0))}</div><div class="tg fit" style="height:180px" data-min="44">{esc(tr[-1] if tr else "")}</div>', 1000, 290, 820, 680, "up", c1 + 0.15, 0.7, "gcard big-card")]
        for k, nm in enumerate(["target_indust_text", "target_locati_text"]):
            ln = L(D, 2, nm)
            if len(ln) >= 2:
                els.append(E(f'<div class="lbl lw">{esc(ln[0])}</div><div class="v w fit" style="max-height:104px" data-min="24">{esc(" ".join(ln[1:]))}</div>', 1050, 640 + 150 * k, 720, None, "up", c2 + 0.35 * k, 0.6, "row-txt"))
        out[2] = "".join(els)

    # 3 market
    if tl.has(3):
        s = 3
        m = doc.get("market") or {}
        rows = m.get("rows") or []
        gap = not (D[3].get("row0_today_text") or {"hidden": True})["hidden"]
        c0 = tl.click(3, 0, S0(3))
        els = [title(esc(L(D, 3, "title", 0)), c0 - 0.2), E(esc(L(D, 3, "table_head_text", 0)), 120, 262, 820, None, "fade", c0 + 0.3, 0.6, "lbl")]
        nr = min(2, len(rows))
        if gap:
            vals = []
            for i in range(nr):
                if L(D, 3, f"row{i}_today_text"):
                    vals += [float(rows[i]["current"]["median"]), float(rows[i]["target"]["median"])]
            vmax = max(vals) if vals else 1
            pair_w = 760 // max(1, nr)
            for i in range(nr):
                if not L(D, 3, f"row{i}_today_text"):
                    continue
                x0 = 120 + i * pair_w
                bw = 200 if nr == 1 else 130
                cur, tgt = float(rows[i]["current"]["median"]), float(rows[i]["target"]["median"])
                a1 = tl.word(3, ["median"] if lang == "EN" else ["salaire", "médian"], fallback=c0 + 1.5) if i == 0 else tl.click(3, 1)
                a2 = tl.word(3, ["median"] if lang == "EN" else ["salaire", "médian"], nth=2, fallback=a1 + 3) if i == 0 else tl.click(3, 1) + 1.2
                h1, h2 = 520 * cur / vmax, 520 * tgt / vmax
                xa, xb = x0 + (pair_w - 2 * bw - 40) / 2, x0 + (pair_w - 2 * bw - 40) / 2 + bw + 40
                els += [E("", xa, 900, bw, 0, "growy", a1, 1.0, "barv b1", gw=round(h1)),
                        E("", xb, 900, bw, 0, "growy", a2, 1.0, "barv b2", gw=round(h2)),
                        counter(L(D, 3, f"row{i}_today_text", 0), xa - 60, 900 - h1 - 80, bw + 120, a1, 1.0, "barval", "font-size:%dpx" % (56 if nr == 1 else 40)),
                        counter(L(D, 3, f"row{i}_target_text", 0), xb - 60, 900 - h2 - 80, bw + 120, a2, 1.0, "barval gr", "font-size:%dpx" % (56 if nr == 1 else 40))]
                if nr == 1:
                    els += [E(esc(L(D, 3, "col_today_label", 0)), xa - 15, 918, bw + 30, None, "fade", a1, 0.6, "barlab fit", "height:72px;font-size:26px;line-height:1.15", min=16),
                            E(esc(L(D, 3, "col_target_label", 0)), xb - 15, 918, bw + 30, None, "fade", a2, 0.6, "barlab fit", "height:72px;font-size:26px;line-height:1.15", min=16)]
                else:
                    els.append(E(esc(L(D, 3, f"row{i}_label", 0)), x0, 925, pair_w, None, "fade", a1, 0.6, "barlab"))
        else:
            r0 = rows[0] if rows else {}
            tg = r0.get("target") or {}
            lo, hi, med = float(tg.get("low") or 0), float(tg.get("high") or 0), float(tg.get("median") or 0)
            a1 = tl.click(3, 1, c0 + 2)
            els += [E(esc(L(D, 3, "col_target_label", 0)), 120, 330, 780, None, "up", c0 + 0.6, 0.6, "tbig fit", "height:140px", min=36),
                    E(esc(L(D, 3, "row0_label", 0)), 120, 480, 780, None, "fade", c0 + 0.8, 0.6, "lbl")]
            if lo and hi and hi > lo:
                f = (med - lo) / (hi - lo)
                els += [E("", 120, 660, 760, 16, "growx", a1, 1.2, "rangebar", gw=100),
                        E("", 120 + 760 * f - 22, 646, 44, 44, "pop", a1 + 1.0, 0.6, "rdot2"),
                        E(esc(L(D, 3, "row0_target_text", 0)), 120 + 760 * f - 120, 560, 240, None, "pop", a1 + 1.0, 0.6, "barval gr", "font-size:44px")]
        els.append(E("", 960, 290, 3, 640, "fade", tl.click(3, 2, c0 + 4) - 0.3, 0.5, "hline", style="width:3px;height:640px"))
        a3 = tl.click(3, 2, c0 + 4)
        stat = L(D, 3, "gap_stat", 0)
        els += [E(esc(L(D, 3, "gap_label", 0)), 1030, 300, 800, None, "fade", a3 - 0.2, 0.5, "lbl"),
                counter(stat, 1020, 345, 820, a3, 1.3, "mega am fit", "font-size:%dpx;height:240px;white-space:nowrap" % (230 if len(stat) <= 6 else 150)),
                E(esc(L(D, 3, "gap_text", 0)), 1032, 590, 800, None, "fade", a3 + 0.6, 0.6, "sub l fit", "height:96px", min=20)]
        chip = L(D, 3, "row0_chip_label", 0)
        if chip:
            els.append(E(esc(chip), 1650, 292, None, None, "pop", a3 + 0.4, 0.6, "chip-g"))
        dl = L(D, 3, "demand_text")
        if dl:
            a4 = tl.click(3, 3, a3 + 6)
            els += [E("", 1032, 700, 780, 2, "growx", a4 - 0.2, 0.6, "hline", gw=100),
                    counter(dl[0], 1030, 730, 800, a4, 1.1, "num80 fit", "font-size:84px;height:100px;white-space:nowrap", frm=0),
                    E(esc(" ".join(dl[1:])), 1032, 840, 800, None, "fade", a4 + 0.5, 0.6, "sub l fit", "height:80px;font-size:28px", min=18)]
        els.append(E(esc(L(D, 3, "source_text", 0)), 120, 1000, 1680, None, "fade", c0 + 0.5, 0.6, "src fit", "height:56px", min=12))
        out[3] = "".join(els)

    # 4 outlook
    if tl.has(4):
        s = 4
        c0 = S0(4)
        els = [title(esc(L(D, 4, "title", 0)), c0 - 0.5)]
        k = 0
        for i in range(3):
            st, tx = L(D, 4, f"d{i}_stat", 0), L(D, 4, f"d{i}_text", 0)
            if not st:
                continue
            at = tl.click(4, i, c0 + 1.5 + 4 * i)
            x = 120 + k * 580
            els += [counter(st, x, 300, 520, at, 1.1, "dstat fit", "height:110px;white-space:nowrap"),
                    E(esc(tx), x, 420, 520, None, "up", at + 0.2, 0.6, "dtext fit", "height:160px", min=18)]
            if k:
                els.append(E("", x - 40, 300, 2, 280, "fade", at, 0.5, "hline", style="width:2px;height:280px"))
            k += 1
        cl = L(D, 4, "conclusion_text")
        if cl:
            els.append(E(f"<b>{esc(cl[0])}</b><br>{esc(' '.join(cl[1:]))}", 160, 680, 1600, 190, "up", tl.click(4, 3, c0 + 12), 0.7, "gcard banner sm fit", min=18))
        els.append(E(esc(L(D, 4, "source_text", 0)), 120, 1000, 1680, None, "fade", c0 + 0.5, 0.6, "src fit", "height:56px", min=12))
        out[4] = "".join(els)

    # 5 requirements as a checklist
    if tl.has(5):
        rq = doc.get("requirements") or {}
        sts = [rq.get("expertise") or "in_progress", rq.get("experience") or "in_progress", rq.get("certification") or "not_started"]
        c0 = tl.click(5, 0, S0(5))
        els = [title(esc(L(D, 5, "title", 0)), c0 - 0.3), E("", 130, 660, 1660, 200, "wipe", tl.click(5, 3, c0 + 20), 0.9, "hl")]
        for i in range(3):
            y = 300 + i * 190
            at = tl.word(5, ["technical", "expertise"] if lang == "EN" else ["l'expertise", "technique"], fallback=c0 + 2.5) if i == 0 else tl.click(5, i, c0 + 8 * i)
            if i == 2:
                at = tl.word(5, ["recognized"] if lang == "EN" else ["reconnue"], fallback=at, after=at) or at
            els += [E(ICON[sts[i]], 170, y + 30, 110, 110, "pop", at + 0.25, 0.6, "ck"),
                    E(esc(L(D, 5, f"r{i}_req_text", 0)), 320, y + 28, 1060, None, "up", at, 0.6, "ckt fit", "height:60px;white-space:nowrap", min=28),
                    E(esc(" ".join(L(D, 5, f"r{i}_you_text"))), 320, y + 92, 1060, None, "up", at + 0.15, 0.6, "ckb fit", "height:80px", min=18),
                    E(esc(L(D, 5, f"r{i}_chip_label", 0)), 1400, y + 58, 340, None, "fade", at + 0.5, 0.5, f"cks {STATUS_CLS[sts[i]]}")]
            if i < 2:
                els.append(E("", 170, y + 178, 1580, 2, "growx", at + 0.3, 0.7, "hline", gw=100))
        els.append(E(esc(" ".join(L(D, 5, "bottom_text"))), 160, 905, 1600, None, "up", tl.click(5, 3, c0 + 20) + 0.3, 0.6, "banner-t fit", "height:110px", min=24))
        out[5] = "".join(els)

    # 6 gaps on a green panel (+ slide 7, one line)
    if tl.has(6):
        c = [tl.click(6, i, S0(6) + 3 + 10 * i) for i in range(4)]
        note = " ".join(L(D, 6, "gap_note_text"))
        parts = re.split(r"(?<=\.)\s+", note, maxsplit=1)
        c7 = tl.word(7, CERT_FULL_CUE[cert], fallback=tl.start(7) if tl.has(7) else None) if tl.has(7) else None
        els = [title(esc(L(D, 6, "title", 0)), S0(6) - 0.6),
               E("", 80, 250, 1760, 590, "scale", S0(6) - 0.4, 0.8, "gpanel"),
               E(X["gaps_intro"], 80, 500, 1760, None, "up", S0(6) + 0.2, 0.7, "stmt", "color:#fff;font-size:64px", out=c[0] - 0.5),
               E("", 680, 300, 2, 490, "fade", c[0] - 0.2, 0.6, "vline"), E("", 1260, 300, 2, 490, "fade", c[0] - 0.2, 0.6, "vline")]
        for i, g in enumerate((doc.get("gaps") or [])[:3]):
            txt = (g.get("text") or "").strip()
            sp = re.split(r"(?<=\.)\s+", txt, maxsplit=1)
            today, nxt = (sp[0], sp[1]) if len(sp) == 2 else ("", txt)
            body = (f'<div class="gn">0{i + 1}</div><div class="gt fit" style="height:96px;margin-bottom:14px" data-min="26">{esc(g.get("title"))}</div>'
                    + f'<div class="lbl">{esc(X["today"]) if today else "&nbsp;"}</div><div class="gx fit" style="height:150px;margin-bottom:14px" data-min="17">{esc(today)}</div>'
                    + f'<div class="lbl na">{esc(X["next_step"])}</div><div class="gx b fit" style="height:150px" data-min="17">{esc(nxt)}</div>')
            els.append(E(body, 140 + i * 580, 285, 500, 540, "up", c[i], 0.7, "gw", "overflow:hidden"))
        o7 = (c7 - 0.5) if c7 else None
        els += [E(esc(parts[0]), 0, 868, 1920, None, "up", c[3], 0.6, "stmt", out=o7),
                E(esc(parts[1] if len(parts) > 1 else ""), 0, 948, 1920, None, "up", c[3] + 2.0, 0.6, "stmt2 fit", "height:60px", min=20, out=o7)]
        if c7:
            pills = [(320, 420), (800, 360), (1220, 380)]
            for k, (x, w) in enumerate(pills):
                cue = [w_.replace("{cert}", cert) for w_ in X["pill_cues"][k]]
                at = tl.word(7, cue, fallback=c7 + 1.2 * k, after=tl.start(7)) if k else c7
                els.append(E(esc(X["pills"][k].format(cert=cert)), x, 890, w, None, "pop", at, 0.6, "pillbig fit", "white-space:nowrap", min=22))
                if k:
                    els.append(E("+", x - 60, 892, 60, None, "pop", at - 0.15, 0.5, "plus"))
        out[6] = "".join(els)

    # 8 the certification (type, no cards)
    if tl.has(8):
        s0 = S0(8)
        aw = tl.word(8, X["awarded_cue"], fallback=s0 + 4)
        stats = [(L(D, 8, f"st{i}_stat", 0), L(D, 8, f"st{i}_text", 0)) for i in range(3)]
        ats = [tl.frac(8, f) for f in (0.45, 0.7, 0.85)]
        if not cama:
            ats = [tl.word(8, ["it", "is", "the", "only"] if lang == "EN" else ["c'est", "le", "seul"], fallback=ats[0]),
                   tl.word(8, ["close", "to"] if lang == "EN" else ["près", "de"], fallback=ats[1]),
                   tl.word(8, ["five", "pillars"] if lang == "EN" else ["cinq", "piliers"], fallback=ats[2])]
        else:
            ats = [tl.word(8, ["it", "is", "awarded", "under"] if lang == "EN" else ["il", "est", "décerné", "selon"], fallback=ats[0]),
                   tl.word(8, ["seventy"] if lang == "EN" else ["soixante-dix"], fallback=ats[1]),
                   tl.word(8, ["five", "pillars"] if lang == "EN" else ["cinq", "piliers"], fallback=ats[2])]
        els = [E(cert, 90, 650, 1000, None, "fade", s0, 1.2, "wm"),
               E(esc(X["about"].format(cert=cert)), 120, 170, 900, None, "up", s0 - 0.6, 0.6, "kick l"),
               E(esc(L(D, 8, "title", 0)), 120, 225, 960, None, "up", s0 - 0.4, 0.8, "h2x fit", "height:300px", min=48),
               E(esc(X["awarded"][cert]), 120, 545, None, None, "pop", aw, 0.6, "chip-g")]
        for i, (st, tx) in enumerate(stats):
            y = 220 + i * 255
            if i:
                els.append(E("", 1200, y - 30, 620, 2, "growx", ats[i] - 0.3, 0.6, "hline", gw=100))
            els += [counter(st, 1200, y, 640, ats[i], 1.2, "big96 fit", "height:115px;white-space:nowrap"),
                    E(esc(tx), 1200, y + 115, 620, None, "up", ats[i] + 0.2, 0.6, "sx2 fit", "height:80px", min=18)]
        out[8] = "".join(els)

    # 9 + 10: radar of the five pillars and the lead's scores
    if tl.has(9) or tl.has(10):
        cx, cy, R = 540, 640, 270
        scores = [int(p.get("score") or 0) for p in (doc.get("pillars") or [])[:5]] + [0] * 5
        scores = scores[:5]
        names = [L(D, 10, f"p{i}_label", 0) for i in range(5)]
        P = lambda i, r: (cx + r * math.cos(math.radians(-90 + 72 * i)), cy + r * math.sin(math.radians(-90 + 72 * i)))
        poly = lambda r: " ".join(f"{P(i, r)[0]:.1f},{P(i, r)[1]:.1f}" for i in range(5))
        grid = "".join(f'<polygon points="{poly(R * k / 10)}" fill="none" stroke="rgba(36,87,65,.16)" stroke-width="2"/>' for k in (2, 4, 6, 10))
        grid += "".join(f'<line x1="{cx}" y1="{cy}" x2="{P(i, R)[0]:.1f}" y2="{P(i, R)[1]:.1f}" stroke="rgba(36,87,65,.16)" stroke-width="2"/>' for i in range(5))
        tgt = f'<svg width="1920" height="1080" style="position:absolute;left:0;top:0"><polygon points="{poly(R * 0.8)}" fill="none" stroke="#c98a00" stroke-width="4" stroke-dasharray="14 10"/></svg>'
        rad = ('<svg width="1920" height="1080" style="position:absolute;left:0;top:0"><polygon class="rpoly" points="" fill="rgba(47,122,87,.28)" stroke="#2f7a57" stroke-width="5" stroke-linejoin="round"/>'
               + "".join('<circle class="rdot" r="10" fill="#245741" stroke="#fff" stroke-width="4"/>' for _ in range(5)) + "</svg>")
        st9 = S0(9) if tl.has(9) else S0(10)
        s10 = S0(10) if tl.has(10) else tl.stop(9) + 1
        lead_idx, dim_idx = ([0, 3], [1, 2, 4]) if not cama else ([0, 1, 3, 4], [2])
        lead_at = tl.word(9, V2[lang]["radar_lead_cue"][cert], fallback=tl.frac(9, 0.45)) if tl.has(9) else st9
        rows_at = [tl.click(10, i + 1, s10 + 4 + 0.6 * i) for i in range(5)]
        sep_cue = {"EN": ["what", "separate"], "FR": ["ce", "qui", "distingue"]}[lang]
        sep_at = (tl.word(9, sep_cue, fallback=None, after=lead_at) if tl.has(9) else None) or lead_at + 0.15
        els = [title(X["radar_title"], st9 - 0.6, 125, 74),
               E(f'<svg width="1920" height="1080" style="position:absolute;left:0;top:0">{grid}</svg>', 0, 0, 1920, 1080, "fade", st9 - 0.3, 0.8)]
        lab_xy = [(cx - 150, cy - R - 110, "center", 300), (cx + R * 0.95 + 42, cy - R * 0.31 - 38, "left", 215),
                  (cx + R * 0.59 - 110, cy + R * 0.81 + 40, "center", 280), (cx - R * 0.59 - 170, cy + R * 0.81 + 40, "center", 280),
                  (cx - R * 0.95 - 42 - 215, cy - R * 0.31 - 38, "right", 215)]
        for i in range(5):
            x, y, al, w = lab_xy[i]
            nx, ny = P(i, R)
            isl = i in lead_idx
            els.append(E(f"{i + 1}", nx - 30, ny - 30, 60, 60, "pop", st9 + 0.15 * i, 0.5, "rnode"))
            els.append(E(esc(names[i]), x, y, w, None, "fade", st9 + 0.15 * i, 0.5, "rlab fit", f"text-align:{al};max-height:70px", min=16, **({} if isl else {"dim": st9 + 0.5})))
            if isl:
                els.append(E(f"{i + 1}", nx - 30, ny - 30, 60, 60, "pop", lead_at + 0.25 * lead_idx.index(i), 0.6, "rnode lead"))
        (t1, t1b), (t2, t2b) = X["radar_cama" if cama else "radar_cmrp"]
        els += [E(esc(t1), 1080, 330, 760, None, "up", st9, 0.6, "lbl", out=s10 - 0.6),
                E(esc(t1b), 1080, 372, 760, None, "up", st9 + 0.15, 0.6, "tbig fit", "height:140px", min=34, out=s10 - 0.6),
                E(esc(t2), 1080, 560, 760, None, "up", lead_at, 0.6, "lbl", style="color:#b57a00", out=s10 - 0.6),
                E(esc(t2b), 1080, 602, 760, None, "up", sep_at, 0.6, "tbig fit", "height:140px", min=34, out=s10 - 0.6),
                E(tgt, 0, 0, 1920, 1080, "fade", s10, 0.6),
                E(esc(X["target"]), cx - 70, cy + R * 0.8 * 0.81 + 12, 140, None, "fade", s10 + 0.2, 0.5, "tlab", "text-align:center"),
                E(rad, 0, 0, 1920, 1080, "radar", rows_at[0], 0.8, ats=",".join(f"{a:.3f}" for a in rows_at), vals=",".join(map(str, scores)), cx=cx, cy=cy, r=R)]
        hi = max(range(5), key=lambda i: (scores[i], -i))
        lo = min(range(5), key=lambda i: (scores[i], i))
        for i in range(5):
            els.append(E(f'<span class="a fit" style="max-width:450px;white-space:nowrap;display:inline-block;overflow:hidden" data-min="18">{esc(names[i])}</span><span class="b">{scores[i]}<small>/10</small></span>',
                         1080, 300 + i * 100, 760, None, "up", rows_at[i] - 0.1, 0.5, "sline"))
        sa = tl.click(10, 5, rows_at[-1] + 1.5)
        ba = tl.word(10, X["biggest_cue"], fallback=sa + 3)
        els += [E(esc(X["strongest"]), 1600, 300 + hi * 100 + 4, None, None, "pop", sa, 0.6, "chip-g sm"),
                E(esc(X["biggest"]), 1580 if lang == "EN" else 1560, 300 + lo * 100 + 4, None, None, "pop", ba, 0.6, "chip-a sm"),
                E(X["note"][cert], 1080, 840, 760, None, "up", tl.word(10, X["note_cue"], fallback=tl.frac(10, 0.75)), 0.7, "note fit", "height:130px", min=22)]
        out[9] = "".join(els)

    # 11 who we are
    if tl.has(11):
        s0 = S0(11)
        fl = L(D, 11, "founder_text")
        name_line = fl[1] if len(fl) > 1 else "Christian Dimene"
        ttl = fl[2] if len(fl) > 2 else ""
        creds = (fl[3] if len(fl) > 3 else "CMRP, CAMA, PMP, PSM").replace(" ", "").split(",")
        ph = f'<img class="founderph" src="data:image/jpeg;base64,{base64.b64encode(founder).decode()}">' if founder else '<div class="av">CD</div>'
        a8, a100, af = tl.word(11, X["flagship_cue"], fallback=tl.frac(11, 0.3)), tl.word(11, X["every_cue"], fallback=tl.frac(11, 0.45)), tl.word(11, X["founded_cue"], fallback=tl.frac(11, 0.75))
        els = [E(esc(X["who"]), 120, 160, 900, None, "up", s0 - 0.6, 0.6, "kick l"),
               E("Ascend Leadership Group", 120, 215, 1700, None, "up", s0 - 0.4, 0.7, "h2x"),
               E(esc(L(D, 11, "firm_text", 0)), 120, 330, 1650, None, "fade", s0 + 0.5, 0.7, "sub l fit", "height:96px", min=22),
               E(esc(X["weeks8"]), 120, 450, 720, None, "up", a8, 0.6, "big96", "font-size:130px"),
               E(esc(X["weeks8_text"].format(cert="CMRP")), 120, 590, 680, None, "up", a8 + 0.2, 0.6, "sx2"),
               E("", 860, 460, 2, 200, "fade", a100 - 0.2, 0.5, "hline", style="width:2px;height:200px"),
               counter(L(D, 11, "stat0_stat", 0) or "100%", 920, 450, 700, a100, 1.1, "big96", "font-size:130px"),
               E(esc(L(D, 11, "stat0_text", 0)), 920, 590, 760, None, "up", a100 + 0.2, 0.6, "sx2 fit", "height:80px", min=18),
               E("", 120, 730, 1680, 2, "growx", af - 0.3, 0.7, "hline", gw=100),
               E(f'{ph}<div><div class="nm">{esc(name_line)}</div><div class="ro">{esc(ttl)}</div><div class="tags">' + "".join(f"<span>{esc(c)}</span>" for c in creds) + "</div></div>",
                 120, 770, 1680, None, "up", af, 0.7, "founder", "padding:0")]
        out[11] = "".join(els)

    # 13 eight weeks with the camera
    if tl.has(13):
        s0 = S0(13)
        col = lambda i: 100 + i * 228
        wl = [(L(D, 13, f"w{i}_label", 0), L(D, 13, f"w{i}_text")) for i in range(8)]
        strip = lambda t: re.sub(r"\s*\d+$", "", t)
        z1 = tl.click(13, 1, s0 + 2) - 0.3
        z2 = tl.click(13, 2, z1 + 9) - 0.3
        w7 = tl.word(13, X["w7_cue"], fallback=z2 + 6, after=z2)
        z3 = (w7 or z2 + 6) - 0.3
        w8 = tl.click(13, 3, z3 + 3)
        z4 = tl.click(13, 4, w8 + 5) - 0.3
        g1 = X["w14_items"]
        g2 = [strip(x) for x in wl[5][1] if not x.lower().startswith("coaching")][:3]
        inner = [E(X["eight_weeks"], 0, 135, 1920, None, "up", s0 - 0.6, 0.7, "h", "font-size:78px", out=z1)]
        kinds = ["g"] * 4 + ["g2"] * 3 + ["am"]
        ph0 = (L(D, 13, "phase0_label", 0).split("·")[-1]).strip()
        ph1 = (L(D, 13, "phase1_label", 0).split("·")[-1]).strip()
        for i, (lab, lines) in enumerate(wl):
            sub = ph0 if i < 4 else ph1 if i < 6 else (strip(lines[0]) if lines else "")
            inner.append(E(f'<div class="wn">{esc(lab)}</div><div class="wl fit" style="max-height:44px" data-min="12">{esc(sub)}</div>', col(i), 260, 210, 104, "up", s0 - 0.4 + 0.1 * i, 0.5, f"wt {kinds[i]}"))
        inner += [E("", col(0) - 10, 250, 4 * 228 - 8, 124, "fade", z1 + 0.6, 0.5, "zring", out=z2),
                  E("", col(4) - 10, 250, 2 * 228 - 8, 124, "fade", z2 + 0.6, 0.5, "zring", out=z3),
                  E("", col(6) - 10, 250, 228 - 8, 124, "fade", z3 + 0.6, 0.5, "zring", out=w8),
                  E("", col(7) - 10, 250, 228 - 8, 124, "fade", w8, 0.5, "zring", out=z4)]
        prev = z1 + 0.8
        for k, t in enumerate(g1):
            at = tl.word(13, X["w14_cues"][k], fallback=prev + 1.2, after=z1) or prev + 1.2
            prev = at
            inner.append(E(f'<div class="zn">{k + 1}</div><div style="min-width:0;flex:1"><div class="zt fit" style="white-space:nowrap;height:30px" data-min="14">{esc(t)}</div><div class="zs">{esc(X["w14_subs"][k])}</div></div>', 92 + (k % 2) * 236, 410 + (k // 2) * 130, 228, 112, "up", at, 0.5, "zi", out=z2))
        inner += [E(f'<img src="{assets["portal"]}">', 582, 410, 392, 245, "up", z1 + 1.0, 0.6, "zlap", out=z2),
                  E(esc(X["portal_cap"]), 582, 667, 392, None, "fade", z1 + 1.3, 0.5, "zcap", out=z2)]
        prev = z2 + 0.6
        for k, t in enumerate(g2):
            at = tl.word(13, X["w56_cues"][k], fallback=prev + 1.2, after=z2) or prev + 1.2
            prev = at
            num = ["5", "6", "&#10003;"][k]
            inner.append(E(f'<div class="zn">{num}</div><div><div class="zt">{esc(t)}</div><div class="zs">{esc(X["w56_subs"][k])}</div></div>', 790, 410 + k * 112, 330, 96, "up", at, 0.5, "zi", out=z3))
        inner.append(E(f'<img src="{assets["quiz"]}">', 1180, 412, 480, 299, "up", z2 + 1.2, 0.6, "zlap", out=z3))
        w8b = tl.word(13, X["w8b_cue"], fallback=w8 + 2, after=w8) or w8 + 2
        l8 = wl[7][1]
        tile = lambda num, amber, t, sub: ('<div class="zn"' + (' style="background:#fdb338;color:#3b2a00"' if amber else '') + f'>{num}</div>'
                                           + f'<div style="min-width:0;flex:1"><div class="zt fit" style="height:58px;display:flex;align-items:center" data-min="14">{esc(t)}</div>'
                                           + (f'<div class="zs">{esc(sub)}</div>' if sub else '') + '</div>')
        inner += [E(tile("7", False, strip(wl[6][1][0]) if wl[6][1] else "", X["w7_sub"]), 1000, 400, 290, 122, "up", z3 + 0.6, 0.5, "zi", out=z4),
                  E(tile("8", True, l8[0] if l8 else "", ""), 1305, 400, 290, 122, "up", w8, 0.5, "zi", out=z4),
                  E(tile("&#9733;", True, l8[1] if len(l8) > 1 else "", X["w8b_sub"]), 1610, 400, 296, 122, "up", w8 + 0.35, 0.5, "zi", out=z4),
                  E(X["ready"], 1000, 580, 906, None, "up", z3 + 0.8, 0.6, "zbig", out=z4)]
        inner += [E(esc(X["hours"]), 0, 520, 1920, None, "up", z4 + 0.9, 0.6, "h", "font-size:92px"),
                  E(esc(X["start_chip"]), 0, 690, 940, None, "pop", tl.word(13, X["start_cue"], fallback=z4 + 2.5, after=z4) or z4 + 2.5, 0.6, "chip-g", "text-align:center;margin-left:0;justify-self:end;position:absolute;width:auto;right:980px;left:auto"),
                  E(esc(X["pause_chip"]), 990, 690, None, None, "pop", tl.word(13, X["pause_cue"], fallback=z4 + 4, after=z4) or z4 + 4, 0.6, "chip-a")]
        keys = [[0, 0, 0, 1920], [z1, 67, 195, 960], [z2, 760, 195, 960], [z3, 960, 195, 960], [z4, 0, 0, 1920]]
        out[13] = f'<div class="cam" data-keys="{json.dumps(keys)}">' + "".join(inner) + "</div>"

    # 14 proof
    if tl.has(14):
        s0 = S0(14)
        imgs = [assets["harold"], assets["marvin"], assets["angelico"]]
        els = [E(X["results"], 120, 135, 1100, None, "up", s0 - 0.6, 0.7, "h2 big"),
               counter(L(D, 14, "big_stat", 0) or "100%", 1290, 115, 520, tl.click(14, 0, s0 + 2), 1.2, "mega gr r"),
               E(esc(L(D, 14, "big_text", 0)), 1240, 325, 580, None, "fade", tl.click(14, 0, s0 + 2) + 0.5, 0.6, "sub r fit", "height:80px", min=18)]
        for i in range(3):
            ln = L(D, 14, f"story{i}_text")
            if len(ln) < 5:
                continue
            nm, before, after, big, bl = ln[:5]
            nm_short, _, nm_cred = nm.partition(",")
            at = tl.click(14, i + 1, s0 + 8 + 12 * i)
            x = 120 + i * 580
            els += [E(f'<img class="ph2" src="{imgs[i]}">', x, 430, 170, 170, "pop", at, 0.6),
                    E(f'{esc(nm_short)}<br><span style="color:var(--g2);font-size:24px">{esc(nm_cred.strip())}</span>', x + 195, 460, 330, None, "up", at + 0.15, 0.6, "anm2 fit", "height:110px", min=20),
                    counter(big, x, 630 + (84 - (84 if len(big) <= 10 else 46)) * 0.86, 500, at + 0.4, 1.0, "abig2 fit", "font-size:%dpx;white-space:nowrap;height:%dpx;letter-spacing:%dpx" % ((84, 92, -3) if len(big) <= 10 else (46, 52, -1))),
                    E(esc(bl), x, 725, 500, None, "up", at + 0.5, 0.6, "abl2 fit", "height:34px;white-space:nowrap", min=14),
                    E(f"{esc(before)} <b>{esc(after)}</b>", x, 770, 500, None, "up", at + 0.7, 0.6, "ab2 fit", "height:150px", min=18)]
            if i:
                els.append(E("", x - 40, 440, 2, 470, "fade", at, 0.5, "hline", style="width:2px;height:470px"))
        g = L(D, 14, "guarantee_text")
        if g:
            els.append(E(f"<b>{esc(g[0])} :</b> {esc(' '.join(g[1:]))}" if lang == "FR" else f"<b>{esc(g[0])}:</b> {esc(' '.join(g[1:]))}", 160, 950, 1600, 100, "up", tl.click(14, 4, s0 + 45), 0.7, "gcard banner sm fit", min=20))
        out[14] = "".join(els)

    # 15 investment
    if tl.has(15):
        s0 = S0(15)
        tiers = [i for i in range(3) if L(D, 15, f"tier{i}_label")]
        region_af = (doc.get("prices") or {}).get("region") == "AF"
        n = len(tiers)
        cw, gapw = 540, 40
        x0 = (1920 - (n * cw + (n - 1) * gapw)) / 2
        band = L(D, 15, "pay_band")
        cband = tl.click(15, 3, s0 + 18)
        disc = tl.word(15, ["discount"] if lang == "EN" else ["rabais"], fallback=cband + 3, after=cband) or cband + 3
        els = [title(esc(L(D, 15, "title", 0)), s0 - 0.6, 125, 70)]
        for k, i in enumerate(tiers):
            x = x0 + k * (cw + gapw)
            at = tl.click(15, k if n == 3 else k + 1, s0 + 2 + 5 * k)
            # the full guided program always carries the highlight and the Recommended badge (Christian, Dec 12, 2026)
            guided = bool(re.search(r"guid", L(D, 15, f"tier{i}_label", 0) or "", re.I))
            deck_tag = L(D, 15, "tier1_tag_label", 0) if i == 1 else (L(D, 15, "tier2_save_label", 0) if i == 2 else "")
            tag = X["recommended"] if guided else deck_tag   # Dec 22, 2026: Africa shows the same tags as CA/US
            hot = guided
            els.append(E((f'<div class="badge">{esc(tag)}</div>' if tag else "") + f'<div class="tierlbl">{esc(L(D, 15, f"tier{i}_label", 0))}</div>'
                         + f'<div class="pds fit" style="height:120px" data-min="16">{esc(" ".join(L(D, 15, f"tier{i}_text")))}</div>',
                         x, 260, cw, 600, "up", s0 + 0.2 + 0.25 * k, 0.7, "card price" + (" hot" if hot else "")))
            lp = L(D, 15, f"tier{i}_price_text", 0)
            sub = L(D, 15, f"tier{i}_sub_text", 0)
            m = NUM_RE.search(sub or "")
            disc_price = None
            if m and sub and lp and num_parts(lp) and m.group(0) not in lp:
                # "$3,300 with the $500 debrief discount" / "3 300 $ avec le rabais..." -> the first amount with its currency sign
                mm = re.match(r"^\s*(\$?\s?[\d\s  .,]*\d\s?\$?)", sub)
                disc_price = mm.group(1).strip() if mm else None
            if disc_price:
                rest = sub[len(re.match(r"^\s*\$?\s?[\d\s  .,]*\d\s?\$?", sub).group(0)):].strip()
                els += [E(esc(lp), x + 50, 540, cw - 100, None, "up", at + 0.3, 0.6, "lp"),
                        E("", x + 50, 540, cw - 100, None, "strike", disc + 0.25 * k, 0.5, "strk", style=f"margin-left:{(cw - 100 - 300) / 2:.0f}px"),
                        E(f"{esc(disc_price)}<small>{esc(rest)}</small>", x + 30, 650, cw - 60, None, "pop", disc + 0.25 * k + 0.3, 0.6, "dp fit", "height:190px", min=40)]
            else:
                els += [E(esc(lp), x + 30, 560, cw - 60, None, "pop", at + 0.3, 0.6, "dp fit", "height:120px;white-space:nowrap", min=40),
                        E(esc(sub), x + 30, 690, cw - 60, None, "fade", at + 0.5, 0.6, "pds fit", "height:70px", min=14)]
        if band:
            els.append(E(f"<b>{esc(band[0])}</b>" + ("<br>" + esc(" ".join(band[1:])) if len(band) > 1 else ""), 160, 900, 1600, 140, "up", cband, 0.7, "gcard banner sm fit", min=16))
        out[15] = "".join(els)

    # 16 next step
    if tl.has(16):
        s0 = S0(16)
        els = [title(esc(L(D, 16, "title", 0)), s0 - 0.6), E("", 330, 357, 1260, 6, "growx", s0 - 0.2, 1.4, "tl", gw=100)]
        for i in range(3):
            ln = L(D, 16, f"step{i}_text")
            if not ln:
                continue
            xc = 330 + i * 630
            at = tl.click(16, i, s0 + 2 + 6 * i)
            els += [E(f"{i + 1}", xc - 60, 300, 120, 120, "pop", at, 0.6, "tn" + (" am" if i == 0 else "")),
                    E(esc(ln[0]), xc - 270, 450, 540, None, "up", at + 0.15, 0.6, "tt fit", "height:96px", min=24),
                    E(esc(" ".join(ln[1:])), xc - 260, 555, 520, None, "up", at + 0.3, 0.6, "ts fit", "height:120px", min=18)]
        cta = L(D, 16, "cta_text")
        ca = tl.click(16, 3, s0 + 18)
        els += [E(f"<i>&#10003;</i><span>{esc(cta[0] if cta else X['booked'])}</span>", 0, 740, None, 130, "pop", ca, 0.7, "okbadge", "left:50%;transform-origin:center;margin-left:-430px;width:860px"),
                E(esc(" ".join(cta[1:])) if len(cta) > 1 else "", 0, 900, 1920, None, "up", ca + 0.5, 0.6, "sub")]
        out[16] = "".join(els)

    # 17 thanks
    if tl.has(17):
        s0 = S0(17)
        out[17] = "".join([E(X["thanks"].format(name=esc(first)) if use_name else esc(X["thanks_noname"]), 0, 330, 1920, None, "up", s0 - 0.5, 0.8, "h", "font-size:130px"),
                           E(esc(X["attached"]), 0, 540, 1920, None, "up", tl.click(17, 0, s0 + 0.5) + 1.0, 0.6, "sub"),
                           E(esc(L(D, 17, "outro_title", 0)), 0, 620, 1920, None, "up", tl.click(17, 1, s0 + 5), 0.6, "sub gr")])

    # assemble: scenes and chapters
    order = [s for s in [1, 2, 3, 4, 5, 6, 8, 9, 11, 13, 14, 15, 16, 17] if s in out]
    ch_of = {1: 0, 2: 0, 3: 1, 4: 1, 5: 2, 6: 2, 8: 3, 9: 3, 11: 4, 13: 4, 14: 5, 15: 5, 16: 5, 17: 5}
    chapters = [c.format(cert=cert) for c in X["chapters"]]
    if cama:
        chapters[5] = X["chapters_cama_last"]
    used = sorted({ch_of[s] for s in order})
    remap = {c: k for k, c in enumerate(used)}
    first_slide = lambda s: 9 if s == 9 and tl.has(9) else (10 if s == 9 else s)
    starts = [0.0] + [tl.start(first_slide(s)) - 1.0 for s in order[1:]]
    outro_a = tl.end + 1.0
    scenes, body = [], ""
    for k, s in enumerate(order):
        a, b = starts[k], (starts[k + 1] if k + 1 < len(order) else outro_a)
        scenes.append({"slide": s, "a": round(a, 3), "b": round(b, 3), "ch": remap[ch_of[s]]})
        body += f'<div class="scene" data-a="{a:.3f}" data-b="{b:.3f}" data-ch="{remap[ch_of[s]]}">{out[s]}</div>'
    logo = assets["logo"]
    body += (f'<div class="scene outro" data-a="{outro_a:.3f}" data-b="99999" data-ch="-1">'
             f'<img src="{logo}" class="el" data-fx="pop" data-at="{outro_a + 0.3:.3f}" data-d="0.8" style="left:560px;top:380px;width:800px">'
             f'<div class="el sub" data-fx="fade" data-at="{outro_a + 1.2:.3f}" data-d="0.7" style="left:0;top:640px;width:1920px">{esc(X["tagline"])}</div></div>')
    total = outro_a + 7.6 + 0.4
    chap = "".join(f'<div class="seg" data-i="{i}">{esc(chapters[c])}</div>' for i, c in enumerate(used))
    css = open(os.path.join(V2DIR, "style.css")).read()
    js = open(os.path.join(V2DIR, "engine.js")).read()
    page = (f'<!doctype html><html lang="{lang.lower()}"><head><meta charset="utf-8"><style>{css}</style></head><body>'
            f'<div id="bg"></div><div id="bokeh"></div><svg id="net" width="1920" height="1080"></svg>'
            f'<div id="chap">{chap}</div><div id="stage">{body}</div><script>{js}</script></body></html>')
    return page, scenes, total, tl, outro_a
