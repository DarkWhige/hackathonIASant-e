// Données de démo (fictives, contenus à valider) utilisées quand VITE_API_URL n'est pas défini.
// L'état modifié (incidents, progression, réglages…) est gardé dans le localStorage du téléphone.
import type {
  ChildSummary, Crisis, Fiche, Incident, Invitation, NewIncident, Reactions, Share, ShareRequest,
  Training, TrainingModule, User,
} from './types'
import type { Api } from './client'

const seed = () => ({
  me: {
    id: 'u1',
    firstName: 'Claire',
    lastName: 'Martin',
    title: 'Enseignante',
    role: 'enseignant',
    structure: 'DITEP · Comminges',
    avatarColor: '#6e62c4',
    activeChildId: 'J001',
    activeShares: 1,
    notifications: { transitions: true, formation: false },
  } as User,
  children: [
    { id: 'J001', firstName: 'Nino', age: 12, school: 'DITEP cycle 4', color: '#c98a1e', access: { label: 'Accès complet', tone: 'green' } },
    { id: 'J002', firstName: 'Léa', age: 9, school: 'ULIS école', color: '#6e62c4', access: { label: 'Lecture', tone: 'violet' } },
    { id: 'J003', firstName: 'Yanis', age: 15, school: 'IME', color: '#2c7a72', access: { label: 'Jusqu’à 18:00', tone: 'amber' } },
  ] as ChildSummary[],
  invitations: [{ id: 'i1', childName: 'Sami', age: 10, from: 'M. Roux, référent', color: '#d45d45' }] as Invitation[],
  incidents: [
    {
      id: 'inc1', childId: 'J001', date: '14/11', start: '10:20', end: '10:35', place: 'En classe',
      observation: 'A quitté sa place après une remarque. Pause couloir, retour 10:35.',
      words: 'Voulait s’excuser.', unknown: '', recipients: ['Référent P11'],
    },
  ] as Incident[],
  done: { J001: ['m1', 'm2'] } as Record<string, string[]>,
})

type Db = ReturnType<typeof seed>
const KEY = 'amr-demo-v1'

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* stockage indisponible : on repart des données de démo */ }
  return seed()
}
let db = load()
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* ignoré */ }
}
export function resetDemo() {
  db = seed()
  save()
}

// Copie profonde pour que l'UI ne modifie jamais la « base » par référence
const ok = <T,>(v: T): Promise<T> => Promise.resolve(structuredClone(v))
const child = (id: string) => db.children.find((c) => c.id === id) ?? db.children[0]

const fiches: Record<string, Omit<Fiche, 'childId' | 'firstName' | 'age'>> = {
  J001: {
    classLabel: 'Cycle 4 · Classe DITEP',
    updatedAt: '17/08/25',
    referent: { label: 'P11', phone: '+33600000000' },
    reperes: [
      { label: 'Âge', value: '12 ans' },
      { label: 'Scolarité', value: 'DITEP · cycle 4' },
      { label: 'Accueilli depuis', value: 'Mai 2022' },
      { label: 'Suivi', value: 'CMP' },
    ],
    forces: ['Récupère vite', 'S’excuse', 'Sport collectif', 'Famille coopérante'],
    leviers: ['Valoriser ses réussites', 'Pauses motrices planifiées', 'Repérer les signes de colère'],
    restricted: ['Famille · santé'],
    enBref: [
      { kind: 'signal', title: 'Quitte sa place' },
      { kind: 'aide', title: 'Pause accompagnée' },
      { kind: 'eviter', title: 'Reprise devant le groupe' },
    ],
    contacts: [
      { name: 'Référent P11', role: 'Éducateur référent', phone: '+33600000000' },
      { name: 'Famille', role: 'Mère', phone: '+33600000001' },
      { name: 'CMP', role: 'Suivi', phone: '+33500000000' },
    ],
  },
  J002: {
    classLabel: 'ULIS école',
    updatedAt: '02/09/25',
    referent: { label: 'P04', phone: '+33600000002' },
    reperes: [
      { label: 'Âge', value: '9 ans' },
      { label: 'Scolarité', value: 'ULIS école' },
      { label: 'Suivi', value: 'SESSAD' },
    ],
    forces: ['Curieuse', 'Aime dessiner'],
    leviers: ['Consignes courtes', 'Support visuel'],
    restricted: ['Famille · santé'],
    enBref: [
      { kind: 'signal', title: 'Se bouche les oreilles' },
      { kind: 'aide', title: 'Coin calme' },
      { kind: 'eviter', title: 'Bruit soudain' },
    ],
    contacts: [{ name: 'Référent P04', role: 'Enseignante ULIS', phone: '+33600000002' }],
  },
  J003: {
    classLabel: 'IME',
    updatedAt: '28/10/25',
    referent: { label: 'P07', phone: '+33600000003' },
    reperes: [
      { label: 'Âge', value: '15 ans' },
      { label: 'Établissement', value: 'IME' },
    ],
    forces: ['Serviable', 'Aime la musique'],
    leviers: ['Annoncer les changements', 'Lui confier des responsabilités'],
    restricted: ['Famille · santé'],
    enBref: [
      { kind: 'signal', title: 'Parle plus fort' },
      { kind: 'aide', title: 'Musique au casque' },
      { kind: 'eviter', title: 'Contact physique' },
    ],
    contacts: [{ name: 'Référent P07', role: 'Éducateur', phone: '+33600000003' }],
  },
}

