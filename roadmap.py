"""Free Roadmap builder: approved roadmap JSON -> personalized PPTX (+ PDF via LibreOffice).

The template (templates/roadmap_<lang>.pptx) is the approved 17-slide deck. Every text box has a
stable name (row0_target_text, p2_bar, ...). The builder only rewrites text, bar widths, chip colours
and hides or drops what a lead's case does not use, so the design and animations stay intact.
"""
import copy, math, os, re, subprocess, tempfile, datetime
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Pt
from pptx.oxml.ns import qn

HERE = os.path.dirname(os.path.abspath(__file__))
TEMPLATES = os.path.join(HERE, "templates")

RED, AMBER, GREEN = "C2463A", "E0A526", "2E7D4F"
CHIP = {  # fill, line/text
    "on_track": ("DCEBE1", "2E7D4F"),
    "in_progress": ("FBF0D9", "B7860F"),
    "not_started": ("F6E3E0", "C2463A"),
}
REGION = {
    "EN": {"CA": "Canada", "ON": "Ontario", "QC": "Quebec", "AB": "Alberta", "BC": "British Columbia", "SK": "Saskatchewan", "MB": "Manitoba", "US": "United States"},
    "FR": {"CA": "Canada", "ON": "Ontario", "QC": "Québec", "AB": "Alberta", "BC": "Colombie-Britannique", "SK": "Saskatchewan", "MB": "Manitoba", "US": "États-Unis"},
}
OCC_SHORT = {
    "EN": {"72410": "Automotive tech", "72400": "Industrial mechanic", "72020": "Maintenance supervisor",
           "70012": "Maintenance manager", "21301": "Engineer", "72201": "Industrial electrician",
           "22310": "Electrical technician", "22301": "Mechanical technician",
           "72100": "Machinist", "90010": "Manufacturing manager", "00015": "Senior operations executive"},
    "FR": {"72410": "Technicien automobile", "72400": "Mécanicien industriel", "72020": "Superviseur de maintenance",
           "70012": "Gestionnaire de maintenance", "21301": "Ingénieur", "72201": "Électricien industriel",
           "22310": "Technicien en génie électrique", "22301": "Technicien en génie mécanique",
           "72100": "Machiniste", "90010": "Directeur de production", "00015": "Cadre supérieur des opérations"},
}
FAMILY = {
    "EN": {"specialist": "Maintenance Specialist", "supervisor": "Maintenance Supervisor", "planner": "Maintenance Planner",
           "reliability_engineer": "Reliability Engineer", "manager": "Maintenance Manager", "asset_management": "Asset Management Specialist",
           "senior_manager": "Senior Operations Executive"},
    "FR": {"specialist": "Spécialiste en maintenance", "supervisor": "Superviseur de maintenance", "planner": "Planificateur de maintenance",
           "reliability_engineer": "Ingénieur fiabilité", "manager": "Gestionnaire de maintenance", "asset_management": "Spécialiste en gestion des actifs",
           "senior_manager": "Cadre supérieur des opérations"},
}
# What employers ask for, per role family: (technical expertise, experience)
ASK = {
    "EN": {
        "specialist": ("Troubleshooting of electrical, mechanical and hydraulic systems; preventive and predictive maintenance.",
                       "Hands-on maintenance of equipment, with work orders, safety and teams."),
        "supervisor": ("Sound technical judgment across trades, plus maintenance indicators, safety programs and the maintenance system (CMMS).",
                       "Several years in maintenance, including leading a crew or a shift."),
        "planner": ("Work planning and scheduling, job estimates, parts and the maintenance system (CMMS).",
                    "Hands-on maintenance experience and coordination of work across trades."),
        "reliability_engineer": ("Failure analysis, root cause analysis, criticality and predictive maintenance programs.",
                                 "Several years improving equipment reliability, usually with an engineering background."),
        "manager": ("Maintenance strategy, budgets, performance indicators and the management of people and contractors.",
                    "Years of maintenance leadership, from supervision to department level."),
        "asset_management": ("Lifecycle cost, risk-based decisions, criticality and the asset management system (ISO 55000).",
                             "Experience in reliability or maintenance engineering at plant or fleet level."),
    },
    "FR": {
        "specialist": ("Diagnostic des systèmes électriques, mécaniques et hydrauliques; maintenance préventive et prédictive.",
                       "Maintenance d'équipements sur le terrain, avec bons de travail, sécurité et équipes."),
        "supervisor": ("Un solide jugement technique multimétier, les indicateurs de maintenance, la sécurité et la GMAO.",
                       "Plusieurs années en maintenance, dont la direction d'une équipe ou d'un quart."),
        "planner": ("Planification et ordonnancement des travaux, estimations, pièces et GMAO.",
                    "Une expérience terrain en maintenance et la coordination de travaux multimétiers."),
        "reliability_engineer": ("Analyse de défaillances et des causes racines, criticité et programmes de maintenance prédictive.",
                                 "Plusieurs années à améliorer la fiabilité des équipements, souvent avec une formation d'ingénieur."),
        "manager": ("Stratégie de maintenance, budgets, indicateurs de performance et gestion des équipes et des sous-traitants.",
                    "Des années de leadership en maintenance, de la supervision à la direction d'un service."),
        "asset_management": ("Coût sur le cycle de vie, décisions fondées sur le risque, criticité et système de gestion des actifs (ISO 55000).",
                             "Une expérience en ingénierie de fiabilité ou de maintenance, à l'échelle d'une usine ou d'un parc."),
    },
}
TXT = {
    "EN": {
        "prepared": "Prepared for {name}",
        "prepared_date": "Prepared for {name}",
        "path_to": "Your path to",
        "role": "ROLE", "employer": "EMPLOYER AND LOCATION", "location_only": "LOCATION", "today_past": "MOST RECENT ROLE", "employer_past": "LAST EMPLOYER AND LOCATION", "experience": "EXPERIENCE",
        "credentials": "CREDENTIALS", "industry": "INDUSTRY", "location": "LOCATION",
        "m_title_gap": "Your next role pays more", "m_title_range": "What the market pays for your next role",
        "wage_data": "{period} wage data",
        "gap_label": "THE DIFFERENCE OVER A YEAR",
        "gap_text": "more a year at full-time hours, for the experience you already have, applied at the next level.",
        "range_label": "MEDIAN PAY FOR THE ROLE",
        "range_stat": "{amt}/h",
        "invest_title_short": "Three ways to get there faster with us",
        "exp_years": "{y}+ years in {ind}",
        "range_text": "median hourly wage for a {role} {rin}, {period}.",
        "demand_nat": "{openings} openings\nexpected in Canada for this occupation, {period}.",
        "demand_prov": "{rating}\nJob Bank outlook {rin}, {period}.",
        "source": "Median hourly wages, Job Bank (Government of Canada), {periods}. {occs}. Retrieved {retrieved}.",
        "source_postings": "Median of the midpoints of the salary ranges posted in {cn} {cur} and {tn} {tgt} job postings by industrial employers {rin} (manufacturing, processing, mining), past 6 months. Job boards Indeed and ZipRecruiter, compiled {when}.",
        "source_titles": "Average salaries reported by professionals in Canada ({cur}: {cn} salaries; {tgt}: {tn} salaries), shown as hourly equivalents (2,080 hours a year). Indeed Canada, retrieved {retrieved}.",
        "source_us": "Median hourly wages in US dollars, U.S. Bureau of Labor Statistics (OEWS), May {periods}. {occs}. Retrieved {retrieved}.",
        "d0_text": "job openings a year in Canada in this field, on average ({period} projection)",
        "d4_title": "A role the market needs every year",
        "top_stat": "Up to {amt}/h",
        "top_text": "at the top of the range for a {role} {rin}, {period}.",
        "d1_text": "of those openings come from retirements, as experienced people leave",
        "d2_text_fewer": "new job seekers a year on average, fewer than the openings",
        "d2_text_more": "new job seekers a year on average, about as many as the openings",
        "concl_shortage": "Federal outlook: a {c}.\nEmployers will compete for qualified people. A recognized credential is how they identify you as one of them.",
        "concl_balance": "Federal outlook: supply and demand in balance.\nEmployers can choose. A recognized credential is how you stand out among qualified candidates.",
        "cops_source": "Source: Canadian Occupational Projection System (COPS), Employment and Social Development Canada, projections {period} for NOC {code}.",
        "us_d0": "job openings a year in the United States in this field, on average ({period} projection)",
        "us_d1": "job growth over ten years, versus {all} for all occupations",
        "us_d2": "openings over the decade, from growth and from people who retire or change careers",
        "us_up": "Faster growth than the average occupation.\nEmployers will compete for qualified people. A recognized credential helps them recognize you.",
        "us_flat": "Steady demand, with openings every year from growth and replacement.\nA recognized credential helps you stand out among qualified candidates.",
        "us_source": "Source: U.S. Bureau of Labor Statistics, Employment Projections {period}{soc}.",
        "prov_title": "A role employers are looking for",
        "prov_text": "{n} out of 5 stars {rin}, Job Bank, {period}",
        "prov_text_else": "Elsewhere in Canada: {n} out of 5 stars {rin}, Job Bank, {period}",
        "stars": {5: "Very good", 4: "Good", 3: "Moderate", 2: "Limited", 1: "Very limited"},
        "prov_concl": "Job Bank rates the job outlook of each occupation from 1 to 5 stars, by province.\nWhere it is good, employers compete for qualified people. A recognized credential helps them recognize you.",
        "prov_concl_mod": "Job Bank rates the job outlook of each occupation from 1 to 5 stars, by province.\nWhere it is moderate, employers can choose. A recognized credential helps you stand out.",
        "prov_title_mod": "Demand for this role",
        "prov_source": "Source: Job Bank outlook ratings (Government of Canada), {period}, NOC {code}.",
        "cert_none": "{cred}. No maintenance and reliability credential yet.",
        "cert_none_bare": "No maintenance and reliability credential yet.",
        "cert_progress": "{cred}. Maintenance and reliability certification in progress.",
        "chip": {"on_track": "In place", "in_progress": "In progress", "not_started": "To develop"},
        "chip_cert_missing": "To obtain",
        "bottom_both": "Your expertise and experience already meet the bar. A recognized certification makes them visible to employers.",
        "bottom_one": "Structured learning and a recognized certification close the rest, and make your profile visible to employers.",
        "bottom_none": "Build the expertise, structure your experience, and prove it with a recognized certification.",
        "score": "{s}/10", "status": {"red": "TO STRENGTHEN", "yellow": "DEVELOPING", "green": "ON TRACK"},
        "invest_title": "Three ways to get to {role} faster with us",
        "money": lambda v, cents=False: ("${:,.2f}" if cents else "${:,.0f}").format(v),
        "sub": "{amt} with the {disc} debrief discount",
        "save": "SAVE {amt}",
        "af": {
            "label": ["SELF-PACED", "SELF-PACED + GROUP COACHING", "FULL GUIDED PROGRAM"],
            "tag": "RECOMMENDED",
            "badge": "EXAM INCLUDED",
            "sub_fixed": "One price. Exam fee not included.",
            "pay_band": ["The {disc} discount on the full guided program is offered during your 15-minute roadmap debrief.", "Prices in {cur}. Payment plans available."],
            "roi_band": ["The {disc} discount on the full guided program is offered during your 15-minute roadmap debrief.", "Based on the wage gap shown earlier. Prices in {cur}. Payment plans available."],
            "text": ["The full course, quizzes and exam simulators for 6 months, at your own pace, with email support.",
                     "Everything in self-paced, plus a live 1-hour group coaching session every week for 12 weeks.",
                     "A private mentor throughout, career positioning, the CMRP exam fee and a pass guarantee or your money back."],
        },
        "pay_band": ["The {disc} discount is offered during your 15-minute roadmap debrief.", "Prices in {cur}. Payment plans available."],
        "cur": {"CAD": "Canadian dollars", "USD": "US dollars"},
        "roi": "The guided program pays for itself in {a} to {b} months in your new role.",
        "roi_one": "The guided program pays for itself in about {a} month{s} in your new role.",
        "roi_band": ["The {disc} discount is offered during your 15-minute roadmap debrief.", "Based on the wage gap shown earlier. Prices in {cur}. Payment plans available."],
        "step0": "Your 15-minute roadmap debrief\nAlready in your calendar. We answer your questions and confirm your path.",
        "cta": "Your debrief is booked\nCome with your questions.",
        "live": {
            "lock": "Reserve your spot with a {dep} deposit by {date} to lock the {disc} discount.",
            "plan": "Full guided program: {g} instead of {full}. Balance of {bal} in {n} {freq} payments of {inst}. Price locked, flexible start date. Prices in {cur}.",
            "corp": "Employer sponsored: {c} + tax, invoiced to your organization.",
            "freq": {"biweekly": "bi-weekly", "monthly": "monthly"},
            "step0": "Reserve your spot with a {dep} deposit\nBy {date}. It locks the {disc} discount and your price.",
            "step1": "Pay the balance in installments\n{n} {freq} payments of {inst}, charged automatically.",
            "step2": "Choose your start date\nYou begin when you are ready. Your price stays locked.",
            "cta": "Your price is locked once your deposit is in\nDeposit deadline: {date}.",
            "outro": "Thank you for our conversation.",
            "sub": "{amt} with the {disc} discount",
            "title2": "Two ways to get to {role} faster with us", "title2_short": "Two ways to get there faster with us",
            "guided_text": "The complete course and exam simulators, plus career positioning, a pass guarantee or your money back, and a private mentor throughout the program.",
        },
        "kstat": lambda a, b: (f"${a}K" if a == b else f"${a}K to ${b}K"),
    },
    "FR": {
        "prepared": "Préparé pour {name}",
        "path_to": "Votre prochain poste :",
        "role": "POSTE", "employer": "EMPLOYEUR ET LIEU", "location_only": "LIEU", "today_past": "DERNIER POSTE", "employer_past": "DERNIER EMPLOYEUR ET LIEU", "experience": "EXPÉRIENCE",
        "credentials": "TITRES ET CERTIFICATIONS", "industry": "INDUSTRIE", "location": "LIEU",
        "m_title_gap": "Votre prochain poste paie davantage", "m_title_range": "Ce que le marché paie pour votre prochain poste",
        "wage_data": "Données salariales {period}",
        "gap_label": "LA DIFFÉRENCE SUR UN AN",
        "gap_text": "de plus par année à temps plein, pour l'expérience que vous avez déjà, appliquée au niveau suivant.",
        "range_label": "SALAIRE MÉDIAN DU POSTE",
        "range_stat": "{amt}/h",
        "invest_title_short": "Trois façons d'y arriver plus vite avec nous",
        "exp_years": "Plus de {y} ans en {ind}",
        "range_text": "salaire horaire médian pour le poste {de_role} {rin}, {period}.",
        "demand_nat": "{openings} postes\nà pourvoir prévus au Canada pour cette profession, {period}.",
        "demand_prov": "{rating}\nPerspectives de Guichet-Emplois {rin}, {period}.",
        "source": "Salaires horaires médians, Guichet-Emplois (gouvernement du Canada), {periods}. {occs}. Consulté le {retrieved}.",
        "source_postings": "Médiane des points milieux des fourchettes salariales affichées dans {cn} offres de {cur} et {tn} offres de {tgt} d'employeurs industriels {rin} (fabrication, transformation, mines), 6 derniers mois. Sites d'emploi Indeed et ZipRecruiter, compilé le {when}.",
        "source_titles": "Salaires moyens déclarés par des professionnels au Canada ({cur} : {cn} salaires; {tgt} : {tn} salaires), en équivalent horaire (2 080 heures par année). Indeed Canada, consulté le {retrieved}.",
        "source_us": "Salaires horaires médians en dollars américains, U.S. Bureau of Labor Statistics (OEWS), mai {periods}. {occs}. Consulté le {retrieved}.",
        "d0_text": "postes à pourvoir par année au Canada dans ce domaine, en moyenne (projection {period})",
        "d4_title": "Un poste dont le marché a besoin chaque année",
        "top_stat": "Jusqu'à {amt}/h",
        "top_text": "dans le haut de l'échelle pour le poste {de_role} {rin}, {period}.",
        "d1_text": "de ces postes proviennent de départs à la retraite de personnes expérimentées",
        "d2_text_fewer": "nouveaux chercheurs d'emploi par année en moyenne, moins que les postes à pourvoir",
        "d2_text_more": "nouveaux chercheurs d'emploi par année en moyenne, à peu près autant que les postes à pourvoir",
        "concl_shortage": "Perspectives fédérales : un risque modéré de pénurie de main-d'œuvre.\nLes employeurs devront se disputer les personnes qualifiées. Une certification reconnue leur permet de vous identifier comme l'une d'elles.",
        "concl_balance": "Perspectives fédérales : l'offre et la demande sont en équilibre.\nLes employeurs peuvent choisir. Une certification reconnue vous permet de vous démarquer parmi les candidats qualifiés.",
        "cops_source": "Source : Système de projection des professions au Canada (SPPC), Emploi et Développement social Canada, projections {period} pour la CNP {code}.",
        "us_d0": "postes à pourvoir par année aux États-Unis dans ce domaine, en moyenne (projection {period})",
        "us_d1": "de croissance des emplois sur dix ans, contre {all} pour l'ensemble des professions",
        "us_d2": "postes à pourvoir sur la décennie, liés à la croissance et aux départs à la retraite ou vers d'autres carrières",
        "us_up": "Une croissance plus rapide que la moyenne des professions.\nLes employeurs se disputeront les personnes qualifiées. Une certification reconnue les aide à vous identifier.",
        "us_flat": "Une demande stable, avec des postes à pourvoir chaque année grâce à la croissance et au remplacement.\nUne certification reconnue vous permet de vous démarquer parmi les candidats qualifiés.",
        "us_source": "Source : U.S. Bureau of Labor Statistics, Employment Projections {period}{soc}.",
        "prov_title": "Un poste que les employeurs recherchent",
        "prov_text": "{n} étoiles sur 5 {rin}, Guichet-Emplois, {period}",
        "prov_text_else": "Ailleurs au Canada : {n} étoiles sur 5 {rin}, Guichet-Emplois, {period}",
        "stars": {5: "Très bonnes", 4: "Bonnes", 3: "Modérées", 2: "Limitées", 1: "Très limitées"},
        "prov_concl": "Guichet-Emplois note les perspectives d'emploi de chaque profession de 1 à 5 étoiles, par province.\nLà où elles sont bonnes, les employeurs se disputent les personnes qualifiées. Une certification reconnue les aide à vous identifier.",
        "prov_concl_mod": "Guichet-Emplois note les perspectives d'emploi de chaque profession de 1 à 5 étoiles, par province.\nLà où elles sont modérées, les employeurs peuvent choisir. Une certification reconnue vous aide à vous démarquer.",
        "prov_title_mod": "La demande pour ce poste",
        "prov_source": "Source : cotes des perspectives d'emploi de Guichet-Emplois (gouvernement du Canada), {period}, CNP {code}.",
        "cert_none": "{cred}. Aucune certification en maintenance et fiabilité pour l'instant.",
        "cert_none_bare": "Aucune certification en maintenance et fiabilité pour l'instant.",
        "cert_progress": "{cred}. Certification en maintenance et fiabilité en cours.",
        "chip": {"on_track": "Acquise", "in_progress": "En cours", "not_started": "À développer"},
        "chip_cert_missing": "À obtenir",
        "bottom_both": "Votre expertise et votre expérience sont déjà au niveau. Une certification reconnue les rend visibles aux employeurs.",
        "bottom_one": "Un apprentissage structuré et une certification reconnue comblent le reste, et rendent votre profil visible aux employeurs.",
        "bottom_none": "Développez l'expertise, structurez votre expérience et démontrez-la par une certification reconnue.",
        "score": "{s}/10", "status": {"red": "À RENFORCER", "yellow": "EN PROGRÈS", "green": "EN BONNE VOIE"},
        "invest_title": "Trois façons de devenir {role} plus vite avec nous",
        "money": lambda v, cents=False: (("{:,.2f}" if cents and round(v, 2) != int(v) else "{:,.0f}").format(v).replace(",", "\u00a0").replace(".", ",")) + "\u00a0$",
        "sub": "{amt} après le rabais de {disc}",
        "save": "ÉCONOMIE {amt}",
        "af": {
            "label": ["AUTONOME", "AUTONOME + COACHING DE GROUPE", "PROGRAMME GUIDÉ COMPLET"],
            "tag": "RECOMMANDÉ",
            "badge": "EXAMEN INCLUS",
            "sub_fixed": "Prix unique. Frais d'examen non inclus.",
            "pay_band": ["Le rabais de {disc} sur le programme guidé complet vous est offert pendant votre débriefing de 15 minutes.", "Prix en {cur}. Plans de paiement disponibles."],
            "roi_band": ["Le rabais de {disc} sur le programme guidé complet vous est offert pendant votre débriefing de 15 minutes.", "Selon l'écart salarial présenté plus tôt. Prix en {cur}. Plans de paiement disponibles."],
            "text": ["Le cours complet, les quiz et les examens simulés pendant 6 mois, à votre rythme, avec un soutien par courriel.",
                     "Tout le programme autonome, plus une séance de coaching de groupe en direct d'une heure chaque semaine pendant 12 semaines.",
                     "Un mentor privé tout au long du programme, le positionnement de carrière, les frais d'examen CMRP et une garantie de réussite ou remboursement."],
        },
        "pay_band": ["Le rabais de {disc} vous est offert pendant votre débriefing de 15 minutes.", "Prix en {cur}. Plans de paiement disponibles."],
        "cur": {"CAD": "dollars canadiens", "USD": "dollars américains"},
        "roi": "Le programme guidé est rentabilisé en {a} à {b} mois dans votre nouveau poste.",
        "roi_one": "Le programme guidé est rentabilisé en environ {a} mois dans votre nouveau poste.",
        "roi_band": ["Le rabais de {disc} vous est offert pendant votre débriefing de 15 minutes.", "Selon l'écart salarial présenté plus tôt. Prix en {cur}. Plans de paiement disponibles."],
        "step0": "Votre débriefing de 15 minutes\nDéjà dans votre agenda. Nous répondons à vos questions et confirmons votre parcours.",
        "cta": "Votre débriefing est réservé\nVenez avec vos questions.",
        "live": {
            "lock": "Réservez votre place avec un dépôt de {dep} d'ici le {date} pour garantir le rabais de {disc}.",
            "plan": "Programme guidé complet : {g} au lieu de {full}. Solde de {bal} en {n} versements {freq} de {inst}. Tarif garanti, date de début flexible. Prix en {cur}.",
            "corp": "Commandité par l'employeur : {c} + taxes, facturé à votre organisation.",
            "freq": {"biweekly": "aux deux semaines", "monthly": "mensuels"},
            "step0": "Réservez votre place avec un dépôt de {dep}\nD'ici le {date}. Il garantit le rabais de {disc} et votre tarif.",
            "step1": "Réglez le solde en versements\n{n} versements {freq} de {inst}, prélevés automatiquement.",
            "step2": "Choisissez votre date de début\nVous commencez quand vous êtes prêt. Votre tarif reste garanti.",
            "cta": "Votre tarif est garanti dès réception de votre dépôt\nDate limite du dépôt : {date}.",
            "outro": "Merci pour notre échange.",
            "sub": "{amt} après le rabais de {disc}",
            "title2": "Deux façons de devenir {role} plus vite avec nous", "title2_short": "Deux façons d'y arriver plus vite avec nous",
            "guided_text": "Le cours complet et les simulateurs d'examen, plus le positionnement de carrière, une garantie de réussite ou remboursement, et un mentor privé tout au long du programme.",
        },
        "kstat": lambda a, b: (f"{a}\u00a0k$" if a == b else f"{a}\u00a0k$ à {b}\u00a0k$"),
    },
}
# CAMA roadmap (Dec 6, 2026): a lead who already holds the CMRP gets a CAMA roadmap. Same deck, these lines differ.
CAMA_TXT = {
    "EN": {
        "cert_none": "{cred}. No asset management credential yet.",
        "cert_none_bare": "No asset management credential yet.",
        "cert_progress": "{cred}. The CMRP is a first step toward an asset management credential.",
        "bottom_both": "Your expertise and experience already meet the bar. The CAMA proves you manage assets across their whole life, not only keep them running.",
        "bottom_one": "Structured learning and the CAMA close the rest, and show employers you manage assets, not only equipment.",
        "bottom_none": "Build the asset management expertise, structure your experience, and prove it with the CAMA.",
    },
    "FR": {
        "cert_none": "{cred}. Aucune certification en gestion des actifs pour l'instant.",
        "cert_none_bare": "Aucune certification en gestion des actifs pour l'instant.",
        "cert_progress": "{cred}. Le CMRP est une première étape vers une certification en gestion des actifs.",
        "bottom_both": "Votre expertise et votre expérience sont déjà au niveau. Le CAMA prouve que vous gérez les actifs sur tout leur cycle de vie, pas seulement leur bon fonctionnement.",
        "bottom_one": "Un apprentissage structuré et le CAMA comblent le reste, et montrent aux employeurs que vous gérez des actifs, pas seulement des équipements.",
        "bottom_none": "Développez l'expertise en gestion des actifs, structurez votre expérience et démontrez-la par le CAMA.",
    },
}
REGION_IN = {
    "EN": {**{k: "in " + v for k, v in REGION["EN"].items()}, "US": "in the United States"},
    "FR": {"CA": "au Canada", "ON": "en Ontario", "QC": "au Québec", "AB": "en Alberta", "BC": "en Colombie-Britannique",
           "SK": "en Saskatchewan", "MB": "au Manitoba", "US": "aux États-Unis"},
}
MONTHS = {"EN": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
          "FR": ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]}


