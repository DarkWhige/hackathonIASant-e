import json
from pydantic import BaseModel

from services.schemas import CriseConsigneOutput, CriseOutput, NiveauAcces, ProfilSyntheseOutput, RoleUtilisateur, FormationBatchOutput
from services.data_loader import BIBLIOTHEQUE_CRISE, DitepDataLoader
from services.llm_client import call_gemini_structured
from services.prompts import PROMPT_CRISE, PROMPT_PROFIL_UNIFIE, PROMPT_FORMATION_BATCH

RED_FLAG_KEYWORDS = (
    "sang", "blessé", "blesse", "blessure", "couteau", "arme",
    "route", "voiture", "mourir", "tuer", "suicide", "malaise", "inconscient",
)
VALID_CRISE_IDS = {c["id"]: c for c in BIBLIOTHEQUE_CRISE}


class _RawJsonPayload(BaseModel):
    data: dict

def generate_formation_batch(
    loader: DitepDataLoader,
    id_jeune: str,
    role_utilisateur: RoleUtilisateur,
    niveau_acces: NiveauAcces = "fiche_transmise_tiers",
) -> FormationBatchOutput:
    payload = loader.build_formation_input(id_jeune, role_utilisateur, niveau_acces)

    return call_gemini_structured(
        task="formation_batch",
        system_prompt=PROMPT_FORMATION_BATCH,
        payload=payload,
        response_model=FormationBatchOutput,
        temperature=0.4,
        thinking_level="low",
    )


def generate_profil_synthese(
    loader: DitepDataLoader,
    id_jeune: str,
    role_utilisateur: RoleUtilisateur,
    niveau_acces: NiveauAcces = "fiche_transmise_tiers",
) -> ProfilSyntheseOutput:
    payload = loader.build_profil_input(id_jeune, role_utilisateur, niveau_acces)

    result = call_gemini_structured(
        task="profil",
        system_prompt=PROMPT_PROFIL_UNIFIE,
        payload=payload,
        response_model=ProfilSyntheseOutput,
        temperature=0.1,
        thinking_level="low",
    )

    # Optimisation de votre spec : si 0 incident, on garantit des réponses 100 % déterministes
    if payload.agregats_incidents.nb_incidents_total == 0:
        result.reactions.reponses = loader.build_static_reponses(id_jeune)
        result.meta.mode_reponses = "statique"

    return result


def generate_crisis_consignes(
    loader: DitepDataLoader,
    id_jeune: str,
    role_utilisateur: RoleUtilisateur,
    transcription: str,
) -> CriseOutput:
    crisis_dict = loader.build_crisis_prompt_payload(id_jeune, role_utilisateur, transcription)
    interdits = {s["code"] for s in crisis_dict["strategies_interdites_jeune"]}

    # Garde-fou déterministe 1 : drapeau rouge avant même l'appel LLM
    lower_txt = transcription.lower()
    has_red_flag = any(k in lower_txt for k in RED_FLAG_KEYWORDS)

    try:
        res = call_gemini_structured(
            task="crise",
            system_prompt=PROMPT_CRISE,
            payload=_RawJsonPayload(data=crisis_dict),
            response_model=CriseOutput,
            temperature=0.0,
            thinking_level="minimal",
        )
        # Garde-fou déterministe 2 : vérifier que les 3 IDs existent et ne sont pas interdits
        ids_ok = all(
            c.id_bibliotheque in VALID_CRISE_IDS and c.id_bibliotheque not in interdits
            for c in res.consignes
        )
        if not ids_ok:
            raise ValueError("Consigne hors bibliothèque ou contre-indiquée")
    except Exception:
        # Fallback immédiat (0 risque de crash en démo)
        res = CriseOutput(
            niveau_alerte="critique" if has_red_flag else "eleve",
            situation_detectee="NON_IDENTIFIE",
            bouton_prioritaire="samu" if has_red_flag else "referent",
            consignes=[
                CriseConsigneOutput(ordre=1, id_bibliotheque="CON_EVACUATION_GROUPE", texte="Éloignez le public."),
                CriseConsigneOutput(ordre=2, id_bibliotheque="CON_PAROLE_APAISANTE", texte="Parlez peu, d'une voix calme."),
                CriseConsigneOutput(ordre=3, id_bibliotheque="STR_PAUSE_ACCOMPAGNEE", texte="Proposez une pause accompagnée."),
            ],
            texte_tts="Éloignez le public. Parlez peu, d'une voix calme. Proposez une pause accompagnée.",
        )

    if has_red_flag:
        res.niveau_alerte = "critique"
        res.bouton_prioritaire = "samu"
        res.consignes[0] = CriseConsigneOutput(
            ordre=1, id_bibliotheque="SECOURS_MEDICAUX", texte="Appelez le 15 en cas de danger."
        )
        res.texte_tts = " ".join(c.texte for c in res.consignes)

    return res