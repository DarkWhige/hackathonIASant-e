// Synthèse vocale : plugin natif sur Android (TtsPlugin.java), Web Speech API dans le navigateur.
import { Capacitor, registerPlugin } from '@capacitor/core'

const Native = registerPlugin<{ speak(o: { text: string }): Promise<void>; stop(): Promise<void> }>('Tts')
const native = Capacitor.isNativePlatform()

let speaking = 0
/** true pendant une lecture (le micro de la crise ignore alors l'audio) */
export const isSpeaking = () => speaking > 0

/** Lit le texte à voix haute ; se résout à la fin (ou si la lecture est interrompue). */
export function speak(text: string): Promise<void> {
  speaking++
  return speakRaw(text).finally(() => {
    // petite marge : l'écho de la voix peut encore être capté
    setTimeout(() => speaking--, 400)
  })
}

function speakRaw(text: string): Promise<void> {
  if (native) return Native.speak({ text }).catch(() => {})
  if (!('speechSynthesis' in window)) return Promise.resolve()
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'fr-FR'
    u.rate = 0.92
    u.onend = u.onerror = () => resolve()
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
  })
}

export function stopSpeaking(): Promise<void> {
  if (native) return Native.stop().catch(() => {})
  if ('speechSynthesis' in window) speechSynthesis.cancel()
  return Promise.resolve()
}
