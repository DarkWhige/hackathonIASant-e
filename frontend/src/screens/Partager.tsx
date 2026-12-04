import { useState } from 'react'
import { api } from '../api/client'
import { invalidate } from '../api/store'
import type { Share, ShareRequest } from '../api/types'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { AppBar, Button, Card, Content, Icon, Row, RowText, Section, Segmented, Switch } from '../components/ui'

const recipients = [
  { id: 'chauffeur', label: 'Chauffeur', icon: 'car' },
  { id: 'remplacant', label: 'Remplaçant·e', icon: 'user-15' },
  { id: 'animateur', label: 'Animateur·rice', icon: 'user-15' },
  { id: 'famille', label: 'Famille', icon: 'home-15' },
]
const sections = ['En bref', 'Réactions', 'Contacts d’urgence']
const durations: { id: ShareRequest['duration']; label: string; ms: number }[] = [
  { id: '1h', label: '1 h', ms: 3600000 },
  { id: '24h', label: '24 h', ms: 86400000 },
  { id: '7j', label: '7 jours', ms: 7 * 86400000 },
]

// « jusqu’à 19:00 (1 h) », « jusqu’à demain 18:00 (24 h) »…
function until(id: ShareRequest['duration']) {
  const d = durations.find((x) => x.id === id)!
  const end = new Date(Date.now() + d.ms)
  const hm = end.toTimeString().slice(0, 5)
  const when = id === '1h' ? hm : id === '24h' ? `demain ${hm}` : `le ${end.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}`
  return `jusqu’à ${when} (${d.label})`
}

export default function Partager() {
  useStatusBar('light')
  const { child, toast } = useSession()
  const [recipient, setRecipient] = useState('chauffeur')
  const [on, setOn] = useState<Record<string, boolean>>(Object.fromEntries(sections.map((s) => [s, true])))
  const [duration, setDuration] = useState<ShareRequest['duration']>('1h')
  const [share, setShare] = useState<Share | null>(null)
  const [busy, setBusy] = useState(false)
  const reset = () => setShare(null)

  const send = async () => {
    setBusy(true)
    try {
      const s = await api.createShare(child.id, { recipient, duration, sections: sections.filter((x) => on[x]) })
      setShare(s)
      invalidate('me')
      // Feuille de partage Android si disponible, sinon copie du lien
      const canShare = 'share' in navigator
      if (canShare) await navigator.share({ title: `Fiche de ${child.firstName}`, url: s.url }).catch(() => {})
      else await navigator.clipboard?.writeText(s.url).catch(() => {})
      toast(canShare ? 'Lien créé' : 'Lien copié')
    } catch {
      toast('Envoi impossible, réessayez')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <AppBar title="Transmettre" close />
      <Content>
        <Section label="À qui transmettre ?">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Destinataire">
            {recipients.map((r) => {
              const sel = r.id === recipient
              return (
                <button
                  key={r.id}
                  type="button"
                  role="radio"
                  aria-checked={sel}
                  onClick={() => { setRecipient(r.id); reset() }}
                  className={`flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-[13px] leading-[18px] font-semibold ${sel ? 'bg-teal text-white' : 'bg-white text-ink shadow-card'}`}
                >
                  {/* Les icônes du Figma sont blanches sur l'état actif, sombres sinon */}
                  <Icon name={r.icon} size={15} className={sel ? (r.icon === 'car' ? '' : 'brightness-0 invert') : r.icon === 'car' ? 'brightness-0 opacity-75' : ''} />
                  {r.label}
                </button>
              )
            })}
          </div>
        </Section>

        <Section label="Ce qui sera partagé">
          <Card>
            {sections.map((s) => (
              <Row key={s}>
                <RowText title={s} />
                <Switch label={s} checked={on[s]} onChange={(v) => { setOn({ ...on, [s]: v }); reset() }} />
              </Row>
            ))}
          </Card>
        </Section>

        <Section label="Pendant combien de temps ?">
          <Segmented value={duration} onChange={(d) => { setDuration(d); reset() }} options={durations} />
        </Section>

        <div className="flex-1" />
        <Card className="flex items-start gap-3 rounded-[14px] px-3.5 py-3.5">
          <Icon name="link" size={16} className="mt-0.5" />
          <span className="flex flex-1 flex-col gap-0.5" aria-live="polite">
            {share ? (
              <>
                <span className="text-sm leading-5 font-bold">Lien créé · valable jusqu’au {share.expiresAt}</span>
                <span className="text-[13px] leading-[18px] break-all text-text-2">{share.url}</span>
              </>
            ) : (
              <>
                <span className="text-sm leading-5 font-bold">Un lien sécurisé sera créé</span>
                <span className="text-[13px] leading-[18px] text-text-2">
                  La personne choisie pourra lire ces informations sans créer de compte, {until(duration)}. Vous pourrez le révoquer à tout moment.
                </span>
              </>
            )}
          </span>
        </Card>
        <Button icon="send-white" onClick={send} disabled={busy || !sections.some((s) => on[s])}>
          {share ? 'Renvoyer le lien' : 'Créer et envoyer le lien'}
        </Button>
      </Content>
    </>
  )
}
