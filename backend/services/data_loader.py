from collections import Counter
from pathlib import Path
from typing import Any
import pandas as pd

from services.schemas import (
    AgregatsIncidentsInput,
    CodeLibelle,
    ContexteAppInput,
    ContexteDominant,
    DeclencheurEmergentStat,
    NiveauAcces,
    ProfilJeuneAnonymiseInput,
    ProfilLLMInput,
    ReponseItemOutput,
    RoleUtilisateur,
    SigneObserveStat,
    StrategieTerrainStat,
    FormationLLMInput,
    PlanSituationInput,
    ProfilFormationInput
)

# À ajouter dans les imports depuis schemas :
# FormationLLMInput, PlanSituationInput, ProfilFormationInput

ROLE_CONTEXTS: dict[str, list[tuple[str, str]]] = {
    "ENS": [
        ("En classe", "Classe entière, consigne écrite ou orale devant les pairs"),
        ("Couloir · récré", "Transition bruyante avec mouvements de groupe"),
        ("Travail de groupe", "Activité en binôme ou petit groupe en classe"),
        ("Fin d'activité", "Rangement du matériel et changement de matière"),
        ("Évaluation", "Exercice individuel perçu comme difficile"),
        ("Entrée en classe", "Retour de récréation ou début de séance"),
    ],
    "ES": [
        ("Groupe éducatif", "Temps collectif au DITEP avec plusieurs jeunes"),
        ("Atelier", "Atelier pré-professionnel ou activité manuelle"),
        ("Temps calme", "Transition avant ou après un repas"),
        ("Sortie extérieure", "Déplacement collectif hors établissement"),
        ("Accueil du matin", "Arrivée au DITEP et annonce du planning"),
        ("Fin de journée", "Préparation du départ et séparation"),
    ],
    "PARENT": [
        ("Devoirs", "Temps de devoirs à la maison en fin de journée"),
        ("Repas", "Moment familial à table"),
        ("Fin d'écran", "Arrêt d'une console ou d'un téléphone"),
        ("Départ le matin", "Préparation avant de partir à l'école"),
        ("Coucher", "Rituel du soir et moment du coucher"),
        ("Sortie", "Imprévu ou attente lors d'une sortie"),
    ],
}

DEFAULT_CONTEXTS: list[tuple[str, str]] = [
    ("Temps collectif", "Activité en groupe avec plusieurs jeunes"),
    ("Transition", "Changement de lieu ou d'activité"),
    ("Temps d'attente", "Attente prolongée dans un espace partagé"),
    ("Consigne", "Demande d'arrêt ou de rangement d'une activité"),
    ("Échange pairs", "Interaction tendue avec un autre jeune"),
    ("Retour au calme", "Fin d'activité animée ou bruyante"),
]

DEFAULT_DEC_CODES = ["DEC_CONSIGNE_CONTRAINTE", "DEC_TRANSITION", "DEC_MOQUERIE_PAIRS"]
DEFAULT_PRE_CODES = ["PRE_AGITATION_MOTRICE", "PRE_VOIX_MONTE"]
DEFAULT_EFF_CODES = ["STR_PRESENCE_CALME", "STR_PAUSE_ACCOMPAGNEE", "STR_CHOIX_LIMITE"]
DEFAULT_AVOID_CODES = ["STR_CONFRONTATION_PUBLIQUE", "STR_MENACE_SANCTION", "STR_RAPPEL_REGLE_FERME"]


# Filtrage automatique des mentions familiales / judiciaires quand niveau_acces == "fiche_transmise_tiers"
FAMILY_KEYWORDS = ("famille", "fratrie", "parent", "mère", "père", "visite")
SENSITIVE_DEC_CODES_TIERS = {
    "DEC_SEPARATION_FAMILLE",
    "DEC_NOUVELLES_DEFAVORABLES",
    "DEC_ANNIVERSAIRE_EVENEMENT",
}

