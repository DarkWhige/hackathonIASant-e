from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field, model_validator


# ==============================================================================
# TYPES COMMUNS
# ==============================================================================

RoleUtilisateur = Literal[
    "ENS",
    "ES",
    "ME",
    "AES",
    "VEILLEUR",
    "CHAUFFEUR",
    "ANIMATEUR",
    "PARENT",
]

NiveauAcces = Literal["interne_ditep", "fiche_transmise_tiers"]
OrigineDonnee = Literal["dossier", "incidents_observes"]


class CodeLibelle(BaseModel):
    """Code métier issu de l'onglet `codes` déjà décodé côté Python."""

    code: str
    libelle: str


# ==============================================================================
# 1. PROFIL UNIFIÉ (Slides 1, 4, 5) — Mistral Small 3
# ==============================================================================

class SigneObserveStat(BaseModel):
    code: str
    libelle: str
    nb_occurrences: int
    meme_role: bool = False
    avant_passage_a_lacte: int = 0


class DeclencheurEmergentStat(BaseModel):
    code: str
    libelle: str
    nb_occurrences: int


class StrategieTerrainStat(BaseModel):
    code: str
    libelle: str
    succes: int = 0
    passages_a_lacte: int = 0
    tentatives: int


class ContexteDominant(BaseModel):
    lieu_libelle: Optional[str] = None
    creneau: Optional[str] = None


class AgregatsIncidentsInput(BaseModel):
    """Agrégats calculés en Python (jamais de lignes brutes ni de `recit_libre`)."""

    nb_incidents_total: int = 0
    taux_desescalade_reussie: Optional[float] = None
    duree_crise_mediane_min: Optional[float] = None
    taux_debriefing_jeune: Optional[float] = None
    contexte_dominant: ContexteDominant = Field(default_factory=ContexteDominant)
    top_signes_observes: list[SigneObserveStat] = Field(default_factory=list)
    top_techniques_desescalade_reussie: list[StrategieTerrainStat] = Field(default_factory=list)
    top_techniques_passage_a_lacte: list[StrategieTerrainStat] = Field(default_factory=list)
    declencheurs_emergents: list[DeclencheurEmergentStat] = Field(default_factory=list)
    leviers_emergents: list[StrategieTerrainStat] = Field(default_factory=list)
    strategies_dossier_en_echec: list[StrategieTerrainStat] = Field(default_factory=list)
    paroles_du_jeune_debrief: list[str] = Field(default_factory=list, max_length=5)


class ProfilJeuneAnonymiseInput(BaseModel):
    """Uniquement les champs autorisés de la table `jeunes` (décodés)."""

    age_au_01_09_2025: int
    scolarite: str
    niveau_scolaire: str
    diagnostic_fonctionnel: Optional[str] = None
    facteurs_protecteurs: list[str] = Field(default_factory=list)
    besoins: list[str] = Field(default_factory=list)
    declencheurs_connus: list[CodeLibelle] = Field(default_factory=list)
    signes_precurseurs_connus: list[CodeLibelle] = Field(default_factory=list)
    strategies_efficaces_connues: list[CodeLibelle] = Field(default_factory=list)
    strategies_a_eviter_connues: list[CodeLibelle] = Field(default_factory=list)


class ContexteAppInput(BaseModel):
    role_utilisateur: RoleUtilisateur
    niveau_acces: NiveauAcces = "fiche_transmise_tiers"


class ProfilLLMInput(BaseModel):
    """Payload complet envoyé à Mistral Small 3."""

    contexte_app: ContexteAppInput
    profil_jeune_anonymise: ProfilJeuneAnonymiseInput
    agregats_incidents: AgregatsIncidentsInput


# --- Sortie structurée attendue de Mistral Small 3 ---

class ItemCodeLabel(BaseModel):
    label: str = Field(..., max_length=35, description="2 à 5 mots maximum")
    code_source: str = Field(..., description="Code exact issu de l'onglet codes")


class EnBrefOutput(BaseModel):
    signal_alerte: ItemCodeLabel
    ce_qui_laide: ItemCodeLabel
    a_eviter: ItemCodeLabel


class ForceItemOutput(BaseModel):
    label: str = Field(..., max_length=25, description="Pastille courte de 1 à 3 mots")
    source: Literal["facteurs_protecteurs", "diagnostic_fonctionnel", "incidents"]


class LevierItemOutput(BaseModel):
    label: str = Field(..., max_length=40, description="Action concrète de 3 à 5 mots")
    origine: OrigineDonnee
    code_source: Optional[str] = None
    valide_equipe: bool


class DeclencheurItemOutput(BaseModel):
    label: str = Field(..., max_length=28)
    code_source: str
    origine: OrigineDonnee


class SignalPrincipalOutput(BaseModel):
    label: str = Field(..., max_length=35)
    code_source: str
    origine: OrigineDonnee


class ReponseItemOutput(BaseModel):
    label: str = Field(..., max_length=28)
    tag: Literal["aide", "a_eviter"]
    code_source: str
    origine: OrigineDonnee
    alerte_terrain: bool = Field(
        default=False,
        description="True si une stratégie du dossier a échoué >= 50% sur >= 3 tentatives",
    )


