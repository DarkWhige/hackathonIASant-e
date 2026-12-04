// Point d'entrée unique vers les données.
// - VITE_API_URL défini  -> appels HTTP vers l'API (voir les routes ci-dessous)
// - sinon                -> données de démo locales (mock.ts)
import type {
  ChildSummary, Crisis, Fiche, Incident, Invitation, NewIncident, Reactions, Share, ShareRequest,
  Training, User,
} from './types'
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

const BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, '')

async function http<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
  })
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}`)
  return res.status === 204 ? (undefined as T) : res.json()
}

const httpApi: Api = {
  getMe: () => http('GET', '/me'),
  updateMe: (patch) => http('PATCH', '/me', patch),
  getChildren: () => http('GET', '/children'),
  getInvitations: () => http('GET', '/invitations'),
  answerInvitation: (id, accept) => http('POST', `/invitations/${id}/${accept ? 'accept' : 'refuse'}`),
  getFiche: (id) => http('GET', `/children/${id}`),
  getReactions: (id) => http('GET', `/children/${id}/reactions`),
  getIncidents: (id) => http('GET', `/children/${id}/incidents`),
  createIncident: (id, data) => http('POST', `/children/${id}/incidents`, data),
  getTraining: (id) => http('GET', `/children/${id}/training`),
  completeModule: (id, moduleId) => http('POST', `/children/${id}/training/${moduleId}/complete`),
  getCrisis: (id) => http('GET', `/children/${id}/crisis`),
  createShare: (id, req) => http('POST', `/children/${id}/shares`, req),
}

export const api: Api = BASE ? httpApi : mockApi
export const usingDemoData = !BASE
