// Données de démo (fictives, contenus à valider) utilisées quand VITE_API_URL n'est pas défini.
// L'état modifié (incidents, progression, réglages…) est gardé dans le localStorage du téléphone.
import type {
  ChildSummary, Crisis, Fiche, Incident, Invitation, NewIncident, Reactions, Share, ShareRequest,
  Training, TrainingModule, TrainingTheme, User,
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
  invitations: [{ id: 'i1', childName: 'Sami', age: 10, from: 'M. Roux, parent', color: '#d45d45' }] as Invitation[],
  incidents: [
    {
      id: 'inc1', childId: 'J001', date: '14/11', start: '10:20', end: '10:35', place: 'En classe',
      observation: 'A quitté sa place après une remarque. Pause couloir, retour 10:35.',
      words: 'Voulait s’excuser.', unknown: '', recipients: ['Référent P11'],
    },
  ] as Incident[],
  done: { J001: ['top-1'] } as Record<string, string[]>,
})

type Db = ReturnType<typeof seed>
const KEY = 'amr-demo-v2'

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

// ---------- Formation : thèmes (troubles) et mises en situation ----------
// Situations fictives, contenus à valider par des professionnels de santé.
type Sit = Omit<TrainingModule, 'done'>
const SRC = (n: string) => `Fiche de ${n} · à valider par l’équipe`

// Trame générique (désescalade) pour les situations sans contenu rédigé
function generic(id: string, title: string, place: string, n: string): Sit {
  return {
    id, title, place,
    situation: `${place}. ${title}. ${n} se crispe et commence à s’agiter.`,
    prompt: 'Que faites-vous en premier ?',
    options: [
      { id: 'a', label: 'Le reprendre fermement devant le groupe', correct: false },
      { id: 'b', label: 'M’approcher calmement, nommer ce qu’il ressent et proposer une solution', correct: true },
      { id: 'c', label: 'Ignorer et continuer comme si de rien n’était', correct: false },
    ],
    points: [
      { kind: 'signal', text: 'Repérer les premiers signes d’agitation' },
      { kind: 'aide', text: 'Une voix calme et une proposition concrète l’aident' },
      { kind: 'eviter', text: 'Le reprendre en public peut faire monter la tension' },
    ],
    source: 'Contenu générique · à valider par l’équipe',
  }
}

const topSituations = (n: string): Sit[] => [
  {
    id: 'top-1', title: 'Refus d’une consigne', place: 'En classe',
    situation: `Vous demandez de ranger le matériel. ${n} croise les bras : « Non, je le ferai pas. »`,
    prompt: 'Que faites-vous en premier ?',
    options: [
      { id: 'a', label: 'Répéter l’ordre plus fort devant la classe', correct: false },
      { id: 'b', label: 'Lui proposer un choix limité : « Tu ranges les feutres ou les cahiers ? »', correct: true },
      { id: 'c', label: 'Le menacer de le priver de récréation', correct: false },
    ],
    points: [
      { kind: 'signal', text: 'Le refus frontal teste la relation' },
      { kind: 'aide', text: 'Un choix limité lui laisse du contrôle' },
      { kind: 'eviter', text: 'Le rapport de force fait monter la tension' },
    ],
    source: SRC(n),
  },
  {
    id: 'top-2', title: `${n} quitte sa place`, place: 'En classe',
    situation: `Consigne d’écriture. ${n} se lève et quitte sa place. Deux élèves rient.`,
    prompt: 'Que faites-vous en premier ?',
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
    source: SRC(n),
  },
  {
    id: 'top-3', title: 'Provocation devant le groupe', place: 'Couloir · récré',
    situation: `Dans la file, ${n} imite l’adulte et fait rire les autres.`,
    prompt: 'Que faites-vous en premier ?',
    options: [
      { id: 'a', label: 'Lui répondre du tac au tac pour garder la face', correct: false },
      { id: 'b', label: 'Rester neutre, l’éloigner du public et en reparler au calme', correct: true },
      { id: 'c', label: 'Le punir devant tout le monde', correct: false },
    ],
    points: [
      { kind: 'signal', text: 'Le public nourrit la provocation' },
      { kind: 'aide', text: 'Un échange en tête-à-tête apaise' },
      { kind: 'eviter', text: 'Répondre devant le groupe : surenchère' },
    ],
    source: SRC(n),
  },
  {
    id: 'top-4', title: 'Contestation d’une sanction', place: 'En classe',
    situation: `${n} conteste une sanction qu’il juge injuste et hausse le ton.`,
    prompt: 'Que faites-vous en premier ?',
    options: [
      { id: 'a', label: 'Argumenter jusqu’à ce qu’il reconnaisse sa faute', correct: false },
      { id: 'b', label: 'Reconnaître son ressenti, maintenir la règle et en reparler au calme', correct: true },
      { id: 'c', label: 'Annuler la sanction pour éviter le conflit', correct: false },
    ],
    points: [
      { kind: 'signal', text: 'Le sentiment d’injustice fait monter la colère' },
      { kind: 'aide', text: 'Être entendu l’aide à accepter la règle' },
      { kind: 'eviter', text: 'Négocier à chaud : escalade ou incohérence' },
    ],
    source: SRC(n),
  },
]

