// Commande vocale « Hey Kap » : service Android natif (WakeWordService.java) piloté depuis le JS.
import { Capacitor, registerPlugin } from '@capacitor/core'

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
  /** Texte dicté dans la bulle « Hey Kap », si l'utilisateur a touché « Ouvrir dans kap » */
  takeTranscript(): Promise<{ text: string | null }>
}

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

/** Récupère (une seule fois) la retranscription envoyée depuis la bulle. */
export async function takeTranscript(): Promise<string | null> {
  if (!wakeWordAvailable) return null
  try {
    return (await WakeWord.takeTranscript()).text
  } catch {
    return null
  }
}
