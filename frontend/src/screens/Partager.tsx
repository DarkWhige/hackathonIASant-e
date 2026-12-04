import { useState } from 'react'
import { api } from '../api/client'
import { invalidate, q, useQuery } from '../api/store'
import type { Share, ShareRequest } from '../api/types'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { AppBar, Badge, Button, Card, Content, Icon, Row, RowText, Section, Segmented, Switch, Tag } from '../components/ui'

const recipients = [
  { id: 'chauffeur', label: 'Chauffeur', icon: 'car' },
  { id: 'remplacant', label: 'Remplaçant·e', icon: 'user-15' },
  { id: 'animateur', label: 'Animateur·rice', icon: 'user-15' },
  { id: 'famille', label: 'Famille', icon: 'home-15' },
]
const sections = ['En bref', 'Réactions', 'Contacts d’urgence']

// Aperçu local de l'expiration, avant l'envoi
function previewExpiry(d: ShareRequest['duration']) {
  if (d === 'trajet') return 'Expire 18:00'
  return d === '24h' ? 'Expire demain' : 'Expire dans 7 j'
}

export default function Partager() {
  useStatusBar('light')
  const { child, toast } = useSession()
  const fiche = useQuery(q.fiche(child.id)).data
  const [recipient, setRecipient] = useState('chauffeur')
  const [on, setOn] = useState<Record<string, boolean>>(Object.fromEntries(sections.map((s) => [s, true])))
  const [duration, setDuration] = useState<ShareRequest['duration']>('trajet')
  const [share, setShare] = useState<Share | null>(null)
  const [busy, setBusy] = useState(false)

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
      <AppBar title="Partager" close />
      <Content>
        <Section label="Destinataire">
          <div className="flex flex-wrap gap-2">
            {recipients.map((r) => {
              const sel = r.id === recipient
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => { setRecipient(r.id); setShare(null) }}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-[9px] text-[13px] leading-[18px] font-semibold ${sel ? 'bg-teal text-white' : 'bg-white text-ink shadow-card'}`}
                >
                  {/* Les icônes du Figma sont blanches sur l'état actif, sombres sinon */}
                  <Icon name={r.icon} size={15} className={sel ? (r.icon === 'car' ? '' : 'brightness-0 invert') : r.icon === 'car' ? 'brightness-0 opacity-75' : ''} />
                  {r.label}
                </button>
              )
            })}
          </div>
        </Section>

        <Section label="Contenu">
          <Card>
            {sections.map((s) => (
              <Row key={s}>
                <RowText title={s} />
                <Switch label={s} checked={on[s]} onChange={(v) => { setOn({ ...on, [s]: v }); setShare(null) }} />
              </Row>
            ))}
            {fiche?.restricted.map((r) => (
              <Row key={r}>
                <Badge icon="lock" bg="bg-sand" size={30} iconSize={15} />
                <span className="flex-1 text-[15px] leading-[21px] font-medium text-muted">{r}</span>
                <Tag tone="grey">Restreint</Tag>
              </Row>
            ))}
          </Card>
        </Section>

        <Section label="Durée d’accès">
          <Segmented
            value={duration}
            onChange={(d) => { setDuration(d); setShare(null) }}
            options={[
              { id: 'trajet', label: 'Ce trajet' },
              { id: '24h', label: '24 h' },
              { id: '7j', label: '7 jours' },
            ]}
          />
        </Section>

        <div className="flex-1" />
        <Card className="flex items-center gap-2.5 rounded-[14px] px-3.5 py-3">
          <Icon name="link" size={16} />
          <span className="flex-1 truncate text-[13px] leading-[18px] font-medium text-text-2">
            {share ? share.url.replace(/^https?:\/\//, '') : 'amr.app/f/…'}
          </span>
          <Tag tone="amber" icon="clock-amber-12">{share ? `Expire ${share.expiresAt}` : previewExpiry(duration)}</Tag>
        </Card>
        <Button icon="send-white" onClick={send} disabled={busy || !sections.some((s) => on[s])}>
          {share ? 'Renvoyer' : 'Envoyer'}
        </Button>
      </Content>
    </>
  )
}
