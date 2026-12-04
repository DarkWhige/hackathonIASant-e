import { useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'

/** Adapte la couleur des icônes de la barre d'état Android au fond de l'écran. */
export function useStatusBar(bg: 'dark' | 'light') {
  useEffect(() => {
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', bg === 'dark' ? '#1d2733' : '#f4f1ea')
    if (Capacitor.isNativePlatform()) StatusBar.setStyle({ style: bg === 'dark' ? Style.Dark : Style.Light }).catch(() => {})
  }, [bg])
}