def fmt_date(d, lang):
    return f"{MONTHS[lang][d.month - 1]} {d.day}, {d.year}" if lang == "EN" else f"{d.day} {MONTHS[lang][d.month - 1]} {d.year}"


def fmt_num(n, lang):
    return f"{n:,.0f}" if lang == "EN" else f"{n:,.0f}".replace(",", " ")


def fmt_period(p, lang):
    return (p or "").replace("-", " to " if lang == "EN" else " à ")


# ---------------- low-level helpers ----------------
def shapes_by_name(slide):
    out = {}
    def walk(coll):
        for sh in coll:
            out[sh.name] = sh
            if sh.shape_type == 6:
                walk(sh.shapes)
    walk(slide.shapes)
    return out


def set_lines(shape, text):
    """Replace the text of a shape, one paragraph per line, keeping each paragraph's first-run format."""
    lines = text.split("\n") if isinstance(text, str) else list(text)
    tf = shape.text_frame
    body = tf._txBody
    ps = body.findall(qn("a:p"))
    while len(ps) < len(lines):
        new = copy.deepcopy(ps[-1]); ps[-1].addnext(new); ps.append(new)
    for extra in ps[len(lines):]:
        body.remove(extra)
    ps = ps[:len(lines)]
    for p, line in zip(ps, lines):
        runs = p.findall(qn("a:r"))
        if not runs:
            r = p.makeelement(qn("a:r"), {}); t = r.makeelement(qn("a:t"), {}); r.append(t)
            end = p.find(qn("a:endParaRPr"))
            if end is not None: end.addprevious(r)
            else: p.append(r)
            runs = [r]
        runs[0].find(qn("a:t")).text = line
        for r in runs[1:]:
            p.remove(r)
        for br in p.findall(qn("a:br")):
            p.remove(br)