// [id, trouble, [situation, lieu][]]
const otherThemes: [string, string, [string, string][]][] = [
  ['injustice', 'Trouble des conduites avec sensibilité marquée à l’injustice', [['Punition collective', 'En classe'], ['Arbitrage d’un conflit', 'Récréation'], ['Règle appliquée différemment', 'En classe']]],
  ['carences', 'Troubles de la régulation émotionnelle en contexte de carences précoces', [['Colère après une frustration', 'En classe'], ['Besoin d’attention exclusive', 'En classe'], ['Fin d’une activité appréciée', 'En classe']]],
  ['attachement', 'Trouble de l’attachement', [['Départ du parent le matin', 'Arrivée'], ['Changement d’adulte référent', 'En classe'], ['Rejet après un moment de proximité', 'En classe']]],
  ['tdah-top', 'TDAH associé à un trouble oppositionnel', [['Agitation pendant une consigne longue', 'En classe'], ['Interruptions répétées', 'En classe'], ['Refus après une remarque', 'En classe']]],
  ['tsa-auditif', 'Trouble du spectre de l’autisme avec hypersensibilité auditive', [['Alarme incendie', 'Établissement'], ['Cantine bruyante', 'Cantine'], ['Récréation trop forte', 'Récréation']]],
  ['humeur', 'Troubles de l’humeur avec dévalorisation massive', [['« Je suis nul » face à un exercice', 'En classe'], ['Refus de rendre un travail', 'En classe'], ['Compliment mal reçu', 'En classe']]],
  ['depressif', 'Trouble dépressif de l’enfant et de l’adolescent', [['Retrait en classe', 'En classe'], ['Larmes sans raison apparente', 'En classe'], ['Propos inquiétants', 'En classe']]],
  ['conduites', 'Trouble des conduites débutant', [['Objet pris à un camarade', 'Récréation'], ['Menace envers un camarade', 'Couloir · récré'], ['Mensonges répétés', 'En classe']]],
  ['exclusion', 'Difficultés de régulation avec vécu d’exclusion', [['Mis à l’écart d’un jeu', 'Récréation'], ['Travail de groupe imposé', 'En classe'], ['Moquerie à la récréation', 'Récréation']]],
  ['tspt', 'Stress post-traumatique complexe (évalué en pédopsychiatrie)', [['Geste brusque d’un adulte', 'En classe'], ['Cris dans le couloir', 'Couloir'], ['Contact physique inattendu', 'Couloir']]],
  ['dys', 'Troubles dys multiples avec retentissement émotionnel', [['Lecture à voix haute imposée', 'En classe'], ['Dictée chronométrée', 'En classe'], ['Comparaison avec les autres', 'En classe']]],
  ['tdah-mixte', 'TDAH, forme mixte', [['Attente dans la file', 'Couloir'], ['Consigne en plusieurs étapes', 'En classe'], ['Matériel oublié', 'En classe']]],
  ['di', 'Déficience intellectuelle légère associée à des troubles du comportement', [['Consigne trop abstraite', 'En classe'], ['Changement de planning', 'En classe'], ['Moquerie des pairs', 'Récréation']]],
  ['anxieux', 'Trouble anxieux généralisé', [['Contrôle surprise', 'En classe'], ['Sortie scolaire', 'Sortie scolaire'], ['Parent en retard', 'Sortie d’école']]],
  ['tsa-tdah', 'Trouble du spectre de l’autisme associé à un TDAH', [['Emploi du temps modifié', 'En classe'], ['Travail de groupe bruyant', 'En classe'], ['Transition rapide', 'En classe']]],
  ['tsa-1', 'Trouble du spectre de l’autisme, niveau 1', [['Second degré mal compris', 'En classe'], ['Règles implicites d’un jeu', 'Récréation'], ['Remplaçant inconnu', 'En classe']]],
]

// Thèmes conseillés d'après la fiche de chaque enfant
const recommendedFor: Record<string, string[]> = {
  J001: ['top', 'injustice'],
  J002: ['tsa-auditif', 'anxieux'],
  J003: ['tdah-mixte', 'di'],
}

function training(childId: string): Training {
  const n = child(childId).firstName
  const done = new Set(db.done[childId] ?? [])
  const reco = recommendedFor[childId] ?? ['top']
  const raw: [string, string, Sit[]][] = [
    ['top', 'Trouble oppositionnel avec provocation', topSituations(n)],
    ...otherThemes.map(([id, title, sits]): [string, string, Sit[]] => [
      id, title, sits.map(([t, place], i) => generic(`${id}-${i + 1}`, t, place, n)),
    ]),
  ]
  const themes: TrainingTheme[] = raw.map(([id, title, sits]) => ({
    id, title, recommended: reco.includes(id),
    situations: sits.map((s) => ({ ...s, done: done.has(s.id) })),
  }))
  // Thèmes conseillés en premier, dans l'ordre de la fiche ; les autres gardent leur ordre
  const rank = (t: TrainingTheme, i: number) => (t.recommended ? reco.indexOf(t.id) : 100 + i)
  const order = new Map(themes.map((t, i) => [t.id, rank(t, i)]))
  themes.sort((a, b) => order.get(a.id)! - order.get(b.id)!)
  return { childName: n, themes }
}

const crisis = (referent: Fiche['referent']): Crisis => ({
  steps: [
    { title: 'Éloignez le public.' },
    { title: 'Parlez peu, d’une voix calme.' },
    { title: 'Proposez une pause accompagnée.' },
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
  getTraining: (id) => ok(training(id)),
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
    d.setTime(d.getTime() + { '1h': 3600000, '24h': 86400000, '7j': 7 * 86400000 }[req.duration])
    db.me.activeShares += 1
    save()
    return ok({
      url: `https://amr.app/f/${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      expiresAt: `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`,
    })
  },
}
