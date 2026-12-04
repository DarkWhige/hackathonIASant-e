// Contrat de données attendu de l'API. Les données de démo (mock.ts) respectent ces types.

export type RoleId = 'parent' | 'enseignant' | 'educateur' | 'soignant' | 'accompagnant'

export type User = {
  id: string
  firstName: string
  lastName: string
  title: string // libellé affiché sous le nom, ex. « Enseignante »
  role: RoleId
  structure: string // ex. « DITEP · Comminges »
  avatarColor: string
  activeChildId: string
  activeShares: number
  notifications: { transitions: boolean; formation: boolean }
}

export type Tone = 'green' | 'violet' | 'amber' | 'coral' | 'grey'

export type ChildSummary = {
  id: string
  firstName: string
  age: number
  school: string // ex. « DITEP cycle 4 »
  color: string
  access: { label: string; tone: Tone }
}

export type Invitation = { id: string; childName: string; age: number; from: string; color: string }

export type EnBrefKind = 'signal' | 'aide' | 'eviter'

export type Fiche = {
  childId: string
  firstName: string
  age: number
  classLabel: string // ex. « Cycle 4 · Classe DITEP »
  updatedAt: string // ex. « 17/08/25 »
  referent: { label: string; phone: string }
  reperes: { label: string; value: string }[]
  forces: string[]
  leviers: string[]
  restricted: string[]
  enBref: { kind: EnBrefKind; title: string }[]
  contacts: { name: string; role: string; phone: string }[]
}

export type Reactions = {
  triggers: string[]
  signal: string
  responses: { label: string; kind: 'aide' | 'eviter' }[]
  vigilance: string
}

export type Incident = {
  id: string
  childId: string
  date: string // JJ/MM
  start: string // HH:MM
  end: string
  place: string
  observation: string
  words: string
  unknown: string
  recipients: string[]
}
export type NewIncident = Omit<Incident, 'id' | 'childId'>

export type TrainingPoint = { kind: EnBrefKind; text: string }
export type TrainingModule = {
  id: string
  title: string
  place: string // ex. « En classe », « Couloir · récré »
  done: boolean
  situation: string
  prompt: string
  options: { id: string; label: string; correct: boolean }[]
  points: TrainingPoint[]
  source: string
}
/** Thème de formation = un trouble, avec ses mises en situation */
export type TrainingTheme = { id: string; title: string; recommended: boolean; situations: TrainingModule[] }
export type Training = { childName: string; themes: TrainingTheme[] }

export type Crisis = {
  steps: { title: string }[]
  emergency: { number: string; label: string }
  referent: { short: string; label: string; phone: string }
}

export type ShareRequest = {
  recipient: string
  sections: string[]
  duration: '1h' | '24h' | '7j'
}
export type Share = { url: string; expiresAt: string }