def shrink_if_long(shape, limit):
    """Second paragraph (the value) gets a smaller font when it is longer than the box comfortably holds."""
    ps = shape.text_frame.paragraphs
    if len(ps) < 2 or len(ps[1].text) <= limit:
        return
    factor = 0.85 if len(ps[1].text) <= limit * 1.5 else 0.76
    for r in ps[1].runs:
        rpr = r._r.find(qn("a:rPr"))
        if rpr is not None and rpr.get("sz"):
            rpr.set("sz", str(int(int(rpr.get("sz")) * factor)))
        elif r.font.size:
            r.font.size = int(r.font.size * factor)


def set_run_color(shape, hex_):
    for p in shape.text_frame.paragraphs:
        for r in p.runs:
            r.font.color.rgb = RGBColor.from_string(hex_)


def set_fill(shape, fill_hex, line_hex=None):
    shape.fill.solid(); shape.fill.fore_color.rgb = RGBColor.from_string(fill_hex)
    if line_hex:
        shape.line.color.rgb = RGBColor.from_string(line_hex)


def stars_of(p):
    """Job Bank outlook "Good (4 of 5)" -> 4 (0 when unknown)."""
    m = re.search(r"\((\d) of 5\)", str(p.get("conclusion") or ""))
    return int(m.group(1)) if m else 0


