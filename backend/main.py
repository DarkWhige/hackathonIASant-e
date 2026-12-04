import os
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from services.schemas import (
    CriseOutput,
    CriseRequestInput,
    NiveauAcces,
    ProfilSyntheseOutput,
    RoleUtilisateur,
    FormationBatchOutput
)
from services.ai_orchestrator import (
    generate_crisis_consignes,
    generate_profil_synthese,
    generate_formation_batch
)
from services.data_loader import DitepDataLoader

load_dotenv()

EXCEL_PATH = Path(os.getenv("EXCEL_PATH", "data/Ditep_Defi2_jeu_de_donnees_v2.xlsx"))
loader = DitepDataLoader(EXCEL_PATH)

app = FastAPI(
    title="kap — Backend IA",
    version="0.1.0",
    description="API d'aide à la médiation, au profil opérationnel et à la gestion de crise (données synthétiques).",
)

# Autorise le front local (localhost:5173) et le téléphone Android sur le Wi-Fi local
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Cache en mémoire (clé : (id_jeune, role_utilisateur, niveau_acces))
PROFIL_CACHE: dict[tuple[str, str, str], ProfilSyntheseOutput] = {}


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "nb_jeunes_charges": int(len(loader.jeunes)),
        "nb_incidents_charges": int(len(loader.incidents)),
        "gemini_key_presente": bool(os.getenv("GEMINI_API_KEY")),
    }


@app.get("/api/jeunes")
def list_jeunes():
    """Liste légère pour le sélecteur d'enfant (bouton 'Changer' sur Accueil)."""
    cols = [
        "id_jeune",
        "prenom_fictif",
        "age_au_01_09_2025",
        "scolarite",
        "niveau_scolaire",
        "id_referent",
        "date_maj_plan_de_crise",
    ]
    return loader.jeunes[cols].fillna("").to_dict(orient="records")


@app.get("/api/profil/{id_jeune}", response_model=ProfilSyntheseOutput)
def get_profil_synthese(
    id_jeune: str,
    role_utilisateur: RoleUtilisateur = Query(default="ENS"),
    niveau_acces: NiveauAcces = Query(default="fiche_transmise_tiers"),
    force_refresh: bool = Query(default=False),
):
    """Génère (ou lit depuis le cache) En bref + Forces + Leviers + Réactions."""
    cache_key = (id_jeune, role_utilisateur, niveau_acces)
    if not force_refresh and cache_key in PROFIL_CACHE:
        return PROFIL_CACHE[cache_key]

    try:
        result = generate_profil_synthese(
            loader=loader,
            id_jeune=id_jeune,
            role_utilisateur=role_utilisateur,
            niveau_acces=niveau_acces,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Erreur génération profil : {exc}") from exc

    PROFIL_CACHE[cache_key] = result
    return result


@app.post("/api/crise/consignes", response_model=CriseOutput)
def post_crise_consignes(body: CriseRequestInput):
    """Sélectionne 3 micro-consignes sécurisées à partir de la transcription vocale (Vosk / Hey Kap)."""
    try:
        return generate_crisis_consignes(
            loader=loader,
            id_jeune=body.id_jeune,
            role_utilisateur=body.role_utilisateur,
            transcription=body.transcription,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

FORMATION_CACHE: dict[tuple[str, str, str], FormationBatchOutput] = {}


@app.get("/api/formation/{id_jeune}", response_model=FormationBatchOutput)
def get_formation_batch(
    id_jeune: str,
    role_utilisateur: RoleUtilisateur = Query(default="ENS"),
    niveau_acces: NiveauAcces = Query(default="fiche_transmise_tiers"),
    force_refresh: bool = Query(default=False),
):
    """Génère (ou sert depuis le cache) 6 mises en situation personnalisées pour le jeune."""
    cache_key = (id_jeune, role_utilisateur, niveau_acces)
    if not force_refresh and cache_key in FORMATION_CACHE:
        return FORMATION_CACHE[cache_key]

    try:
        result = generate_formation_batch(
            loader=loader,
            id_jeune=id_jeune,
            role_utilisateur=role_utilisateur,
            niveau_acces=niveau_acces,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Erreur génération formation : {exc}") from exc

    FORMATION_CACHE[cache_key] = result
    return result