import { useEffect, useState } from 'react'
import { WakeWord, wakeWordAvailable, type WakeWordState } from '../lib/wakeWord'
import { useSession } from '../state/session'
import { Badge, Card, Icon, Row, RowText, Section, Switch } from './ui'

// Réglage « Hey Kap » de Mon espace
export default function VoiceCommand() {
  const { toast } = useSession()
  const [s, setS] = useState<WakeWordState | null>(null)

  const refresh = () => WakeWord.status().then(setS).catch(() => setS(null))
  useEffect(() => {
    if (!wakeWordAvailable) return
    refresh()
    // Retour depuis les réglages Android : on relit l'état
    const onVis = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const toggle = async (on: boolean) => {
    try {
      setS(await (on ? WakeWord.start() : WakeWord.stop()))
      toast(on ? 'Dites « Hey Kap » pour parler à kap' : 'Commande vocale désactivée')
    } catch {
      toast('Autorisez le micro pour utiliser « Hey Kap »')
    }
  }

  return (
    <Section label="Commande vocale">
      <Card>
        <Row className="py-[13px]">
          <Badge icon="mic" bg="bg-violet-soft" />
          <RowText
            title="« Hey Kap » : assistant vocal"
            sub={wakeWordAvailable ? 'Affiche une bulle qui retranscrit ce que vous dites, même app fermée. Hors ligne, rien n’est enregistré.' : 'Disponible dans l’app Android'}
          />
          <Switch label="Commande vocale Hey Kap" checked={!!s?.enabled} onChange={toggle} />
        </Row>
        {s?.enabled && !s.canOpenFromBackground && (
          <Row onClick={() => WakeWord.openOverlaySettings()} className="py-[13px]">
            <Badge icon="info-18" bg="bg-amber-soft" />
            <RowText title="Autoriser l’affichage de la bulle" sub="Réglage « Afficher par-dessus les autres applis »" />
            <Icon name="chev-r-grey" size={16} />
          </Row>
        )}
        {s?.enabled && (
          <Row onClick={() => WakeWord.openAppSettings()} className="py-[13px]">
            <Badge icon="shield" bg="bg-sand" />
            <RowText title="Éviter que l’écoute soit coupée" sub="Batterie : « Pas de restrictions » · Xiaomi : autoriser les fenêtres pop-up en arrière-plan" />
            <Icon name="chev-r-grey" size={16} />
          </Row>
        )}
      </Card>
    </Section>
  )
}
