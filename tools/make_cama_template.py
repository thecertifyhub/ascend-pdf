"""Builds the CAMA roadmap decks (templates/roadmap_cama_en.pptx, roadmap_cama_fr.pptx) from the approved CMRP decks.

The CAMA roadmap mirrors the CMRP roadmap slide for slide (Christian, Dec 6, 2026). What changes:
  5   the target certification line (asset management credential, the CAMA)
  7   the bridge line (the CAMA certification)
  8   About the CAMA (WPiAM, ISO/IEC 17024, ISO 55001, the CMRP-to-CAMA gap exam, 40 subjects)
  9   the five CAMA pillars (plain-language grouping of the 7 GFMAM Landscape groups) instead of the CMRP pillars
  10  the five CAMA pillar labels
  11  flagship line (the CAMA program follows the CMRP model)
  13  week 8 = CAMA exam
  15  tier texts (guided CAMA, CAMA + PMP), tag RECOMMENDED only (no CAMA sales history yet); the builder hides the self-paced tier
  16  "both options"
Slide 14 (proof) stays in the file and is dropped by the builder until CAMA results exist.
Run: python3 tools/make_cama_template.py  (rewrites both CAMA decks)."""
import copy, os, sys
from pptx import Presentation
from pptx.oxml.ns import qn

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EMU = 914400

# Five pillars in plain language (Christian, Dec 6, 2026), covering the 7 groups of the GFMAM Asset Management Landscape:
# 1 = Context and Stakeholders + Planning; 2 = Planning (decisions, life cycle value) + Governance (risk); 3 = Delivery + Value
# Realization; 4 = Data and Information; 5 = Governance + Leadership and People.
PILLARS = {
    "EN": [("Strategic Alignment and Planning", "Turning business objectives and stakeholder needs into long-term asset plans."),
           ("Risk-Based Decisions", "Choosing what to do with each asset by weighing cost, risk and performance over its whole life."),
           ("Value-Driven Asset Life Cycle Activities", "Acquiring, operating, maintaining and renewing assets so they deliver measurable value."),
           ("Data for Informed Decisions", "Deciding what asset data the organization needs, and turning it into decisions."),
           ("Leadership, Governance and Culture", "The policy, system, people and change that make asset management last.")],
    "FR": [("Alignement stratégique et planification", "Traduire les objectifs de l'organisation et les besoins des parties prenantes en plans d'actifs à long terme."),
           ("Décisions fondées sur le risque", "Choisir quoi faire de chaque actif en pesant le coût, le risque et la performance sur toute sa vie."),
           ("Activités du cycle de vie axées sur la valeur", "Acquérir, exploiter, entretenir et renouveler les actifs pour qu'ils créent une valeur mesurable."),
           ("Données pour des décisions éclairées", "Déterminer les données sur les actifs dont l'organisation a besoin, et en tirer des décisions."),
           ("Leadership, gouvernance et culture", "La politique, le système, les personnes et le changement qui font durer la gestion des actifs.")],
}

