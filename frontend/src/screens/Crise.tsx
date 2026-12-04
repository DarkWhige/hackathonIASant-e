import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { q, useQuery } from '../api/store'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { useBack } from '../lib/nav'
import { Icon, IconButton } from '../components/ui'

export const hhmm = (d: Date) => d.toTimeString().slice(0, 5)

// Écran 10 : une consigne à la fois, gros boutons, appels directs
export default function Crise() {
  useStatusBar('dark')
  const { child } = useSession()
  const c = useQuery(q.crisis(child.id)).data
  const [step, setStep] = useState(0)
  const start = useRef(new Date())
  const navigate = useNavigate()
  const close = useBack()

  if (!c) return <div className="flex-1 bg-ink" />
  const last = step === c.steps.length - 1
  const s = c.steps[step]

  const next = () => {
    if (!last) return setStep(step + 1)
    // Fin de crise : on enchaîne sur le compte rendu d'incident
    navigate('/incident', { replace: true, state: { fromCrisis: true, start: hhmm(start.current), end: hhmm(new Date()) } })
  }

  return (
    <div className="flex flex-1 flex-col bg-ink">
      <header className="flex items-center justify-between px-4 pt-[max(10px,calc(env(safe-area-inset-top)+2px))] pb-2.5">
        <IconButton icon="x-white" label="Quitter la crise" onClick={close} dark />
        <span className="flex items-center gap-2 text-[17px] leading-6 font-bold text-white">
          <Icon name="dot-coral-9" size={9} className="animate-pulse" />
          Crise · {child.firstName}
        </span>
        <IconButton icon="help-white" label="Réactions de l’enfant" to="/reactions" dark />
      </header>

      <main className="flex flex-1 flex-col gap-3 px-5 pt-2 pb-[max(30px,env(safe-area-inset-bottom))]">
        <div className="flex flex-1 flex-col justify-center gap-3.5">
          <div className="flex gap-1.5">
            {c.steps.map((_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-all duration-300 ${i === step ? 'w-7 bg-coral' : i < step ? 'w-2 bg-white/60' : 'w-2 bg-white/25'}`}
              />
            ))}
          </div>
          <div key={step} className="rise flex flex-col gap-3.5">
            <h1 className="font-serif text-[48px] leading-[52px] font-semibold text-white">{s.title}</h1>
            <p className="text-[22px] leading-[30px] font-medium text-white/75">{s.subtitle}</p>
          </div>
        </div>

        <button type="button" onClick={next} className="flex items-center justify-center gap-2.5 rounded-[22px] bg-teal px-5 py-6 text-[22px] leading-[26px] font-bold text-white">
          {last ? 'Terminer' : 'Suivant'}
          <Icon name="arrow-r-24" size={24} />
        </button>

        <div className="flex gap-3">
          <a href={`tel:${c.emergency.number}`} className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] bg-coral px-2.5 py-[18px]">
            <span className="flex items-center gap-2 text-[28px] leading-[34px] font-bold text-white">
              <Icon name="phone" size={22} />
              {c.emergency.number}
            </span>
            <span className="text-sm leading-[17px] font-medium text-white/80">{c.emergency.label}</span>
          </a>
          <a href={`tel:${c.referent.phone}`} className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] border-2 border-white px-2.5 py-[18px]">
            <span className="flex items-center gap-2 text-[28px] leading-[34px] font-bold text-white">
              <Icon name="phone" size={22} />
              {c.referent.short}
            </span>
            <span className="text-sm leading-[17px] font-medium text-white/80">{c.referent.label}</span>
          </a>
        </div>
      </main>
    </div>
  )
}
