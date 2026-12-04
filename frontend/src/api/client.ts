// Point d'entrée unique vers les données (mode hybride : mockApi + FastAPI/Gemini).
import type {
  ChildSummary,
  Crisis,
  Fiche,
  Incident,
  Invitation,
  NewIncident,
  Reactions,
  RoleId,
  Share,
  ShareRequest,
  Training,
  TrainingModule,
  TrainingTheme,
  User,
} from './types'
import type {
  CriseResponse,
  FormationBatchResponse,
  NiveauAcces,
  ProfilSyntheseResponse,
  RoleUtilisateur,
  SituationFormation,
} from './aiTypes'
import { mockApi } from './mock'

export type Api = {
  getMe(): Promise<User>
  updateMe(patch: Partial<User>): Promise<User>
  getChildren(): Promise<ChildSummary[]>
  getInvitations(): Promise<Invitation[]>
  answerInvitation(id: string, accept: boolean): Promise<void>
  getFiche(childId: string): Promise<Fiche>
  getReactions(childId: string): Promise<Reactions>
  getIncidents(childId: string): Promise<Incident[]>
  createIncident(childId: string, data: NewIncident): Promise<Incident>
  getTraining(childId: string): Promise<Training>
  completeModule(childId: string, moduleId: string): Promise<void>
  getCrisis(childId: string): Promise<Crisis>
  createShare(childId: string, req: ShareRequest): Promise<Share>
}

const AI_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

const ROLE_MAP: Record<RoleId, RoleUtilisateur> = {
  enseignant: 'ENS',
  educateur: 'ES',
  soignant: 'ES',
  accompagnant: 'AES',
  parent: 'PARENT',
}

function getNiveauAcces(role: RoleId): NiveauAcces {
  return role === 'educateur' || role === 'soignant'
    ? 'interne_ditep'
    : 'fiche_transmise_tiers'
}

// --- Suivi local des situations IA terminées ---
const AI_DONE_KEY = 'kap-ai-training-done-v1'

