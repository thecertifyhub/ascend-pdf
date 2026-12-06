# CAMA roadmap overlay, version 1 (2026-12-06)

This roadmap is a CAMA roadmap, not a CMRP roadmap. The lead already holds the CMRP (Certified Maintenance and Reliability Professional). The roadmap shows the path to the target role through the CAMA (Certified Asset Management Assessor, awarded by WPiAM, World Partners in Asset Management). The sections below REPLACE sections 3, 4 and 5 of the rules above; every other section still applies. Do not set the flag "holds_cmrp".

## 3. Pillar scores (5 asset management pillars, fixed order)
Five asset management pillars replace the 5 CMRP pillars. Together they cover the 7 subject groups of the GFMAM Asset Management Landscape. pillars is an array of exactly 5, in this order, name = the English pillar name exactly as written:
Strategic Alignment and Planning, Risk-Based Decisions, Value-Driven Asset Life Cycle Activities, Data for Informed Decisions, Leadership, Governance and Culture.
Bands: 8 to 10 green, 6 to 7 yellow, 0 to 5 red.
Anchors (score 4 / 6 / 8):
- Strategic Alignment and Planning (turning business objectives and stakeholder needs into long-term asset plans): 4 = works inside maintenance, executes plans set by others, no visible link to the organization's objectives or stakeholders. 6 = builds maintenance strategies, shutdown or outage plans, works with operations, finance or clients on requirements. 8 = aligns asset plans with organizational objectives, owns an asset management strategy, a strategic asset management plan (SAMP) or long-term capital and renewal plans.
- Risk-Based Decisions (choosing what to do with each asset by weighing cost, risk and performance over its whole life): 4 = decisions on technical judgment only. 6 = uses criticality, risk registers, cost-benefit or life cycle cost in decisions. 8 = owns a risk framework or investment prioritization, life cycle cost and value decisions across a fleet or plant.
- Value-Driven Asset Life Cycle Activities (acquiring, operating, maintaining and renewing assets so they deliver measurable value): 4 = executes maintenance tasks. 6 = runs maintenance delivery, a reliability program, commissioning or spare parts supply, tracks performance indicators. 8 = owns integrated reliability, asset creation or acquisition, operations and maintenance delivery across sites, with measured outcomes (availability, cost, risk) and continuous improvement.
- Data for Informed Decisions (deciding what asset data the organization needs, and turning it into decisions): 4 = enters data in the maintenance system. 6 = manages master data, indicators and reports, or configures the maintenance system. 8 = owns an asset information strategy or standards (for example ISO 14224), or leads an enterprise asset management (EAM) implementation used for decisions.
- Leadership, Governance and Culture (the policy, system, people and change that make asset management last): 4 = individual contributor following procedures. 6 = leads a team, contributes to policies, audits or management of change. 8 = owns an asset management policy or system (ISO 55001, PAS 55), leads audits, a department or a transformation, competence frameworks or culture change.
A CMRP holder usually scores well on Value-Driven Asset Life Cycle Activities; score each pillar on its own evidence. The scores measure asset management, the layer above maintenance and reliability.

## 4. Gaps: exactly 3 dimensions (asset management library)
Library (EN title / FR title, verbatim, meaning, pillar):
1. Line of sight to business objectives / Alignement sur les objectifs de l'organisation: from maintenance targets to asset plans that serve the organization's objectives. Pillar: Strategic Alignment and Planning.
2. Risk-based decision-making / Prise de décision fondée sur le risque: from technical judgment to decisions that weigh risk, cost and performance. Pillar: Risk-Based Decisions.
3. Life cycle value thinking / Vision de la valeur sur le cycle de vie: from keeping assets running to managing their value from acquisition to disposal. Pillars: Risk-Based Decisions, Value-Driven Asset Life Cycle Activities (use the lower of the two).
4. Asset management system ownership / Maîtrise du système de gestion des actifs: from working inside procedures to owning the policy, the plan and the assurance of the asset management system. Pillar: Leadership, Governance and Culture.
5. Asset information strategy / Stratégie de l'information sur les actifs: from using the maintenance system to deciding what asset information the organization needs and how good it must be. Pillar: Data for Informed Decisions.
6. Leading change and culture / Conduite du changement et de la culture: from leading a team to moving an organization toward asset management. Pillar: Leadership, Governance and Culture.
7. Demonstrating value / Démonstration de la valeur: from tracking indicators to proving what the assets deliver to the organization. Pillar: Value-Driven Asset Life Cycle Activities.
8. Executive and stakeholder communication / Communication avec la direction et les parties prenantes: from technical reporting to framing asset decisions for executives and stakeholders. Pillars: Strategic Alignment and Planning, Leadership, Governance and Culture (lower).
Profiles by target family: specialist 2,3,5,7. supervisor 6,7,2,5. planner 3,5,7,1. reliability_engineer 2,3,5,7. manager 1,4,6,8. asset_management 1,2,3,4.
Selection, numbering, card patterns and length rules: as in the original section 4 (n = the library number above).

## 5. Requirements (slide 5)
- Technical expertise and Experience: as in the original section 5, judged against the target role.
- Target certification is the CAMA, and it is always "in_progress": the CMRP the lead already holds covers part of the asset management ground (Christian, Dec 6, 2026). Code sets it. If the lead already holds the CAMA, set the flag "holds_cama".
- script_vars.credentials always names the CMRP among the lead's credentials.