const reactions: Record<string, Reactions> = {
  J001: {
    triggers: ['Consigne imposée', 'Transition', 'Moquerie des pairs'],
    signal: 'Quitte sa place',
    responses: [
      { label: 'Activité dérivative', kind: 'aide' },
      { label: 'Pause accompagnée', kind: 'aide' },
      { label: 'Reprise en public', kind: 'eviter' },
      { label: 'Menace de sanction', kind: 'eviter' },
    ],
    vigilance: 'Situation ambiguë : réaction physique rapide possible',
  },
  J002: {
    triggers: ['Bruit soudain', 'Changement imprévu'],
    signal: 'Se bouche les oreilles',
    responses: [
      { label: 'Coin calme', kind: 'aide' },
      { label: 'Casque anti-bruit', kind: 'aide' },
      { label: 'Hausser la voix', kind: 'eviter' },
    ],
    vigilance: 'Peut se mettre en danger en fuyant la classe',
  },
  J003: {
    triggers: ['Attente', 'Refus d’une demande'],
    signal: 'Parle plus fort',
    responses: [
      { label: 'Musique au casque', kind: 'aide' },
      { label: 'Lui confier une tâche', kind: 'aide' },
      { label: 'Contact physique', kind: 'eviter' },
    ],
    vigilance: 'Grand gabarit : garder ses distances',
  },
}

// Parcours de formation (6 situations). Le prénom de l'enfant est injecté.
const modules = (n: string): Omit<TrainingModule, 'done'>[] => [
  {
    id: 'm1', title: 'Changement d’activité', theme: 'Transition', place: 'classe',
    situation: `Fin des maths, passage à la lecture. ${n} continue son exercice et s’agite.`,
    prompt: 'Votre premier geste ?',
    options: [
      { id: 'a', label: 'Lui retirer sa feuille', correct: false },
      { id: 'b', label: 'Le prévenir 5 minutes avant et annoncer la suite', correct: true },
      { id: 'c', label: 'Le laisser finir sans rien dire', correct: false },
    ],
    points: [
      { kind: 'signal', text: 'Les transitions sont un déclencheur' },
      { kind: 'aide', text: 'Anticiper l’aide à changer d’activité' },
      { kind: 'eviter', text: 'Retirer sans prévenir : risque d’escalade' },
    ],
    source: `Fiche de ${n} · à valider par l’équipe`,
  },
  {
    id: 'm2', title: 'Bousculade', theme: 'Pairs', place: 'couloir',
    situation: `Couloir. ${n} est bousculé dans la file et pousse en retour.`,
    prompt: 'Votre premier geste ?',
    options: [
      { id: 'a', label: 'Le punir immédiatement', correct: false },
      { id: 'b', label: 'L’écarter calmement et écouter sa version plus tard', correct: true },
      { id: 'c', label: 'Reprendre les deux élèves devant la file', correct: false },
    ],
    points: [
      { kind: 'signal', text: 'Il réagit vite quand il se sent attaqué' },
      { kind: 'aide', text: 'S’écarter du groupe l’aide à se calmer' },
      { kind: 'eviter', text: 'Reprise en public : risque d’escalade' },
    ],
    source: `Fiche de ${n} · à valider par l’équipe`,
  },
  {
    id: 'm3', title: 'Il quitte sa place', theme: 'Consigne', place: 'classe',
    situation: `Consigne d’écriture. ${n} se lève et quitte sa place. Deux élèves rient.`,
    prompt: 'Votre premier geste ?',
    options: [
      { id: 'a', label: 'Lui demander de se rasseoir devant la classe', correct: false },
      { id: 'b', label: 'Le rejoindre et proposer une pause accompagnée', correct: true },
      { id: 'c', label: 'Rappeler la sanction prévue', correct: false },
    ],
    points: [
      { kind: 'signal', text: 'Quitter sa place = son signal' },
      { kind: 'aide', text: 'La pause l’aide à décrocher' },
      { kind: 'eviter', text: 'Public ou sanction : risque d’escalade' },
    ],
    source: `Fiche de ${n} · à valider par l’équipe`,
  },
  {
    id: 'm4', title: 'Un élève se moque', theme: 'Pairs', place: 'couloir',
    situation: `Récréation. Un élève imite ${n} devant les autres. ${n} serre les poings.`,
    prompt: 'Votre premier geste ?',
    options: [
      { id: 'a', label: 'Lui dire d’ignorer et de s’éloigner seul', correct: false },
      { id: 'b', label: 'Vous placer entre eux et lui proposer une activité à côté', correct: true },
      { id: 'c', label: 'Lui demander de s’expliquer devant le groupe', correct: false },
    ],
    points: [
      { kind: 'signal', text: 'Poings serrés = montée de colère' },
      { kind: 'aide', text: 'Une activité dérivative l’aide à décrocher' },
      { kind: 'eviter', text: 'S’expliquer en public : risque d’escalade' },
    ],
    source: `Fiche de ${n} · à valider par l’équipe`,
  },
  {
    id: 'm5', title: 'Attente du bus', theme: 'Transition', place: 'sortie',
    situation: `Sortie scolaire. Le bus a 20 minutes de retard. ${n} tourne en rond et bouscule un camarade.`,
    prompt: 'Votre premier geste ?',
    options: [
      { id: 'a', label: 'Lui rappeler la règle et le faire asseoir', correct: false },
      { id: 'b', label: 'Lui confier une mission (compter le groupe, porter le sac)', correct: true },
      { id: 'c', label: 'Le menacer de ne plus venir en sortie', correct: false },
    ],
    points: [
      { kind: 'signal', text: 'L’attente imprévue est une transition difficile' },
      { kind: 'aide', text: 'Une mission l’occupe et le valorise' },
      { kind: 'eviter', text: 'Menace de sanction : risque d’escalade' },
    ],
    source: `Fiche de ${n} · à valider par l’équipe`,
  },
  {
    id: 'm6', title: 'Retour en classe', theme: 'Transition', place: 'sortie',
    situation: `Retour de sortie. La leçon reprend. ${n} refuse de sortir son cahier.`,
    prompt: 'Votre premier geste ?',
    options: [
      { id: 'a', label: 'Insister jusqu’à ce qu’il obéisse', correct: false },
      { id: 'b', label: 'Annoncer le programme et lui laisser deux minutes de sas', correct: true },
      { id: 'c', label: 'Le reprendre devant la classe', correct: false },
    ],
    points: [
      { kind: 'signal', text: 'Le refus montre qu’il n’a pas fait la transition' },
      { kind: 'aide', text: 'Un sas court l’aide à revenir' },
      { kind: 'eviter', text: 'Reprise en public : risque d’escalade' },
    ],
    source: `Fiche de ${n} · à valider par l’équipe`,
  },
]