function loadAiDone(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(AI_DONE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function markAiDone(childId: string, moduleId: string) {
  const map = loadAiDone()
  const set = new Set(map[childId] ?? [])
  set.add(moduleId)
  map[childId] = [...set]
  try {
    localStorage.setItem(AI_DONE_KEY, JSON.stringify(map))
  } catch {
    /* ignoré */
  }
}

// --- Cache des promesses IA ---
const profilPromiseCache = new Map<string, Promise<ProfilSyntheseResponse>>()
const formationPromiseCache = new Map<string, Promise<FormationBatchResponse>>()

async function fetchJsonIA<T>(url: string): Promise<T> {
  const res = await fetch(url)
  const contentType = res.headers.get('content-type') ?? ''
  if (!res.ok || !contentType.includes('application/json')) {
    throw new Error(`GET ${url} → ${res.status} (${contentType})`)
  }
  return (await res.json()) as T
}

async function fetchProfilIA(childId: string): Promise<ProfilSyntheseResponse> {
  const me = await mockApi.getMe()
  const roleApi = ROLE_MAP[me.role] ?? 'ENS'
  const niveau = getNiveauAcces(me.role)
  const key = `${childId}:${roleApi}:${niveau}`

  const cached = profilPromiseCache.get(key)
  if (cached) return cached

  const params = new URLSearchParams({ role_utilisateur: roleApi, niveau_acces: niveau })
  const req = fetchJsonIA<ProfilSyntheseResponse>(
    `${AI_BASE}/api/profil/${encodeURIComponent(childId)}?${params.toString()}`,
  ).catch((err) => {
    profilPromiseCache.delete(key)
    throw err
  })

  profilPromiseCache.set(key, req)
  return req
}

async function fetchFormationIA(childId: string): Promise<FormationBatchResponse> {
  const me = await mockApi.getMe()
  const roleApi = ROLE_MAP[me.role] ?? 'ENS'
  const niveau = getNiveauAcces(me.role)
  const key = `${childId}:${roleApi}:${niveau}`

  const cached = formationPromiseCache.get(key)
  if (cached) return cached

  const params = new URLSearchParams({ role_utilisateur: roleApi, niveau_acces: niveau })
  const req = fetchJsonIA<FormationBatchResponse>(
    `${AI_BASE}/api/formation/${encodeURIComponent(childId)}?${params.toString()}`,
  ).catch((err) => {
    formationPromiseCache.delete(key)
    throw err
  })

  formationPromiseCache.set(key, req)
  return req
}

function hydrateName(text: string, firstName: string): string {
  return text.replace(/\[JEUNE\]/gi, firstName)
}

function mapSituationToModule(
  sit: SituationFormation,
  idx: number,
  childName: string,
  doneSet: Set<string>,
): TrainingModule {
  const id = `ia-${sit.id_situation || idx + 1}`
  const rawOptions = [
    { label: hydrateName(sit.reponse_adaptee.texte, childName), correct: true },
    { label: hydrateName(sit.distracteurs[0].texte, childName), correct: false },
    { label: hydrateName(sit.distracteurs[1].texte, childName), correct: false },
  ]

  // Rotation déterministe pour varier la position de la bonne réponse (b, c, a, ...)
  const shift = (idx + 1) % 3
  const ordered = [
    rawOptions[(0 + shift) % 3],
    rawOptions[(1 + shift) % 3],
    rawOptions[(2 + shift) % 3],
  ].map((opt, i) => ({
    id: (['a', 'b', 'c'] as const)[i],
    label: opt.label,
    correct: opt.correct,
  }))

  return {
    id,
    title: hydrateName(sit.titre_menu, childName),
    place: `${sit.contexte_groupe} · ${sit.tag_declencheur}`,
    done: doneSet.has(id),
    situation: hydrateName(sit.situation_texte, childName),
    prompt: sit.question || 'Que faites-vous en premier ?',
    options: ordered,
    points: [
      { kind: 'signal', text: hydrateName(sit.explication.signal, childName) },
      { kind: 'aide', text: hydrateName(sit.explication.aide, childName) },
      { kind: 'eviter', text: hydrateName(sit.explication.a_eviter, childName) },
    ],
    source: `Fiche de ${childName} · personnalisé par IA · à valider par l’équipe`,
  }
}

/** Appel temps réel pour l'écran Crise (transcription vocale -> 3 micro-consignes). */
export async function fetchCriseConsignesIA(
  childId: string,
  transcription: string,
): Promise<{ crisis: Crisis; raw: CriseResponse }> {
  const [me, baseCrisis] = await Promise.all([mockApi.getMe(), mockApi.getCrisis(childId)])
  const roleApi = ROLE_MAP[me.role] ?? 'ENS'

  const res = await fetch(`${AI_BASE}/api/crise/consignes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id_jeune: childId,
      role_utilisateur: roleApi,
      transcription,
    }),
  })
  if (!res.ok) throw new Error(`POST /api/crise/consignes → ${res.status}`)

  const raw = (await res.json()) as CriseResponse
  const crisis: Crisis = {
    ...baseCrisis,
    steps: raw.consignes.map((c) => ({ title: c.texte })),
  }
  return { crisis, raw }
}

export const api: Api = {
  ...mockApi,

  async getFiche(childId: string): Promise<Fiche> {
    const base = await mockApi.getFiche(childId)
    try {
      const ai = await fetchProfilIA(childId)
      return {
        ...base,
        forces: ai.forces.map((f) => f.label),
        leviers: ai.leviers.map((l) => l.label),
        enBref: [
          { kind: 'signal', title: ai.en_bref.signal_alerte.label },
          { kind: 'aide', title: ai.en_bref.ce_qui_laide.label },
          { kind: 'eviter', title: ai.en_bref.a_eviter.label },
        ],
      }
    } catch (err) {
      console.warn(`[kap IA] Fallback mock pour getFiche(${childId}) :`, err)
      return base
    }
  },

  async getReactions(childId: string): Promise<Reactions> {
    const base = await mockApi.getReactions(childId)
    try {
      const ai = await fetchProfilIA(childId)
      return {
        triggers: ai.reactions.declencheurs.map((d) => d.label),
        signal: ai.reactions.signal_principal.label,
        responses: ai.reactions.reponses.map((r) => ({
          label: r.label,
          kind: r.tag === 'aide' ? 'aide' : 'eviter',
        })),
        vigilance: ai.reactions.note_vigilance || base.vigilance,
      }
    } catch (err) {
      console.warn(`[kap IA] Fallback mock pour getReactions(${childId}) :`, err)
      return base
    }
  },

  async getTraining(childId: string): Promise<Training> {
    const base = await mockApi.getTraining(childId)
    try {
      const ai = await fetchFormationIA(childId)
      const doneSet = new Set(loadAiDone()[childId] ?? [])
      const aiTheme: TrainingTheme = {
        id: 'ia-personnalise',
        title: `Mises en situation pour ${base.childName}`,
        recommended: true,
        situations: ai.situations.map((s, idx) =>
          mapSituationToModule(s, idx, base.childName, doneSet),
        ),
      }
      return {
        childName: base.childName,
        themes: [aiTheme, ...base.themes],
      }
    } catch (err) {
      console.warn(`[kap IA] Fallback mock pour getTraining(${childId}) :`, err)
      return base
    }
  },

  async completeModule(childId: string, moduleId: string): Promise<void> {
    if (moduleId.startsWith('ia-')) {
      markAiDone(childId, moduleId)
    }
    return mockApi.completeModule(childId, moduleId)
  },
}

export const usingDemoData = false