def _two_line_like(dst, src, lines):
    """Replace dst's text with lines, using src's paragraph formatting (title line + detail line)."""
    tf = dst.text_frame
    body = tf._txBody
    for p in list(body.findall(qn("a:p"))):
        body.remove(p)
    sp = src.text_frame._txBody.findall(qn("a:p"))
    for i, line in enumerate(lines):
        p = copy.deepcopy(sp[min(i, len(sp) - 1)])
        runs = p.findall(qn("a:r"))
        for r in runs[1:]:
            p.remove(r)
        if runs:
            runs[0].find(qn("a:t")).text = line
        body.append(p)


def hide(shape):
    shape._element.find(".//" + qn("p:cNvPr")).set("hidden", "1")


def drop_slides(prs, numbers):
    sld_ids = prs.slides._sldIdLst
    for n in sorted(numbers, reverse=True):
        el = list(sld_ids)[n - 1]
        prs.part.drop_rel(el.get(qn("r:id")))
        sld_ids.remove(el)


def de_(x):
    """French 'de' with elision: d'ingénieur, de superviseur."""
    return ("d'" if x[:1].lower() in "aeéèêiïoôuh" else "de ") + x


def cap(s):
    s = (s or "").strip()
    s = re.sub(r"^(a|an|the|un|une|le|la|les)\s+", "", s, flags=re.I)
    return s[:1].upper() + s[1:] if s else s