const crisis = (referent: Fiche['referent']): Crisis => ({
  steps: [
    { title: 'Éloignez le public.', subtitle: 'Voix calme. Peu de mots.' },
    { title: 'Sécurisez l’espace.', subtitle: 'Écartez les objets. Gardez vos distances.' },
    { title: 'Proposez la pause.', subtitle: 'Un seul adulte parle. Laissez redescendre.' },
  ],
  emergency: { number: '15', label: 'SAMU' },
  referent: { short: referent.label, label: 'Référent', phone: referent.phone },
})

function fiche(id: string): Fiche {
  const c = child(id)
  const f = fiches[c.id] ?? {
    ...fiches.J001,
    classLabel: c.school,
    reperes: [{ label: 'Âge', value: `${c.age} ans` }],
    forces: [], leviers: [], enBref: [], contacts: [],
  }
  return { childId: c.id, firstName: c.firstName, age: c.age, ...f }
}

const pad = (n: number) => String(n).padStart(2, '0')

export const mockApi: Api = {
  getMe: () => ok(db.me),
  updateMe: (patch) => {
    db.me = { ...db.me, ...patch }
    save()
    return ok(db.me)
  },
  getChildren: () => ok(db.children),
  getInvitations: () => ok(db.invitations),
  answerInvitation: (id, accept) => {
    const inv = db.invitations.find((i) => i.id === id)
    db.invitations = db.invitations.filter((i) => i.id !== id)
    if (inv && accept) {
      db.children.push({ id: `J-${id}`, firstName: inv.childName, age: inv.age, school: '—', color: inv.color, access: { label: 'Lecture', tone: 'violet' } })
    }
    save()
    return ok(undefined)
  },
  getFiche: (id) => ok(fiche(id)),
  getReactions: (id) => ok(reactions[id] ?? reactions.J001),
  getIncidents: (id) => ok(db.incidents.filter((i) => i.childId === id)),
  createIncident: (id, data: NewIncident) => {
    const inc: Incident = { ...data, id: `inc${Date.now()}`, childId: id }
    db.incidents.unshift(inc)
    save()
    return ok(inc)
  },
  getTraining: (id) => {
    const done = db.done[id] ?? []
    const t: Training = {
      audience: `${db.me.title} · ${child(id).firstName}`,
      duration: 'Parcours d’accueil · 12 min',
      modules: modules(child(id).firstName).map((m) => ({ ...m, done: done.includes(m.id) })),
    }
    return ok(t)
  },
  completeModule: (id, moduleId) => {
    const done = new Set(db.done[id] ?? [])
    done.add(moduleId)
    db.done[id] = [...done]
    save()
    return ok(undefined)
  },
  getCrisis: (id) => ok(crisis(fiche(id).referent)),
  createShare: (_id, req: ShareRequest): Promise<Share> => {
    const d = new Date()
    if (req.duration === 'trajet') d.setHours(18, 0, 0, 0)
    else d.setTime(d.getTime() + (req.duration === '24h' ? 1 : 7) * 86400000)
    db.me.activeShares += 1
    save()
    return ok({
      url: `https://amr.app/f/${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      expiresAt: `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`,
    })
  },
}
