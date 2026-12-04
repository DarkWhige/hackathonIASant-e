// Commande vocale « Hey Kap » : service Android natif (WakeWordService.java) piloté depuis le JS.
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { GEMINI_KEY, GEMINI_MODELS } from './gemini'

export type WakeWordState = {
  enabled: boolean
  running: boolean
  microphone: boolean
  /** false tant que l'autorisation « afficher par-dessus les autres apps » n'est pas donnée */
  canOpenFromBackground: boolean
}

type WakeWordPlugin = {
  status(): Promise<WakeWordState>
  start(): Promise<WakeWordState>
  stop(): Promise<WakeWordState>
  openOverlaySettings(): Promise<void>
  openAppSettings(): Promise<void>
  /** Commande vocale décidée par Gemini dans la bulle « Hey Kap » (écran + note d'incident) */
  takeCommand(): Promise<VoiceCommand>
  configureAi(o: { apiKey: string; models: string; childName: string }): Promise<void>
  /** Libère le micro (ex. écran de crise) ; resumeWakeWord() relance l'écoute */
  pause(): Promise<void>
  addListener(event: 'command', cb: () => void): Promise<PluginListenerHandle>
}

export type VoiceCommand = { route: string | null; note: string | null }

export const wakeWordAvailable = Capacitor.getPlatform() === 'android'
export const WakeWord = registerPlugin<WakeWordPlugin>('WakeWord')

/** Relance l'écoute si l'utilisateur l'avait activée (Android coupe le micro quand l'app est tuée). */
export async function resumeWakeWord() {
  if (!wakeWordAvailable) return
  try {
    const s = await WakeWord.status()
    if (s.enabled && !s.running && s.microphone) await WakeWord.start()
  } catch {
    /* plugin absent (ancienne version de l'APK) */
  }
}

/** Récupère (une seule fois) la dernière commande vocale. */
export async function takeCommand(): Promise<VoiceCommand | null> {
  if (!wakeWordAvailable) return null
  try {
    const c = await WakeWord.takeCommand()
    return c.route ? c : null
  } catch {
    return null
  }
}

/** Transmet la clé Gemini et le prénom de l'enfant au service natif. */
export function configureAi(childName: string) {
  if (!wakeWordAvailable) return
  WakeWord.configureAi({ apiKey: GEMINI_KEY, models: GEMINI_MODELS.join(','), childName }).catch(() => {})
}

export function pauseWakeWord() {
  if (wakeWordAvailable) WakeWord.pause().catch(() => {})
}
