import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { q, useQuery } from '../api/store'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { speak, stopSpeaking } from '../lib/tts'
import { useCrisisAi, type CrisisAiStatus } from '../lib/useCrisisAi'
import { pauseWakeWord, resumeWakeWord } from '../lib/wakeWord'
import { Icon, IconButton } from '../components/ui'
import voiceWave from '../assets/icons/voice-wave.png'

export const hhmm = (d: Date) => d.toTimeString().slice(0, 5)

// Écran 10 : consignes de crise lues à voix haute (actif par défaut), appels directs
export default function Crise() {
  useStatusBar('dark')
  const { child } = useSession()
  const c = useQuery(q.crisis(child.id)).data
  const fiche = useQuery(q.fiche(child.id)).data
  const reactions = useQuery(q.reactions(child.id)).data
  const [step, setStep] = useState(0)
  const [voice, setVoice] = useState(true)
  const start = useRef(new Date())
  const run = useRef(0) // jeton : chaque nouvelle lecture annule la précédente
  const navigate = useNavigate()

  // Étapes : celles de la fiche de crise, puis celles réécrites par Gemini selon ce qu'il entend
  const base = c?.steps.map((s) => s.title) ?? []
  const ai = useCrisisAi({ enabled: true, childName: child.firstName, fiche, reactions, steps: base })
  const steps = ai.steps ?? base
  const stepsRef = useRef(steps)
  stepsRef.current = steps

  // L'écran de crise utilise le micro : on suspend « Hey Kap » le temps de la crise
  useEffect(() => {
    pauseWakeWord()
    return () => {
      resumeWakeWord()
    }
  }, [])

  // Lit les consignes à partir de « from » ; l'étape lue est mise en avant
  const readFrom = useCallback(async (from: number) => {
    const list = stepsRef.current
    const id = ++run.current
    await stopSpeaking()
    for (let i = from; i < list.length; i++) {
      if (run.current !== id) return
      setStep(i)
      await speak(`Étape ${i + 1}. ${list[i]}`)
    }
    if (run.current === id) setStep(0) // fin de lecture : retour à la première action
  }, [])

  // Lecture au démarrage et à chaque nouvelle série d'étapes proposée par l'IA
  const ready = !!c
  useEffect(() => {
    if (ready && voice) readFrom(0)
    else setStep(0)
    return () => {
      run.current++
      stopSpeaking()
    }
  }, [ready, voice, ai.steps, readFrom])

  const toggleVoice = () => setVoice((v) => !v)
  const pick = (i: number) => (voice ? readFrom(i) : setStep(i))

  // Fermer la crise = passer au compte rendu d'incident
  const close = () =>
    navigate('/incident', { replace: true, state: { fromCrisis: true, start: hhmm(start.current), end: hhmm(new Date()) } })

  if (!c) return <div className="flex-1 bg-ink" />

  return (
    <div className="flex flex-1 flex-col bg-ink">
      <header className="flex items-center justify-between px-4 pt-[max(10px,calc(env(safe-area-inset-top)+2px))] pb-2.5">
        <IconButton icon="x-white" label="Terminer la crise et renseigner l’incident" onClick={close} dark />
        <span className="flex items-center gap-2 text-[17px] leading-6 font-bold text-white">
          <Icon name="dot-coral-9" size={9} className="animate-pulse" />
          Crise · {child.firstName}
        </span>
        <span className="size-11" />
      </header>

      <main className="flex flex-1 flex-col gap-3 px-5 pt-2 pb-[max(24px,env(safe-area-inset-bottom))]">
        {/* Écoute en direct : l'audio est envoyé à Gemini qui adapte les consignes */}
        <AiStatus status={ai.status} situation={ai.analysis?.situation} heard={ai.analysis?.entendu} />

        <ol className="flex flex-1 flex-col justify-center gap-3.5" aria-live="polite">
          {steps.map((s, i) => {
            const on = i === step
            return (
              <li key={`${i}-${s}`} className="rise">
                <button type="button" onClick={() => pick(i)} aria-current={on ? 'step' : undefined} className="flex w-full items-center gap-3.5 text-left">
                  <span
                    className={`flex shrink-0 items-center justify-center rounded-full font-bold text-white transition-all duration-300 ${
                      on ? 'size-9 bg-coral text-[17px]' : 'size-7 bg-white/10 text-sm text-white/85'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span
                    className={`transition-all duration-300 ${
                      on ? 'font-serif text-[32px] leading-[38px] font-semibold text-white' : 'text-lg leading-6 font-medium text-white/85'
                    }`}
                  >
                    {s}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>

        <button
          type="button"
          role="switch"
          aria-checked={voice}
          onClick={toggleVoice}
          className="flex items-center gap-3.5 rounded-[22px] bg-teal px-4 py-5 text-left"
        >
          <img src={voiceWave} alt="" width={48} height={48} className={`shrink-0 ${voice ? 'animate-pulse' : 'opacity-80'}`} />
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="text-[19px] leading-6 font-bold text-white">Lecture vocale</span>
            <span className="text-[13px] leading-[18px] font-medium text-white/90">
              {voice ? 'Les consignes sont lues à voix haute' : 'Lire les consignes à voix haute'}
            </span>
          </span>
          <span
            className={`flex h-8 w-14 shrink-0 items-center rounded-full border-[1.5px] px-1 transition-colors duration-200 ${
              voice ? 'border-white bg-white' : 'border-white/70 bg-ink/45'
            }`}
          >
            <span className={`size-6 rounded-full transition-transform duration-200 ${voice ? 'translate-x-[22px] bg-teal' : 'bg-white'}`} />
          </span>
        </button>

        <div className="flex gap-3">
          <a href={`tel:${c.emergency.number}`} className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] bg-coral px-2.5 py-[18px]">
            <span className="flex items-center gap-2 text-[28px] leading-[34px] font-bold text-white">
              <Icon name="phone" size={22} />
              {c.emergency.number}
            </span>
            <span className="text-sm leading-[17px] font-medium text-white/85">{c.emergency.label}</span>
          </a>
          <a href={`tel:${c.referent.phone}`} className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] border-2 border-white px-2.5 py-[18px]">
            <span className="flex items-center gap-2 text-[28px] leading-[34px] font-bold text-white">
              <Icon name="phone" size={22} />
              {c.referent.short}
            </span>
            <span className="text-sm leading-[17px] font-medium text-white/85">{c.referent.label}</span>
          </a>
        </div>

        <p className="text-center text-[13px] leading-[18px] text-white/85">
          Cet outil vous guide, il ne remplace pas les procédures de l’établissement.
        </p>
      </main>
    </div>
  )
}

const statusText: Record<CrisisAiStatus, [string, string]> = {
  off: ['Assistance IA indisponible', 'Consignes standard de la fiche de crise.'],
  starting: ['Assistance IA', 'Activation du micro…'],
  listening: ['Assistance IA · écoute en direct', 'L’audio est envoyé à Gemini pour adapter les consignes.'],
  analysing: ['Assistance IA · analyse…', 'Gemini analyse ce qui se passe.'],
  'no-mic': ['Micro indisponible', 'Autorisez le micro pour l’analyse en direct.'],
  error: ['Assistance IA momentanément indisponible', 'Nouvel essai au prochain extrait. Consignes conservées.'],
}

function AiStatus({ status, situation, heard }: { status: CrisisAiStatus; situation?: string; heard?: string }) {
  const [title, sub] = statusText[status]
  const live = status === 'listening' || status === 'analysing'
  return (
    <div className="flex items-start gap-2.5 rounded-2xl border border-[#8e84d6]/60 bg-violet/22 py-2.5 pr-3.5 pl-3" aria-live="polite">
      <Icon name="ia" size={20} className="mt-0.5" />
      <span className="flex flex-1 flex-col gap-px">
        <span className="text-sm leading-[19px] font-bold text-white">{title}</span>
        <span className="text-xs leading-4 text-white/85">{situation ?? sub}</span>
        {heard && <span className="text-xs leading-4 text-white/85 italic">Entendu : « {heard} »</span>}
      </span>
      <span
        className={`mt-1.5 size-2 rounded-full ${live ? 'animate-pulse bg-[#7ee0b5]' : 'bg-white/40'}`}
        aria-label={live ? 'Écoute active' : undefined}
      />
    </div>
  )
}