class ReactionsOutput(BaseModel):
    declencheurs: list[DeclencheurItemOutput] = Field(..., min_length=1, max_length=4)
    signal_principal: SignalPrincipalOutput
    reponses: list[ReponseItemOutput] = Field(..., min_length=2, max_length=6)
    note_vigilance: Optional[str] = Field(
        default=None,
        max_length=85,
        description="Phrase courte neutre et actionnable (encadré bas Slide 5)",
    )


class ProfilMetaOutput(BaseModel):
    role_utilisateur: RoleUtilisateur
    niveau_acces: NiveauAcces
    mode_reponses: Literal["llm", "statique"] = "llm"


class ProfilSyntheseOutput(BaseModel):
    """Réponse JSON unique couvrant En bref (Slide 1), Fiche (Slide 4) et Réactions (Slide 5)."""

    meta: ProfilMetaOutput
    en_bref: EnBrefOutput
    forces: list[ForceItemOutput] = Field(..., min_length=2, max_length=4)
    leviers: list[LevierItemOutput] = Field(..., min_length=2, max_length=4)
    reactions: ReactionsOutput

    @model_validator(mode="after")
    def ensure_signal_consistency(self) -> "ProfilSyntheseOutput":
        """Garantit la cohérence exacte entre Slide 1 (En bref) et Slide 5 (Signal)."""
        self.reactions.signal_principal.code_source = self.en_bref.signal_alerte.code_source
        self.reactions.signal_principal.label = self.en_bref.signal_alerte.label
        return self


# ==============================================================================
# 2. FORMATION — Batch 6 situations (Slides 7, 8, 9) — Mistral Large (temp=0.4)
# ==============================================================================

class PlanSituationInput(BaseModel):
    index: int = Field(..., ge=1, le=6)
    contexte_groupe: str
    lieu_caracteristiques: str
    declencheur: CodeLibelle
    signe_precurseur: CodeLibelle
    strategie_adaptee: CodeLibelle
    strategies_a_eviter: list[CodeLibelle] = Field(..., min_length=2, max_length=2)


class ProfilFormationInput(BaseModel):
    age_au_01_09_2025: int
    niveau_scolaire: str
    diagnostic_fonctionnel: Optional[str] = None
    besoins: list[str] = Field(default_factory=list)
    paroles_du_jeune_debrief: list[str] = Field(default_factory=list, max_length=5)


class FormationLLMInput(BaseModel):
    """Payload envoyé à Mistral Large (prénom remplacé par `[JEUNE]`)."""

    role_utilisateur: RoleUtilisateur
    niveau_acces: NiveauAcces = "fiche_transmise_tiers"
    jeton_jeune: str = "[JEUNE]"
    profil_synthese: ProfilFormationInput
    plan_situations: list[PlanSituationInput] = Field(..., min_length=6, max_length=6)


# --- Sortie structurée attendue de Mistral Large ---

class OptionFormationOutput(BaseModel):
    texte: str = Field(..., max_length=70)
    code_source: str


class ExplicationFormationOutput(BaseModel):
    signal: str = Field(..., max_length=50, description="Puce Œil")
    aide: str = Field(..., max_length=50, description="Puce Feuille")
    a_eviter: str = Field(..., max_length=50, description="Puce Interdit")


class SituationFormationOutput(BaseModel):
    id_situation: str
    contexte_groupe: str = Field(..., max_length=30)
    titre_menu: str = Field(..., max_length=30)
    tag_declencheur: str = Field(..., max_length=20)
    situation_texte: str = Field(..., max_length=150, description="2-3 phrases courtes avec [JEUNE]")
    question: str = Field(default="Que faites-vous en premier ?", max_length=50)
    reponse_adaptee: OptionFormationOutput
    distracteurs: list[OptionFormationOutput] = Field(..., min_length=2, max_length=2)
    explication: ExplicationFormationOutput
    statut_validation: Literal["a_valider_equipe", "valide"] = "a_valider_equipe"


class FormationBatchOutput(BaseModel):
    role_utilisateur: RoleUtilisateur
    nb_situations: int = 6
    situations: list[SituationFormationOutput] = Field(..., min_length=6, max_length=6)


# ==============================================================================
# 3. CRISE (Slide 10) — Sélection rapide sur bibliothèque fermée (15 consignes)
# ==============================================================================

class CriseRequestInput(BaseModel):
    """Requête envoyée par le front (texte transcrit par Vosk / Hey Kap)."""

    id_jeune: str
    role_utilisateur: RoleUtilisateur
    transcription: str = Field(..., min_length=1, max_length=500)


class CriseConsigneOutput(BaseModel):
    ordre: Literal[1, 2, 3]
    texte: str = Field(..., max_length=45)
    id_bibliotheque: str


class CriseOutput(BaseModel):
    niveau_alerte: Literal["modere", "eleve", "critique"]
    situation_detectee: str
    bouton_prioritaire: Literal["referent", "samu"]
    consignes: list[CriseConsigneOutput] = Field(..., min_length=3, max_length=3)
    texte_tts: str = Field(..., max_length=160)