def nice_fraction(x):
    best = min([(1, 4), (1, 3), (2, 5), (1, 2), (3, 5), (2, 3), (3, 4), (4, 5)], key=lambda f: abs(f[0] / f[1] - x))
    return best


# ---------------- build ----------------
def build(job):
    """job: {request:{...}, doc:{approved json}, today:'YYYY-MM-DD'} -> (pptx_bytes, meta)"""
    req, doc = job["request"], job["doc"]
    lang = "FR" if req.get("language") == "FR" else "EN"
    cama = (doc.get("program") or req.get("program")) == "CAMA"
    T = TXT.get(lang) or TXT["EN"]
    if cama:
        T = {**T, **CAMA_TXT[lang]}
    prs = Presentation(os.path.join(TEMPLATES, f"roadmap_{'cama_' if cama else ''}{lang.lower()}.pptx"))
    S = [shapes_by_name(s) for s in prs.slides]
    name = f"{req.get('first_name', '').strip()} {req.get('last_name', '').strip()}".strip()
    today = datetime.date.fromisoformat(job.get("today") or datetime.date.today().isoformat())
    m = doc.get("market") or {}
    target_fam = m.get("stated_family") or (doc.get("target") or {}).get("target_family") or "specialist"
    wage_fam = m.get("wage_family") or target_fam
    role = (doc.get("target") or {}).get("target_role_label") or FAMILY[lang][target_fam]
    money = T["money"]
    notes = []

    for sh in S:
        if "footer_left" in sh and sh["footer_left"].text_frame.text.startswith(("Prepared", "Préparé")):
            set_lines(sh["footer_left"], T["prepared"].format(name=name))

    # 1 cover
    set_lines(S[0]["title"], [T["path_to"], role])
    role_in = role if lang == "EN" else role[:1].lower() + role[1:]
    pt = S[0]["prepared_text"]
    set_lines(pt, [T["prepared"].format(name="").strip(), name, fmt_date(today, lang)])
    for r in pt.text_frame.paragraphs[1].runs:  # the name: bold, 20 pt
        r.font.bold = True; r.font.size = Pt(20)
    for p in pt.text_frame.paragraphs[1:]:
        p.space_before = Pt(8)

    # 2 today / target
    td, tg, sv = doc.get("today") or {}, doc.get("target") or {}, doc.get("script_vars") or {}
    s2 = S[1]
    title_now, emp = td.get("current_title") or "", td.get("employer")
    if not emp and ", " in title_now:
        title_now, emp = title_now.rsplit(", ", 1)
    past = td.get("in_role") is False   # not in the job today: the card reads "most recent role", like the narration
    if past:
        set_lines(s2["today_label"], [T["today_past"]])
    set_lines(s2["today_role_text"], [T["role"], title_now])
    set_lines(s2["today_employ_text"], [(T["employer_past"] if past else T["employer"]) if emp else T["location_only"], ", ".join(x for x in [emp, td.get("location")] if x)])
    exp = td.get("experience_line")
    if not exp and isinstance(td.get("years"), (int, float)) and td.get("industry"):
        exp = T["exp_years"].format(y=int(td["years"]), ind=td["industry"][:1].lower() + td["industry"][1:])
    if not exp:
        exp = sv.get("experience_have") or ""
        if len(exp) > 70:
            exp = exp.split(",")[0]
    set_lines(s2["today_experi_text"], [T["experience"], cap(exp)])
    creds = td.get("credentials") or sv.get("credentials")
    if creds:
        set_lines(s2["today_creden_text"], [T["credentials"], cap(creds)])
    else:
        hide(s2["today_creden_text"])
    for k, lim in [("today_role_text", 42), ("today_employ_text", 42), ("today_experi_text", 44), ("today_creden_text", 60)]:
        shrink_if_long(s2[k], lim)
    set_lines(s2["target_role_text"], [T["role"], role])
    set_lines(s2["target_indust_text"], [T["industry"], cap(tg.get("industry") or sv.get("target_industry"))])
    set_lines(s2["target_locati_text"], [T["location"], cap(sv.get("target_regions") or tg.get("location"))])

    # 3 and 4 market (dropped when there is no market data)
    rows = m.get("rows") or []
    drop = []
    if not rows:
        drop += [3, 4]
        notes.append("market slides dropped: no wage data")
    else:
        s3 = S[2]
        gap = m.get("variant") == "gap" and any(
            r.get("current") and (float(r["target"]["median"]) - float(r["current"]["median"])) * 2080 >= 5000 for r in rows)
        if m.get("variant") == "gap" and not gap:
            notes.append("annual gap under 5,000: slide shows the target pay range")
        tgt_code = m.get("target_code")
        cur_code = m.get("current_code")
        set_lines(s3["title"], T["m_title_gap"] if gap else T["m_title_range"])
        titles = m.get("data_source") in ("job_titles", "job_postings")
        if titles:   # Dec 3, 2026: job-title salaries (Indeed Canada); labels come from the rows
            r0t = rows[0]
            tl = lambda x: (x.get("title_fr") if lang == "FR" else x.get("occupation_title")) or ""
            set_lines(s3["col_today_label"], tl(r0t["current"]))
            set_lines(s3["col_target_label"], tl(r0t["target"]))
        else:
            set_lines(s3["col_today_label"], OCC_SHORT[lang].get(cur_code, "") if gap else "")
            set_lines(s3["col_target_label"], OCC_SHORT[lang].get(tgt_code, FAMILY[lang][wage_fam]) if gap else FAMILY[lang][wage_fam])
        for i in range(2):
            pre = f"row{i}_"
            if i >= len(rows):
                for k in ["band", "label", "today_text", "target_text", "chip", "chip_label"]:
                    hide(s3[pre + k])
                continue
            r = rows[i]
            per = (r.get("target") or {}).get("period", "")
            set_lines(s3[pre + "label"], [REGION[lang].get(r["region"], r["region"]), T["wage_data"].format(period=per)])
            set_lines(s3[pre + "target_text"], money(float(r["target"]["median"]), True))
            if gap and r.get("current"):
                c, t_ = float(r["current"]["median"]), float(r["target"]["median"])
                set_lines(s3[pre + "today_text"], money(c, True))
                set_lines(s3[pre + "chip_label"], f"+{round((t_ - c) / c * 100)}%")
            else:
                hide(s3[pre + "today_text"]); hide(s3[pre + "chip"]); hide(s3[pre + "chip_label"])
        if gap:
            ks = sorted(round((float(r["target"]["median"]) - float(r["current"]["median"])) * 2080 / 1000) for r in rows if r.get("current"))
            set_lines(s3["gap_stat"], T["kstat"](ks[0], ks[-1]))
            set_lines(s3["gap_text"], T["gap_text"])
        else:
            r0 = rows[0]
            set_lines(s3["gap_label"], T["range_label"])
            set_lines(s3["gap_stat"], T["range_stat"].format(amt=money(float(r0["target"]["median"]), True)))
            set_lines(s3["gap_text"], T["range_text"].format(role=FAMILY[lang][wage_fam].lower(), de_role=de_(FAMILY[lang][wage_fam].lower()), rin=REGION_IN[lang].get(r0["region"], r0["region"]),
                                                             period=fmt_period(r0["target"]["period"], lang)))
        dem = doc.get("demand") or {}
        nat, prov = dem.get("national"), dem.get("provincial") or []
        if not nat and not prov and job.get("live") and dem.get("us"):
            nat = dem["us"]   # US projections: call roadmaps only (the video narration has no US outlook script)
        top = max(rows, key=lambda r: float((r.get("target") or {}).get("high") or 0))
        if (top.get("target") or {}).get("high"):
            set_lines(s3["demand_text"], [T["top_stat"].format(amt=money(float(top["target"]["high"]), True)),
                                          T["top_text"].format(role=FAMILY[lang][wage_fam].lower(), de_role=de_(FAMILY[lang][wage_fam].lower()), rin=REGION_IN[lang].get(top["region"], top["region"]),
                                                               period=fmt_period(top["target"].get("period"), lang))])
        else:
            hide(s3["demand_text"]); hide(s3["demand_panel"])
        periods = sorted({(r.get("target") or {}).get("period") for r in rows} | {(r.get("current") or {}).get("period") for r in rows if r.get("current")} - {None})
        us = any((r.get("target") or {}).get("currency") == "USD" for r in rows)
        if us:  # US rows (BLS) carry the SOC code of the US occupation
            soc = {}
            for r in rows:
                for k in ("current", "target"):
                    x = r.get(k) or {}
                    if x.get("soc_code"):
                        soc[x["occupation_code"]] = (x.get("occupation_title") or "").capitalize() + ": SOC " + x["soc_code"]
            occs = "; ".join(soc[c] for c in [cur_code if gap else None, tgt_code] if c and c in soc)
        else:
            occs = "; ".join(f"{OCC_SHORT[lang].get(c, c)}: NOC {c}" for c in [cur_code if gap else None, tgt_code] if c)
        if titles and m.get("data_source") == "job_postings":
            r0t = rows[0]
            tl3 = lambda x: ((x.get("title_fr") if lang == "FR" else x.get("occupation_title")) or "").lower()
            w = (r0t["target"].get("window") or {})
            set_lines(s3["source_text"], T["source_postings"].format(cn=r0t["current"].get("sample_n"), cur=tl3(r0t["current"]), tn=r0t["target"].get("sample_n"), tgt=tl3(r0t["target"]),
                                                                      rin=REGION_IN[lang].get(r0t["region"], r0t["region"]), when=fmt_date(today, lang)))
        elif titles:
            r0t = rows[0]
            def _n(x):
                v = int(x.get("sample_n") or 0)
                if v >= 1000:
                    t = f"{v:,}".replace(",", "\u00a0" if lang == "FR" else ",")
                    return ("environ " if lang == "FR" else "about ") + t
                return str(v)
            tl2 = lambda x: ((x.get("title_fr") if lang == "FR" else x.get("occupation_title")) or "").lower()
            set_lines(s3["source_text"], T["source_titles"].format(cur=tl2(r0t["current"]), tgt=tl2(r0t["target"]),
                                                                    cn=_n(r0t["current"]), tn=_n(r0t["target"]), retrieved=fmt_date(today, lang)))
        else:
            set_lines(s3["source_text"], T["source_us" if us else "source"].format(periods=", ".join(periods), occs=occs, retrieved=fmt_date(today, lang)))

        s4 = S[3]
        if nat and nat.get("growth_pct") is not None:
            # US (Dec 1, 2026): BLS Employment Projections, national; same three cards, different measures
            g, ga = float(nat["growth_pct"]), float(nat.get("growth_all_pct") or 0)
            pct = lambda v: (f"{v:+.1f}%" if lang == "EN" else f"{v:+.1f}".replace(".", ",") + "\u00a0%")
            set_lines(s4["title"], T["d4_title"])
            set_lines(s4["d0_stat"], fmt_num(nat["openings"], lang))
            set_lines(s4["d0_text"], T["us_d0"].format(period=fmt_period(nat["period"], lang)))
            set_lines(s4["d1_stat"], pct(g))
            set_lines(s4["d1_text"], T["us_d1"].format(all=pct(ga).lstrip("+")))
            set_lines(s4["d2_stat"], fmt_num(nat["openings"] * 10, lang))
            set_lines(s4["d2_text"], T["us_d2"])
            set_lines(s4["conclusion_text"], (T["us_up"] if g > ga else T["us_flat"]).split("\n"))
            sc = next((((r.get("target") or {}).get("soc_code")) for r in rows if (r.get("target") or {}).get("soc_code")), None)
            set_lines(s4["source_text"], T["us_source"].format(period=fmt_period(nat["period"], lang), soc=(", SOC " + sc) if sc else ""))
        elif nat:
            set_lines(s4["title"], T["d4_title"])
            set_lines(s4["d0_stat"], fmt_num(round(nat["openings"] / 10, -1), lang))
            set_lines(s4["d0_text"], T["d0_text"].format(period=fmt_period(nat["period"], lang)))
            if nat.get("retirement_openings"):
                a, b = nice_fraction(nat["retirement_openings"] / nat["openings"])
                set_lines(s4["d1_stat"], f"{a} in {b}" if lang == "EN" else f"{a} sur {b}")
            set_lines(s4["d2_stat"], fmt_num(round(nat["seekers"] / 10, -1), lang))
            set_lines(s4["d2_text"], T["d2_text_fewer"] if nat["seekers"] < nat["openings"] * 0.95 else T["d2_text_more"])
            c = (nat.get("conclusion") or "").lower()
            set_lines(s4["conclusion_text"], T["concl_balance"] if "balance" in c else T["concl_shortage"].format(c=c))
            set_lines(s4["source_text"], T["cops_source"].format(period=fmt_period(nat["period"], lang), code=tgt_code))
        elif prov:
            set_lines(s4["title"], T["prov_title"] if stars_of(prov[0]) >= 4 else T["prov_title_mod"])
            # the lead's provinces first, then the best-rated other provinces (demand.elsewhere) so no card stays empty
            cards = [(p, "prov_text") for p in prov[:3]] + [(p, "prov_text_else") for p in (dem.get("elsewhere") or [])][:max(0, 3 - len(prov))]
            for i in range(3):
                if i < len(cards):
                    p, key = cards[i]
                    n = stars_of(p)
                    set_lines(s4[f"d{i}_stat"], T["stars"].get(n, p["conclusion"]))
                    set_lines(s4[f"d{i}_text"], T[key].format(n=n, rin=REGION_IN[lang].get(p["geography"], p["geography"]), period=fmt_period(p["period"], lang)))
                else:
                    for part in ("card", "line", "stat", "text"):
                        hide(s4[f"d{i}_{part}"])
            set_lines(s4["conclusion_text"], T["prov_concl"] if stars_of(prov[0]) >= 4 else T["prov_concl_mod"])
            set_lines(s4["source_text"], T["prov_source"].format(period=fmt_period(prov[0]["period"], lang), code=tgt_code))
        else:
            drop.append(4)
            notes.append("outlook slide dropped: no outlook data")

    # 5 requirements
    s5 = S[4]
    rq = doc.get("requirements") or {}
    ask = ASK[lang].get(target_fam, ASK[lang]["specialist"])
    set_lines(s5["r0_market_text"], ask[0]); set_lines(s5["r1_market_text"], ask[1])
    set_lines(s5["r0_you_text"], cap(sv.get("expertise_have")) + ".")
    set_lines(s5["r1_you_text"], cap(sv.get("experience_have")) + ".")
    cert = rq.get("certification") or "not_started"
    cred = cap(td.get("credentials") or "")
    if cert == "in_progress":
        set_lines(s5["r2_you_text"], T["cert_progress"].format(cred=cred) if cred else T["cert_progress"].format(cred="").lstrip(". "))
    else:
        set_lines(s5["r2_you_text"], T["cert_none"].format(cred=cred) if cred else T["cert_none_bare"])
    for i, st in enumerate([rq.get("expertise") or "in_progress", rq.get("experience") or "in_progress", cert]):
        fill, line = CHIP[st]
        set_fill(s5[f"r{i}_chip"], fill, line)
        # the label says the word the narration says (Acquise / En cours / À développer; certification missing: À obtenir)
        label = T["chip_cert_missing"] if (i == 2 and st == "not_started") else T["chip"][st]
        set_lines(s5[f"r{i}_chip_label"], label); set_run_color(s5[f"r{i}_chip_label"], line)
    on = [rq.get("expertise"), rq.get("experience")].count("on_track")
    set_lines(s5["bottom_text"], T["bottom_both"] if on == 2 else T["bottom_one"] if on == 1 else T["bottom_none"])

    # 6 gaps
    s6 = S[5]
    for i, g in enumerate((doc.get("gaps") or [])[:3]):
        set_lines(s6[f"g{i}_label"], g.get("title") or "")
        set_lines(s6[f"g{i}_text"], g.get("text") or "")

    # 10 pillar scores
    s10 = S[9]
    for i, p in enumerate((doc.get("pillars") or [])[:5]):
        sc = int(p.get("score") or 0)
        band = "green" if sc >= 8 else "yellow" if sc >= 6 else "red"
        col = {"red": RED, "yellow": AMBER, "green": GREEN}[band]
        track, bar = s10[f"p{i}_track"], s10[f"p{i}_bar"]
        bar.width = max(int(track.width * sc / 10), 1)
        set_fill(bar, col)
        set_lines(s10[f"p{i}_score_text"], T["score"].format(s=sc))
        set_lines(s10[f"p{i}_status_text"], T["status"][band]); set_run_color(s10[f"p{i}_status_text"], col)

    # 15 investment
    s15 = S[14]
    pr = doc.get("prices") or {"currency": "CAD", "self_paced": 1350, "guided": 3900, "two_certs": 7000, "discount": 500, "region": "CA"}
    disc = pr.get("discount", 500)
    SUB = T["live"]["sub"] if job.get("live") else T["sub"]
    long_title = len(T["invest_title"].format(role=role_in)) > 52   # longer titles wrap onto the price tags
    set_lines(s15["title"], T["invest_title_short"] if long_title else T["invest_title"].format(role=role_in))
    # Dec 16, 2026: call roadmaps (source call, video before the call) also drop self-paced, like the live page
    two = bool(job.get("live")) or bool(job.get("call")) or cama
    if two:
        # Call roadmaps (Dec 1, 2026; Africa included Dec 4): no self-paced on the call; guided and two certifications, centred.
        LT = T["live"]
        set_lines(s15["title"], LT["title2_short"] if len(LT["title2"].format(role=role_in)) > 52 else LT["title2"].format(role=role_in))
        if not cama:   # the CAMA deck carries its own guided-program text (exam fee, simulators, one coached resit)
            set_lines(s15["tier1_text"], LT["guided_text"])
        c0, c1 = s15["tier0_card"], s15["tier1_card"]
        gap = c1.left - (c0.left + c0.width)
        dx = (c0.left + (s15["pay_band"].width - (2 * c0.width + gap)) // 2) - c1.left
        for k, sh in s15.items():
            if k.startswith("tier0_"):
                hide(sh)
            elif k.startswith(("tier1_", "tier2_")):
                sh.left = sh.left + dx
    af = pr.get("region") == "AF"
    if cama:
        drop.append(14)   # proof slide: no CAMA results yet (Christian, Dec 6, 2026)
    if False and af and not two:   # Dec 22, 2026 (Christian): Africa uses the same three tiers as CA/US (self-paced 1 300 -> 800 USD, no group coaching)
        # Africa ladder (Nov 28, retired Dec 22): self-paced, self-paced + weekly group coaching, full guided program.
        # The debrief discount applies to the full program only; the two lower tiers show one fixed price.
        A = T["af"]
        for i, k in enumerate(["self_paced", "group_coaching"]):
            set_lines(s15[f"tier{i}_label"], A["label"][i])
            set_lines(s15[f"tier{i}_price_text"], money(pr[k]))
            set_lines(s15[f"tier{i}_sub_text"], A["sub_fixed"])
            set_lines(s15[f"tier{i}_text"], A["text"][i])
        # the full guided program is always the recommended option (Christian, Dec 12, 2026)
        hide(s15["tier1_tag"]); hide(s15["tier1_tag_label"])
        set_lines(s15["tier2_label"], A["label"][2])
        set_lines(s15["tier2_price_text"], money(pr["guided"] + disc))
        set_lines(s15["tier2_sub_text"], SUB.format(amt=money(pr["guided"]), disc=money(disc)))
        set_lines(s15["tier2_text"], A["text"][2])
        set_lines(s15["tier2_save_label"], A["tag"])
    else:
        for i, k in enumerate(["self_paced", "guided", "two_certs"]):
            set_lines(s15[f"tier{i}_price_text"], money(pr[k] + disc))
            set_lines(s15[f"tier{i}_sub_text"], SUB.format(amt=money(pr[k]), disc=money(disc)))
        save = (pr["guided"] + disc) * 2 - (pr["two_certs"] + disc)
        set_lines(s15["tier2_save_label"], T["save"].format(amt=money(save)))
    cur = T["cur"].get(pr["currency"], pr["currency"])
    pb = payback(doc, pr)
    # green band: [payback headline (gold)], discount line highlighted (bold, white), then the small print
    band = T["roi_band"] if pb else T["pay_band"]   # Dec 22, 2026: same band for every region (discount on each option)
    lines = [x.format(cur=cur, disc=money(disc)) for x in band]
    if job.get("call") and not job.get("live"):
        # Dec 16, 2026: call roadmaps: the discount is offered during the call, not a 15-minute debrief
        lines[0] = (lines[0].replace("during your 15-minute roadmap debrief", "during our call")
                    .replace("pendant votre débriefing de 15 minutes", "pendant notre appel"))
    live = None
    if job.get("live"):
        # Live-call roadmap (Dec 1, 2026): the deposit terms Christian presents on the call replace the debrief line.
        # Deadline: the booked call date + 7 days (fallback: build date + 7).
        LV, dep = T["live"], 200
        try:
            call = datetime.date.fromisoformat(str(job.get("call_date"))[:10])
        except Exception:
            call = today
        n = 4 if af else 6
        bal = pr["guided"] - dep
        live = {"date": fmt_date(call + datetime.timedelta(days=7), lang), "dep": money(dep), "disc": money(disc),
                "n": n, "freq": LV["freq"]["monthly" if af else "biweekly"], "inst": money(math.ceil(bal / n))}
        plan = LV["plan"].format(g=money(pr["guided"]), full=money(pr["guided"] + disc), bal=money(bal), n=n,
                                 freq=LV["freq"]["monthly" if af else "biweekly"], inst=money(math.ceil(bal / n)), cur=cur)
        if pr.get("corporate") and not af:
            plan += " " + LV["corp"].format(c=money(pr["corporate"]))
        lines = [LV["lock"].format(**live), plan]
        notes.append(f"live call: deposit deadline {live['date']}")
    styles = [(13, True, "FFFFFF"), (11, False, "D9E6DF")]
    if pb:
        a, b = pb
        lines = [(T["roi"] if a != b else T["roi_one"]).format(a=a, b=b, s="" if a == 1 else "s")] + lines
        styles = [(18, True, GOLD_BAND)] + styles
    else:
        styles = [(15, True, GOLD_BAND), (11, False, "D9E6DF")]
    set_lines(s15["pay_band"], lines)
    for k, para in enumerate(s15["pay_band"].text_frame.paragraphs):
        size, bold, col = styles[min(k, len(styles) - 1)]
        for r in para.runs:
            r.font.size = Pt(size); r.font.bold = bold; r.font.color.rgb = RGBColor.from_string(col)
        para.space_after = Pt(0); para.space_before = Pt(10 if k else 0)   # clear gap between the band's lines

    # 16 next step
    # the roadmap opens only once the debrief is booked (gate, Dec 2026): step 1 and the bottom line say it is booked
    # (the deposit deadline is given during the debrief, not in the video)
    set_lines(S[15]["step0_text"], (T["live"]["step0"].format(**live) if live else T["step0"]).split("\n"))
    if not live:
        set_lines(S[15]["cta_text"], T["cta"].split("\n"))
    if live:
        # call roadmaps: no debrief to book; the steps are the deposit terms (styles copied from step 0)
        LV = T["live"]
        for k in ("step1", "step2"):
            _two_line_like(S[15][f"{k}_text"], S[15]["step0_text"], LV[k].format(**live).split("\n"))
        set_lines(S[15]["cta_text"], LV["cta"].format(**live).split("\n"))
        set_lines(S[16]["outro_title"], LV["outro"])

    # narration: one clip per slide, reveals timed to the words, auto-advance (when the voice manifest is there)
    import roadmap_timing
    roadmap_timing.prune_dangling(prs)
    timed = []
    if job.get("voice"):
        import roadmap_timing
        roadmap_timing.apply(prs, job["voice"], timed)
        notes.append(f"timed: {len(timed)} slides with narration, {sum(t['ms'] for t in timed) / 60000:.1f} min")

    if drop and not job.get("keep_slides"):   # keep_slides: the v2 video builder reads every slide by its number
        drop_slides(prs, drop)
    # renumber footers after a drop
    for i, s in enumerate(prs.slides, 1):
        sh = shapes_by_name(s)
        if "footer_num" in sh:
            set_lines(sh["footer_num"], str(i))
        if "eyebrow" in sh and i > 1:
            t = sh["eyebrow"].text_frame.text
            mm = re.match(r"^(\d+) · ", t)
            if mm:
                set_lines(sh["eyebrow"], f"{i - 1:02d} · " + t[mm.end():])

    import io
    out = io.BytesIO(); prs.save(out)
    return out.getvalue(), {"slides": len(prs.slides), "dropped": drop, "notes": notes, "lang": lang}


def _strip_narration(pptx_bytes):
    """The PDF handout carries no audio: drop the narration objects (and their timing) before converting."""
    import io
    from pptx import Presentation
    from pptx.oxml.ns import qn
    prs = Presentation(io.BytesIO(pptx_bytes))
    hit = False
    for s in prs.slides:
        sld = s._element
        for pic in list(sld.iter(qn("p:pic"))):
            if pic.find(".//" + qn("a:audioFile")) is not None:
                pic.getparent().remove(pic); hit = True
        t = sld.find(qn("p:timing"))
        if hit and t is not None:
            sld.remove(t)
    if not hit:
        return pptx_bytes
    out = io.BytesIO(); prs.save(out)
    return out.getvalue()


GOLD_BAND = "E8B54D"


def payback(doc, prices):
    """(min, max) months for the guided program (after the debrief discount) to pay for itself out of the monthly
    wage gain. Same rule as payback() in the narration (voice/roadmap-voice/fill.ts)."""
    r = doc.get("roi") or {}
    try:
        hi, lo = float(r.get("monthly_gain_high") or 0), float(r.get("monthly_gain_low") or 0)
    except (TypeError, ValueError):
        return None
    if hi <= 0 or lo <= 0:
        return None
    price = float(prices.get("guided") or 3900)
    return max(1, math.ceil(price / max(hi, lo))), max(1, math.ceil(price / min(hi, lo)))


def to_pdf(pptx_bytes):
    pptx_bytes = _strip_narration(pptx_bytes)
    with tempfile.TemporaryDirectory() as d:
        src = os.path.join(d, "roadmap.pptx")
        with open(src, "wb") as f:
            f.write(pptx_bytes)
        subprocess.run(["soffice", "--headless", "--norestore", f"-env:UserInstallation=file://{d}/lo", "--convert-to", "pdf", "--outdir", d, src],
                       check=True, timeout=240, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        with open(os.path.join(d, "roadmap.pdf"), "rb") as f:
            return f.read()