TXT = {
    "EN": {
        5: {"r2_market_text": ["A recognized asset management credential, such as the CAMA."]},
        7: {"bridge_text": ["The CAMA certification, a clear structure and private mentoring bring the three together."]},
        8: {"eyebrow": ["07 · ABOUT THE CAMA"], "title": ["Certified Asset Management Assessor"],
            "quote_text": [("WPiAM describes the CAMA as ", "a globally recognized credential that demonstrates an individual's expertise in asset management assessment.")],
            "ansi_text": ["It is awarded under ISO/IEC 17024, the international standard for certifying people, and tests the knowledge defined by the GFMAM competency specification for ISO 55001 assessors."],
            "smrp_text": ["WPiAM: World Partners in Asset Management. GFMAM: Global Forum on Maintenance and Asset Management. Source: wpiam.com."],
            "st0_stat": ["ISO"], "st0_text": ["ISO/IEC 17024 certification, aligned with ISO 55001"],
            "st1_stat": ["70"], "st1_text": ["questions in the CMRP-to-CAMA gap exam, instead of the full exam"],
            "st2_stat": ["5"], "st2_text": ["pillars we coach, covering the 40 subjects of asset management"]},
        9: {"eyebrow": ["08 · THE FIVE PILLARS"], "title": ["What a CAMA is expected to master"],
            "pentagon_text": ["CAMA", "Competent in all five"],
            "competent_text": ["Once CAMA certified, you are recognized as competent in all five."]},
        10: {"sub_text": ["The pillars measure asset management: the layer that sits on top of your maintenance and reliability expertise."]},
        11: {"value_text": ["We help maintenance, reliability and asset management professionals earn the credentials that open senior roles, and position them so the market sees it. Our flagship: an 8-week private CMRP mentoring program. Our CAMA program follows the same model."]},
        13: {"w7_text": ["CAMA exam", "Market positioning"]},
        15: {"tier1_tag_label": ["RECOMMENDED"], "tier1_text": ["The full course, 8 exam simulators, the CAMA exam fee, career positioning, a private mentor throughout, and one coached resit if needed."],
             "tier2_text": ["CAMA plus PMP. Two guided programs, with a done-for-you resume and LinkedIn rewrite."]},
        16: {"step1_text": ["Unlock your $500 discount", "It applies to both options, during the debrief."]},
    },
    "FR": {
        5: {"r2_market_text": ["Une certification reconnue en gestion des actifs, comme le CAMA."]},
        7: {"bridge_text": ["La certification CAMA, une structure claire et un mentorat privé réunissent les trois."]},
        8: {"eyebrow": ["07 · À PROPOS DU CAMA"], "title": ["Certified Asset Management Assessor"],
            "quote_text": [("WPiAM décrit le CAMA comme ", "une certification reconnue mondialement, qui atteste l'expertise d'une personne en évaluation de la gestion des actifs.")],
            "ansi_text": ["Elle est décernée selon la norme ISO/IEC 17024, la norme internationale de certification des personnes, et évalue les connaissances définies par la spécification de compétences du GFMAM pour les évaluateurs ISO 55001."],
            "smrp_text": ["WPiAM : World Partners in Asset Management. GFMAM : Global Forum on Maintenance and Asset Management. Source : wpiam.com."],
            "st0_stat": ["ISO"], "st0_text": ["Certification ISO/IEC 17024, alignée sur ISO 55001"],
            "st1_stat": ["70"], "st1_text": ["questions à l'examen passerelle CMRP vers CAMA, au lieu de l'examen complet"],
            "st2_stat": ["5"], "st2_text": ["piliers que nous travaillons, couvrant les 40 sujets de la gestion des actifs"]},
        9: {"eyebrow": ["08 · LES CINQ PILIERS"], "title": ["Ce qu'un CAMA doit maîtriser"],
            "pentagon_text": ["CAMA", "Compétent dans les cinq"],
            "competent_text": ["Une fois certifié CAMA, vous êtes reconnu compétent dans les cinq."]},
        10: {"sub_text": ["Les piliers mesurent la gestion des actifs : la couche qui s'ajoute à votre expertise en maintenance et fiabilité."]},
        11: {"value_text": ["Nous aidons les professionnels de la maintenance, de la fiabilité et de la gestion des actifs à obtenir les certifications qui ouvrent les postes de haut niveau, et à se positionner pour que le marché le voie. Notre programme phare : un mentorat privé CMRP de 8 semaines. Notre programme CAMA suit le même modèle."]},
        13: {"w7_text": ["Examen CAMA", "Positionnement sur le marché"]},
        15: {"tier1_tag_label": ["RECOMMANDÉ"], "tier1_text": ["Le cours complet, 8 simulateurs d'examen, les frais d'examen CAMA, le positionnement de carrière, un mentor privé tout au long du programme et une reprise accompagnée au besoin."],
             "tier2_text": ["CAMA plus PMP. Deux programmes guidés, avec la réécriture de votre CV et de votre profil LinkedIn."]},
        16: {"step1_text": ["Débloquez votre rabais de 500 $", "Il s'applique aux deux options, pendant le débriefing."]},
    },
}


def by_name(slide):
    return {sh.name: sh for sh in slide.shapes}


def set_paras(shape, lines):
    """One entry per paragraph; keeps each paragraph's first-run format. A (plain, bold) tuple keeps two runs."""
    body = shape.text_frame._txBody
    ps = body.findall(qn("a:p"))
    while len(ps) < len(lines):
        new = copy.deepcopy(ps[-1]); ps[-1].addnext(new); ps.append(new)
    for extra in ps[len(lines):]:
        body.remove(extra)
    for p, line in zip(ps, lines):
        runs = p.findall(qn("a:r"))
        if isinstance(line, tuple):
            while len(runs) < len(line):
                r = copy.deepcopy(runs[-1]); runs[-1].addnext(r); runs.append(r)
            for r, t in zip(runs, line):
                r.find(qn("a:t")).text = t
            for r in runs[len(line):]:
                p.remove(r)
        else:
            runs[0].find(qn("a:t")).text = line
            for r in runs[1:]:
                p.remove(r)