# Fallback statique (<= 25 car.) si le jeune a 0 incident (16/78 jeunes, ex. Nino)
STATIC_STR_SHORT_LABELS: dict[str, str] = {
    "STR_PRESENCE_CALME": "Présence calme",
    "STR_REDUCTION_STIMULI": "Réduire les stimuli",
    "STR_CHOIX_LIMITE": "Choix entre 2 options",
    "STR_PAUSE_ACCOMPAGNEE": "Pause accompagnée",
    "STR_ECOUTE_REFORMULATION": "Écoute et reformulation",
    "STR_ANTICIPATION_VISUELLE": "Anticipation visuelle",
    "STR_HUMOUR": "Désamorcer par l'humour",
    "STR_DISTANCE_ESPACE": "Laisser de l'espace",
    "STR_NEGOCIATION": "Aménager la consigne",
    "STR_RECONNAISSANCE_EMOTION": "Nommer son émotion",
    "STR_CHANGEMENT_INTERLOCUTEUR": "Relais adulte connu",
    "STR_ACTIVITE_DERIVATIVE": "Activité dérivative",
    "STR_RAPPEL_REGLE_FERME": "Rappel ferme de la règle",
    "STR_MENACE_SANCTION": "Menace de sanction",
    "STR_CONFRONTATION_PUBLIQUE": "Reprise en public",
    "STR_TOUCHER": "Contact physique",
    "STR_ISOLEMENT_FORCE": "Isolement imposé",
}

# Bibliothèque fermée des 15 micro-consignes Crise (aucune contenance physique ni médication)
BIBLIOTHEQUE_CRISE: list[dict[str, Any]] = [
    {"id": "CON_EVACUATION_GROUPE", "etape": 1, "texte": "Éloignez le public."},
    {"id": "STR_DISTANCE_ESPACE", "etape": 1, "texte": "Laissez-lui de l'espace."},
    {"id": "STR_REDUCTION_STIMULI", "etape": 1, "texte": "Réduisez le bruit et la lumière."},
    {"id": "CON_APPEL_RENFORT", "etape": 1, "texte": "Appelez un collègue en renfort."},
    {"id": "SECOURS_MEDICAUX", "etape": 1, "texte": "Appelez le 15 en cas de danger."},
    {"id": "CON_PAROLE_APAISANTE", "etape": 2, "texte": "Parlez peu, d'une voix calme."},
    {"id": "STR_PRESENCE_CALME", "etape": 2, "texte": "Restez présent, sans solliciter."},
    {"id": "STR_CHANGEMENT_INTERLOCUTEUR", "etape": 2, "texte": "Passez le relais à un adulte connu."},
    {"id": "STR_ECOUTE_REFORMULATION", "etape": 2, "texte": "Écoutez et reformulez simplement."},
    {"id": "STR_PAUSE_ACCOMPAGNEE", "etape": 3, "texte": "Proposez une pause accompagnée."},
    {"id": "CON_RETRAIT_SALLE_APAISEMENT", "etape": 3, "texte": "Proposez le coin calme, porte ouverte."},
    {"id": "STR_ACTIVITE_DERIVATIVE", "etape": 3, "texte": "Proposez une activité de décharge."},
    {"id": "STR_CHOIX_LIMITE", "etape": 3, "texte": "Proposez un choix entre deux options."},
    {"id": "STR_NEGOCIATION", "etape": 3, "texte": "Proposez d'aménager la consigne."},
    {"id": "STR_ANTICIPATION_VISUELLE", "etape": 3, "texte": "Montrez la suite avec un support visuel."},
]


def _split_semicolon(val: Any) -> list[str]:
    if pd.isna(val):
        return []
    return [x.strip() for x in str(val).split(";") if x.strip()]


