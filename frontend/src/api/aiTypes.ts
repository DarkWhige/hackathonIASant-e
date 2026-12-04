export type RoleUtilisateur =
  | "ENS"
  | "ES"
  | "ME"
  | "AES"
  | "VEILLEUR"
  | "CHAUFFEUR"
  | "ANIMATEUR"
  | "PARENT";

export type NiveauAcces = "interne_ditep" | "fiche_transmise_tiers";
export type OrigineDonnee = "dossier" | "incidents_observes";

// ============================================================================
// 1. PROFIL UNIFIÉ (Slides 1, 4, 5)
// ============================================================================

export interface ItemCodeLabel {
  label: string;
  code_source: string;
}

export interface EnBref {
  signal_alerte: ItemCodeLabel;
  ce_qui_laide: ItemCodeLabel;
  a_eviter: ItemCodeLabel;
}

export interface ForceItem {
  label: string;
  source: "facteurs_protecteurs" | "diagnostic_fonctionnel" | "incidents";
}

export interface LevierItem {
  label: string;
  origine: OrigineDonnee;
  code_source: string | null;
  valide_equipe: boolean;
}

export interface DeclencheurItem {
  label: string;
  code_source: string;
  origine: OrigineDonnee;
}

export interface SignalPrincipal {
  label: string;
  code_source: string;
  origine: OrigineDonnee;
}

export interface ReponseItem {
  label: string;
  tag: "aide" | "a_eviter";
  code_source: string;
  origine: OrigineDonnee;
  alerte_terrain: boolean;
}

export interface Reactions {
  declencheurs: DeclencheurItem[];
  signal_principal: SignalPrincipal;
  reponses: ReponseItem[];
  note_vigilance?: string | null;
}

export interface ProfilSyntheseResponse {
  meta: {
    role_utilisateur: RoleUtilisateur;
    niveau_acces: NiveauAcces;
    mode_reponses: "llm" | "statique";
  };
  en_bref: EnBref;
  forces: ForceItem[];
  leviers: LevierItem[];
  reactions: Reactions;
}

// ============================================================================
// 2. FORMATION (Slides 7, 8, 9)
// ============================================================================

export interface OptionFormation {
  texte: string;
  code_source: string;
}

export interface ExplicationFormation {
  signal: string;
  aide: string;
  a_eviter: string;
}

export interface SituationFormation {
  id_situation: string;
  contexte_groupe: string;
  titre_menu: string;
  tag_declencheur: string;
  situation_texte: string; // Remplacer "[JEUNE]" par le prénom côté front
  question: string;
  reponse_adaptee: OptionFormation;
  distracteurs: [OptionFormation, OptionFormation];
  explication: ExplicationFormation;
  statut_validation: "a_valider_equipe" | "valide";
}

export interface FormationBatchResponse {
  role_utilisateur: RoleUtilisateur;
  nb_situations: number;
  situations: SituationFormation[];
}

// ============================================================================
// 3. CRISE (Slide 10)
// ============================================================================

export interface CriseRequest {
  id_jeune: string;
  role_utilisateur: RoleUtilisateur;
  transcription: string;
}

export interface CriseConsigne {
  ordre: 1 | 2 | 3;
  texte: string;
  id_bibliotheque: string;
}

export interface CriseResponse {
  niveau_alerte: "modere" | "eleve" | "critique";
  situation_detectee: string;
  bouton_prioritaire: "referent" | "samu";
  consignes: [CriseConsigne, CriseConsigne, CriseConsigne];
  texte_tts: string;
}