def next_id(slide):
    return max(int(c.get("id")) for c in slide._element.iter(qn("p:cNvPr"))) + 1


def clone_shape(slide, src, name):
    el = copy.deepcopy(src._element)
    nv = el.find(".//" + qn("p:cNvPr"))
    nid = next_id(slide)
    nv.set("id", str(nid)); nv.set("name", name)
    src._element.getparent().append(el)
    return nid, [sh for sh in slide.shapes if sh.name == name][0]


def groups_of(slide):
    t = slide._element.find(qn("p:timing"))
    main = [c for c in t.iter(qn("p:cTn")) if c.get("nodeType") == "mainSeq"][0]
    return t, main.find(qn("p:childTnLst"))


def max_ctn(t):
    return max(int(c.get("id")) for c in t.iter(qn("p:cTn")))


def clone_group(slide, src_index, spid_map, insert_at=None):
    """Copy click group src_index, retargeted through spid_map {old spid: new spid}; ids renumbered."""
    t, lst = groups_of(slide)
    src = lst.findall(qn("p:par"))[src_index]
    g = copy.deepcopy(src)
    nid = max_ctn(t) + 1
    for c in g.iter(qn("p:cTn")):
        c.set("id", str(nid)); nid += 1
    for st in g.iter(qn("p:spTgt")):
        st.set("spid", str(spid_map.get(st.get("spid"), st.get("spid"))))
    pars = lst.findall(qn("p:par"))
    if insert_at is None or insert_at >= len(pars):
        lst.append(g)
    else:
        pars[insert_at].addprevious(g)
    bl = t.find(qn("p:bldLst"))
    if bl is not None:
        for b in list(bl.findall(qn("p:bldP"))):
            if b.get("spid") in spid_map:
                nb = copy.deepcopy(b); nb.set("spid", str(spid_map[b.get("spid")])); bl.append(nb)


def add_to_group(slide, index, src_spids, spid_map):
    """Add effects for new shapes to an existing click group, copied from the effects of src_spids."""
    t, lst = groups_of(slide)
    grp = lst.findall(qn("p:par"))[index]
    inner = grp.find(qn("p:cTn")).find(qn("p:childTnLst")).find(qn("p:par")).find(qn("p:cTn")).find(qn("p:childTnLst"))
    nid = max_ctn(t) + 1
    for eff in list(inner.findall(qn("p:par"))):
        tg = {s.get("spid") for s in eff.iter(qn("p:spTgt"))}
        if tg & set(src_spids):
            for old in tg & set(src_spids):
                e2 = copy.deepcopy(eff)
                for c in e2.iter(qn("p:cTn")):
                    c.set("id", str(nid)); nid += 1
                for st in e2.iter(qn("p:spTgt")):
                    st.set("spid", str(spid_map[old]))
                inner.append(e2)
    bl = t.find(qn("p:bldLst"))
    if bl is not None:
        for b in list(bl.findall(qn("p:bldP"))):
            if b.get("spid") in spid_map:
                nb = copy.deepcopy(b); nb.set("spid", str(spid_map[b.get("spid")])); bl.append(nb)


def slide9(slide, lang):
    S = by_name(slide)
    for i, (head, desc) in enumerate(PILLARS[lang]):
        set_paras(S[f"l{i}_text"], [head, desc])


def slide10(slide, lang):
    S = by_name(slide)
    for i, (head, _) in enumerate(PILLARS[lang]):
        set_paras(S[f"p{i}_label"], [head])


def build(lang):
    prs = Presentation(os.path.join(HERE, "templates", f"roadmap_{lang.lower()}.pptx"))
    for n, edits in TXT[lang].items():
        S = by_name(prs.slides[n - 1])
        for k, lines in edits.items():
            set_paras(S[k], lines)
    slide9(prs.slides[8], lang)
    slide10(prs.slides[9], lang)
    out = os.path.join(HERE, "templates", f"roadmap_cama_{lang.lower()}.pptx")
    prs.save(out)
    print("wrote", out)


if __name__ == "__main__":
    for lang in (sys.argv[1:] or ["EN", "FR"]):
        build(lang)