class DitepDataLoader:
    """Charge l'Excel en mémoire et construit les payloads strictement anonymisés."""

    def __init__(self, excel_path: str | Path):
        xls = pd.ExcelFile(excel_path)
        self.jeunes = pd.read_excel(xls, sheet_name="jeunes")
        self.incidents = pd.read_excel(xls, sheet_name="incidents")
        self.codes = pd.read_excel(xls, sheet_name="codes")
        self.lieux = pd.read_excel(xls, sheet_name="lieux")

        self.code_map: dict[str, str] = dict(zip(self.codes["code"], self.codes["libelle"]))
        self.lieu_map: dict[str, str] = dict(zip(self.lieux["lieu_id"], self.lieux["libelle"]))

    def _decode(self, code_list: list[str]) -> list[CodeLibelle]:
        return [
            CodeLibelle(code=c, libelle=self.code_map.get(c, c))
            for c in code_list
            if c and c != "NON_IDENTIFIE"
        ]

    def get_jeune_row(self, id_jeune: str) -> pd.Series:
        rows = self.jeunes[self.jeunes["id_jeune"] == id_jeune]
        if rows.empty:
            raise KeyError(f"Jeune introuvable : {id_jeune}")
        return rows.iloc[0]

    def build_profil_input(
        self,
        id_jeune: str,
        role_utilisateur: RoleUtilisateur,
        niveau_acces: NiveauAcces = "fiche_transmise_tiers",
    ) -> ProfilLLMInput:
        row = self.get_jeune_row(id_jeune)

        facteurs = _split_semicolon(row["facteurs_protecteurs"])
        declencheurs_codes = _split_semicolon(row["declencheurs_connus"])

        if niveau_acces == "fiche_transmise_tiers":
            facteurs = [
                f for f in facteurs if not any(k in f.lower() for k in FAMILY_KEYWORDS)
            ]
            declencheurs_codes = [
                c for c in declencheurs_codes if c not in SENSITIVE_DEC_CODES_TIERS
            ]

        known_dec_set = set(declencheurs_codes)
        known_eff_codes = _split_semicolon(row["strategies_efficaces_connues"])
        known_eff_set = set(known_eff_codes)
        known_avoid_codes = _split_semicolon(row["strategies_a_eviter_connues"])
        known_pre_codes = _split_semicolon(row["signes_precurseurs_connus"])

        diag_fonct = (
            None
            if pd.isna(row["diagnostic_fonctionnel"])
            else str(row["diagnostic_fonctionnel"]).strip()
        )

        profil = ProfilJeuneAnonymiseInput(
            age_au_01_09_2025=int(row["age_au_01_09_2025"]),
            scolarite=str(row["scolarite"]),
            niveau_scolaire=str(row["niveau_scolaire"]),
            diagnostic_fonctionnel=diag_fonct,
            facteurs_protecteurs=facteurs,
            besoins=_split_semicolon(row["besoins"]),
            declencheurs_connus=self._decode(declencheurs_codes),
            signes_precurseurs_connus=self._decode(known_pre_codes),
            strategies_efficaces_connues=self._decode(known_eff_codes),
            strategies_a_eviter_connues=self._decode(known_avoid_codes),
        )

        inc = self.incidents[self.incidents["id_jeune"] == id_jeune].copy()
        agregats = self._aggregate_incidents(
            inc=inc,
            role_utilisateur=role_utilisateur,
            niveau_acces=niveau_acces,
            known_dec_set=known_dec_set,
            known_eff_set=known_eff_set,
        )

        return ProfilLLMInput(
            contexte_app=ContexteAppInput(
                role_utilisateur=role_utilisateur,
                niveau_acces=niveau_acces,
            ),
            profil_jeune_anonymise=profil,
            agregats_incidents=agregats,
        )

    def build_static_reponses(self, id_jeune: str) -> list[ReponseItemOutput]:
        """Remplit le bloc Réponses sans LLM quand le jeune a 0 incident."""
        row = self.get_jeune_row(id_jeune)
        items: list[ReponseItemOutput] = []
        for code in _split_semicolon(row["strategies_efficaces_connues"]):
            items.append(
                ReponseItemOutput(
                    label=STATIC_STR_SHORT_LABELS.get(code, code)[:28],
                    tag="aide",
                    code_source=code,
                    origine="dossier",
                    alerte_terrain=False,
                )
            )
        for code in _split_semicolon(row["strategies_a_eviter_connues"]):
            items.append(
                ReponseItemOutput(
                    label=STATIC_STR_SHORT_LABELS.get(code, code)[:28],
                    tag="a_eviter",
                    code_source=code,
                    origine="dossier",
                    alerte_terrain=False,
                )
            )
        return items

    def build_crisis_prompt_payload(
        self,
        id_jeune: str,
        role_utilisateur: RoleUtilisateur,
        transcription: str,
    ) -> dict[str, Any]:
        """Mini-payload ultra-léger (< 250 tokens) pour l'écran Crise."""
        row = self.get_jeune_row(id_jeune)
        avoid_codes = set(_split_semicolon(row["strategies_a_eviter_connues"]))
        eff_codes = _split_semicolon(row["strategies_efficaces_connues"])

        # Exclure d'office de la bibliothèque toute stratégie contre-indiquée pour ce jeune
        biblio_autorisee = [
            c for c in BIBLIOTHEQUE_CRISE if c["id"] not in avoid_codes
        ]

        return {
            "role_utilisateur": role_utilisateur,
            "transcription_vocale": transcription.strip(),
            "strategies_efficaces_jeune": [
                {"code": c, "libelle": self.code_map.get(c, c)} for c in eff_codes
            ],
            "strategies_interdites_jeune": [
                {"code": c, "libelle": self.code_map.get(c, c)} for c in avoid_codes
            ],
            "interets_derivatifs": [
                f
                for f in _split_semicolon(row["facteurs_protecteurs"])
                if not any(k in f.lower() for k in FAMILY_KEYWORDS)
            ],
            "bibliotheque_autorisee": biblio_autorisee,
        }

    def _aggregate_incidents(
        self,
        inc: pd.DataFrame,
        role_utilisateur: RoleUtilisateur,
        niveau_acces: NiveauAcces,
        known_dec_set: set[str],
        known_eff_set: set[str],
    ) -> AgregatsIncidentsInput:
        n = len(inc)
        if n == 0:
            return AgregatsIncidentsInput(nb_incidents_total=0)

        taux_des = round(float((inc["evolution"] == "DESESCALADE_REUSSIE").mean()), 2)
        durees = inc["duree_crise_min"].dropna()
        duree_med = round(float(durees.median()), 1) if not durees.empty else None
        taux_debrief = round(float((inc["debriefing_jeune"] == "OUI").mean()), 2)

        lieu_counts = inc["lieu_id"].dropna().value_counts()
        top_lieu = self.lieu_map.get(lieu_counts.index[0]) if not lieu_counts.empty else None
        creneau_counts = inc["creneau"].dropna().value_counts()
        top_creneau = str(creneau_counts.index[0]) if not creneau_counts.empty else None

        # Signes précurseurs observés (priorité au même rôle + avant passage à l'acte)
        sign_stats: dict[str, dict[str, Any]] = {}
        for _, r in inc.iterrows():
            same_role = str(r["role_premier_intervenant"]) == role_utilisateur
            is_pa = str(r["passage_a_lacte"]) == "OUI"
            for code in _split_semicolon(r["signes_precurseurs_observes"]):
                st = sign_stats.setdefault(code, {"nb": 0, "same_role": False, "pa": 0})
                st["nb"] += 1
                st["same_role"] = st["same_role"] or same_role
                if is_pa:
                    st["pa"] += 1

        sorted_signs = sorted(
            sign_stats.items(),
            key=lambda kv: (kv[1]["same_role"], kv[1]["nb"], kv[1]["pa"]),
            reverse=True,
        )[:2]
        top_signes = [
            SigneObserveStat(
                code=c,
                libelle=self.code_map.get(c, c),
                nb_occurrences=st["nb"],
                meme_role=st["same_role"],
                avant_passage_a_lacte=st["pa"],
            )
            for c, st in sorted_signs
        ]

        # Techniques de désescalade
        tech_stats: dict[str, dict[str, int]] = {}
        for _, r in inc.iterrows():
            is_succ = str(r["evolution"]) == "DESESCALADE_REUSSIE"
            is_pa = str(r["passage_a_lacte"]) == "OUI"
            for code in _split_semicolon(r["techniques_desescalade"]):
                st = tech_stats.setdefault(code, {"succes": 0, "pa": 0, "tentatives": 0})
                st["tentatives"] += 1
                if is_succ:
                    st["succes"] += 1
                if is_pa:
                    st["pa"] += 1

        def _to_stat(code: str, st: dict[str, int]) -> StrategieTerrainStat:
            return StrategieTerrainStat(
                code=code,
                libelle=self.code_map.get(code, code),
                succes=st["succes"],
                passages_a_lacte=st["pa"],
                tentatives=st["tentatives"],
            )

        top_des_reussie = [
            _to_stat(c, st)
            for c, st in sorted(
                tech_stats.items(), key=lambda kv: (kv[1]["succes"], kv[1]["tentatives"]), reverse=True
            )
            if st["succes"] > 0
        ][:2]

        top_pa = [
            _to_stat(c, st)
            for c, st in sorted(
                tech_stats.items(), key=lambda kv: (kv[1]["pa"], kv[1]["tentatives"]), reverse=True
            )
            if st["pa"] > 0
        ][:2]

        leviers_emergents = [
            _to_stat(c, st)
            for c, st in sorted(tech_stats.items(), key=lambda kv: kv[1]["succes"], reverse=True)
            if c not in known_eff_set and st["succes"] >= 2
        ]

        strategies_en_echec = [
            _to_stat(c, st)
            for c, st in tech_stats.items()
            if c in known_eff_set and st["tentatives"] >= 3 and (st["pa"] / st["tentatives"]) >= 0.5
        ]

        dec_counts = Counter(
            str(d).strip()
            for d in inc["declencheur_identifie_equipe"].dropna()
            if str(d).strip() and str(d).strip() != "NON_IDENTIFIE"
        )
        declencheurs_emergents = [
            DeclencheurEmergentStat(
                code=c,
                libelle=self.code_map.get(c, c),
                nb_occurrences=cnt,
            )
            for c, cnt in dec_counts.most_common()
            if cnt >= 2
            and c not in known_dec_set
            and not (niveau_acces == "fiche_transmise_tiers" and c in SENSITIVE_DEC_CODES_TIERS)
        ]

        # 3 à 5 dernières paroles du jeune dédoublonnées
        inc_sorted = inc.sort_values("date", ascending=False)
        paroles: list[str] = []
        seen: set[str] = set()
        for p in inc_sorted["parole_du_jeune_debrief"].dropna():
            txt = str(p).strip()
            if txt and txt not in seen:
                seen.add(txt)
                paroles.append(txt)
            if len(paroles) >= 5:
                break

        return AgregatsIncidentsInput(
            nb_incidents_total=n,
            taux_desescalade_reussie=taux_des,
            duree_crise_mediane_min=duree_med,
            taux_debriefing_jeune=taux_debrief,
            contexte_dominant=ContexteDominant(lieu_libelle=top_lieu, creneau=top_creneau),
            top_signes_observes=top_signes,
            top_techniques_desescalade_reussie=top_des_reussie,
            top_techniques_passage_a_lacte=top_pa,
            declencheurs_emergents=declencheurs_emergents,
            leviers_emergents=leviers_emergents,
            strategies_dossier_en_echec=strategies_en_echec,
            paroles_du_jeune_debrief=paroles,
        )

    def build_formation_input(
        self,
        id_jeune: str,
        role_utilisateur: RoleUtilisateur,
        niveau_acces: NiveauAcces = "fiche_transmise_tiers",
    ) -> FormationLLMInput:
        """Construit le plan déterministe des 6 situations anonymisées pour Gemini."""
        profil_in = self.build_profil_input(id_jeune, role_utilisateur, niveau_acces)
        p = profil_in.profil_jeune_anonymise
        ag = profil_in.agregats_incidents

        def _dedup(items: list[CodeLibelle]) -> list[CodeLibelle]:
            seen: set[str] = set()
            out: list[CodeLibelle] = []
            for it in items:
                if it.code not in seen:
                    seen.add(it.code)
                    out.append(it)
            return out

        decs = _dedup(
            list(p.declencheurs_connus)
            + [CodeLibelle(code=d.code, libelle=d.libelle) for d in ag.declencheurs_emergents]
        ) or self._decode(DEFAULT_DEC_CODES)

        signs = _dedup(
            [CodeLibelle(code=s.code, libelle=s.libelle) for s in ag.top_signes_observes]
            + list(p.signes_precurseurs_connus)
        ) or self._decode(DEFAULT_PRE_CODES)

        effs = _dedup(
            list(p.strategies_efficaces_connues)
            + [CodeLibelle(code=s.code, libelle=s.libelle) for s in ag.leviers_emergents]
        ) or self._decode(DEFAULT_EFF_CODES)

        avoids = _dedup(
            list(p.strategies_a_eviter_connues) + self._decode(DEFAULT_AVOID_CODES)
        )
        # Garantit au moins 2 stratégies distinctes à éviter
        if len(avoids) < 2:
            avoids = self._decode(DEFAULT_AVOID_CODES)

        contexts = ROLE_CONTEXTS.get(role_utilisateur, DEFAULT_CONTEXTS)

        plan: list[PlanSituationInput] = []
        for idx in range(6):
            ctx_label, ctx_desc = contexts[idx % len(contexts)]
            avoid_1 = avoids[idx % len(avoids)]
            avoid_2 = avoids[(idx + 1) % len(avoids)]
            plan.append(
                PlanSituationInput(
                    index=idx + 1,
                    contexte_groupe=ctx_label,
                    lieu_caracteristiques=ctx_desc,
                    declencheur=decs[idx % len(decs)],
                    signe_precurseur=signs[idx % len(signs)],
                    strategie_adaptee=effs[idx % len(effs)],
                    strategies_a_eviter=[avoid_1, avoid_2],
                )
            )

        return FormationLLMInput(
            role_utilisateur=role_utilisateur,
            niveau_acces=niveau_acces,
            jeton_jeune="[JEUNE]",
            profil_synthese=ProfilFormationInput(
                age_au_01_09_2025=p.age_au_01_09_2025,
                niveau_scolaire=p.niveau_scolaire,
                diagnostic_fonctionnel=p.diagnostic_fonctionnel,
                besoins=p.besoins,
                paroles_du_jeune_debrief=ag.paroles_du_jeune_debrief,
            ),
            plan_situations=plan,
        )