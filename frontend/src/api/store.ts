// Mini cache de requêtes : chaque écran lit ses données via useQuery(q.xxx(...)).
// Les données déjà chargées s'affichent tout de suite, et invalidate() relance le chargement après une écriture.
import { useEffect, useReducer } from 'react'
import { api } from './client'

export type Query<T> = { key: string; fn: () => Promise<T> }
type Entry = { data?: unknown; error?: Error; pending?: Promise<unknown>; fn: () => Promise<unknown> }

const cache = new Map<string, Entry>()
const subs = new Map<string, Set<() => void>>()
const emit = (key: string) => subs.get(key)?.forEach((f) => f())

export function fetchQuery<T>(q: Query<T>): Promise<T> {
  const prev = cache.get(q.key)
  const pending = q.fn().then(
    (data) => {
      cache.set(q.key, { data, fn: q.fn })
      emit(q.key)
      return data
    },
    (error: Error) => {
      cache.set(q.key, { ...prev, error, pending: undefined, fn: q.fn })
      emit(q.key)
      throw error
    },
  )
  cache.set(q.key, { ...prev, pending, fn: q.fn })
  return pending
}

export function useQuery<T>(q: Query<T>) {
  const [, rerender] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    const set = subs.get(q.key) ?? new Set()
    subs.set(q.key, set)
    set.add(rerender)
    const e = cache.get(q.key)
    if (!e || (e.data === undefined && !e.pending)) fetchQuery(q).catch(() => {})
    return () => void set.delete(rerender)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.key])
  const e = cache.get(q.key)
  return { data: e?.data as T | undefined, error: e?.error }
}

/** Recharge les clés données (ou toutes celles qui commencent par le préfixe). */
export function invalidate(...prefixes: string[]) {
  for (const [key, e] of cache) {
    if (prefixes.some((p) => key === p || key.startsWith(p + ':'))) fetchQuery({ key, fn: e.fn }).catch(() => {})
  }
}

export const q = {
  me: (): Query<Awaited<ReturnType<typeof api.getMe>>> => ({ key: 'me', fn: api.getMe }),
  children: () => ({ key: 'children', fn: api.getChildren }),
  invitations: () => ({ key: 'invitations', fn: api.getInvitations }),
  fiche: (id: string) => ({ key: `fiche:${id}`, fn: () => api.getFiche(id) }),
  reactions: (id: string) => ({ key: `reactions:${id}`, fn: () => api.getReactions(id) }),
  incidents: (id: string) => ({ key: `incidents:${id}`, fn: () => api.getIncidents(id) }),
  training: (id: string) => ({ key: `training:${id}`, fn: () => api.getTraining(id) }),
  crisis: (id: string) => ({ key: `crisis:${id}`, fn: () => api.getCrisis(id) }),
}

/** Précharge tout ce dont un enfant a besoin (navigation instantanée, y compris en crise). */
export const prefetchChild = (id: string) =>
  Promise.allSettled([q.fiche(id), q.reactions(id), q.incidents(id), q.training(id), q.crisis(id)].map((x) => fetchQuery<unknown>(x)))
