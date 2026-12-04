// Analyse en direct d'une crise : le micro capte ce qui est dit et entendu, Gemini résume la situation
// et réécrit des étapes simples adaptées à l'enfant.
import { useEffect, useRef, useState } from 'react'
import type { Fiche, Reactions } from '../api/types'
import { generateJson, geminiAvailable } from './gemini'
import { startCapture, type LiveCapture } from './liveAudio'
import { isSpeaking } from './tts'

export type CrisisAnalysis = {
  entendu: string
  situation: string
  niveau: 'calme' | 'montee' | 'crise' | 'apaisement'
  etapes: string[]
  nouvelles: boolean
}
export type CrisisAiStatus = 'off' | 'starting' | 'listening' | 'analysing' | 'no-mic' | 'error'

const CHUNK_MS = 6000
const SILENCE = 0.008 // extraits trop silencieux : pas d'appel

const schema = {
  type: 'OBJECT',
  properties: {
    entendu: { type: 'STRING', description: 'Ce qui est dit ou entendu (paroles, cris, bruits), 15 mots max' },
    situation: { type: 'STRING', description: 'Lecture de la situation, 15 mots max' },
    niveau: { type: 'STRING', enum: ['calme', 'montee', 'crise', 'apaisement'] },
    etapes: { type: 'ARRAY', items: { type: 'STRING' }, description: '3 étapes, impératif à la 2e personne du singulier (tutoiement), 8 mots max chacune' },
    nouvelles: { type: 'BOOLEAN', description: 'true si les étapes doivent remplacer les précédentes' },
  },
  required: ['entendu', 'situation', 'niveau', 'etapes', 'nouvelles'],
}

function systemPrompt(name: string, fiche?: Fiche, r?: Reactions) {
  return [
    `Tu assistes un adulte pendant une crise de ${name}, un enfant accompagné en établissement.`,
    `Tu reçois un extrait audio de ${CHUNK_MS / 1000} secondes capté par le téléphone de l'adulte : paroles et bruits ambiants.`,
    'Ignore la voix de synthèse de l’application qui lit des consignes.',
    fiche ? `Repères : ${fiche.reperes.map((x) => `${x.label} ${x.value}`).join(', ')}. Ce qui l’aide : ${fiche.leviers.join(', ')}.` : '',
    r
      ? `Signal d’alerte : ${r.signal}. Déclencheurs : ${r.triggers.join(', ')}. Aide : ${r.responses.filter((x) => x.kind === 'aide').map((x) => x.label).join(', ')}. À éviter : ${r.responses.filter((x) => x.kind === 'eviter').map((x) => x.label).join(', ')}.`
      : '',
    'Donne 3 étapes simples, concrètes, à l’impératif en TUTOYANT l’adulte (« Éloigne », « Parle », « Propose »), 8 mots maximum, adaptées à ce que tu entends et au profil.',
    'Sécurité d’abord : jamais de contention physique ni de reproche public. Si danger immédiat (blessure, objet dangereux, fuite), la première étape est « Appelle le 15 ».',
    'Pas de diagnostic. Si l’extrait n’apporte rien de nouveau, garde les étapes actuelles et mets nouvelles à false.',
  ]
    .filter(Boolean)
    .join('\n')
}

export function useCrisisAi(opts: { enabled: boolean; childName: string; fiche?: Fiche; reactions?: Reactions; steps: string[] }) {
  const [status, setStatus] = useState<CrisisAiStatus>(opts.enabled && geminiAvailable ? 'starting' : 'off')
  const [analysis, setAnalysis] = useState<CrisisAnalysis | null>(null)
  const [steps, setSteps] = useState<string[] | null>(null)
  // Valeurs lues dans les callbacks sans relancer la capture
  const ctx = useRef(opts)
  ctx.current = opts
  const current = useRef<string[]>(opts.steps)
  current.current = steps ?? opts.steps

  useEffect(() => {
    if (!opts.enabled || !geminiAvailable) {
      setStatus('off')
      return
    }
    let capture: LiveCapture | null = null
    let busy = false
    let alive = true
    const history: string[] = []

    startCapture({
      chunkMs: CHUNK_MS,
      skip: isSpeaking,
      onChunk: async (wav, level) => {
        if (busy || level < SILENCE) return // une analyse à la fois, pas d'appel sur du silence
        busy = true
        setStatus('analysing')
        try {
          const { childName, fiche, reactions } = ctx.current
          const a = await generateJson<CrisisAnalysis>({
            system: systemPrompt(childName, fiche, reactions),
            schema,
            timeoutMs: 20000,
            parts: [
              { text: `Étapes affichées : ${current.current.join(' / ')}.${history.length ? ` Analyses précédentes : ${history.join(' | ')}.` : ''}` },
              { inlineData: { mimeType: 'audio/wav', data: wav } },
            ],
          })
          if (!alive) return
          history.push(a.situation)
          if (history.length > 3) history.shift()
          setAnalysis(a)
          if (a.nouvelles && a.etapes?.length) setSteps(a.etapes.slice(0, 3))
          setStatus('listening')
        } catch {
          if (alive) setStatus('error')
        } finally {
          busy = false
        }
      },
    })
      .then((c) => {
        if (!alive) return c.stop()
        capture = c
        setStatus('listening')
      })
      .catch(() => alive && setStatus('no-mic'))

    return () => {
      alive = false
      capture?.stop()
    }
  }, [opts.enabled])

  return { status, analysis, steps }
}
