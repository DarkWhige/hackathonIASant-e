// État global de l'app : utilisateur, enfant sélectionné et petits messages (toasts).
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import { invalidate, prefetchChild, q, useQuery } from '../api/store'
import type { ChildSummary, User } from '../api/types'
import { configureAi } from '../lib/wakeWord'

type Session = {
  me: User
  children: ChildSummary[]
  child: ChildSummary
  selectChild: (id: string) => void
  toast: (msg: string) => void
}

const Ctx = createContext<Session | null>(null)
export const useSession = () => useContext(Ctx)!

export function SessionProvider({ children: ui }: { children: ReactNode }) {
  const me = useQuery(q.me()).data
  const list = useQuery(q.children()).data
  const [toastMsg, setToastMsg] = useState<{ text: string; id: number } | null>(null)
  const timer = useRef<number>(undefined)

  const toast = useCallback((text: string) => {
    setToastMsg({ text, id: Date.now() })
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToastMsg(null), 2400)
  }, [])

  const childId = me && list ? (list.find((c) => c.id === me.activeChildId) ?? list[0]).id : undefined
  const childName = list?.find((c) => c.id === childId)?.firstName
  useEffect(() => {
    if (childId) prefetchChild(childId)
  }, [childId])
  // L'assistant vocal natif a besoin de la clé Gemini et du prénom de l'enfant
  useEffect(() => {
    if (childName) configureAi(childName)
  }, [childName])

  const selectChild = useCallback((id: string) => {
    api.updateMe({ activeChildId: id }).then(() => invalidate('me'))
  }, [])

  if (!me || !list || !childId) return <Splash />
  const child = list.find((c) => c.id === childId)!

  return (
    <Ctx.Provider value={{ me, children: list, child, selectChild, toast }}>
      {ui}
      {toastMsg && (
        <div
          key={toastMsg.id}
          role="status"
          className="toast pointer-events-none fixed inset-x-0 bottom-[calc(110px+env(safe-area-inset-bottom))] z-50 mx-auto w-fit max-w-[90vw] rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lg"
        >
          {toastMsg.text}
        </div>
      )}
    </Ctx.Provider>
  )
}

function Splash() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <span className="size-10 animate-pulse rounded-full bg-coral" />
    </div>
  )
}
