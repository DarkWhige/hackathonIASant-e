import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { resetDemo } from '../api/mock'
import { invalidate } from '../api/store'
import type { RoleId, User } from '../api/types'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import VoiceCommand from '../components/VoiceCommand'
import { AppBar, Avatar, Badge, Card, Content, Icon, Row, RowText, Section, Switch, initials } from '../components/ui'

const roles: { id: RoleId; label: string; title: string }[] = [
  { id: 'parent', label: 'Parent', title: 'Parent' },
  { id: 'enseignant', label: 'Enseignant·e', title: 'Enseignante' },
  { id: 'educateur', label: 'Éducateur·rice', title: 'Éducatrice' },
  { id: 'soignant', label: 'Soignant·e', title: 'Soignante' },
  { id: 'accompagnant', label: 'Accompagnant·e', title: 'Accompagnante' },
]

export default function MonEspace() {
  useStatusBar('light')
  const { me, children, toast } = useSession()
  const navigate = useNavigate()

  const update = (patch: Partial<User>) => api.updateMe(patch).then(() => invalidate('me', 'training'))
  const soon = () => toast('Bientôt disponible')

  return (
    <>
      <AppBar title="Mon espace" />
      <Content>
        <Card className="flex items-center gap-3.5 p-4">
          <Avatar initials={initials(me.firstName, me.lastName)} color={me.avatarColor} size={54} text={23} />
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="font-serif text-xl leading-[23px] font-semibold">{me.firstName} {me.lastName}</span>
            <span className="text-[13px] leading-[18px] text-muted">{me.structure}</span>
          </span>
          <button type="button" aria-label="Modifier le profil" onClick={soon} className="p-1">
            <Icon name="pen-dark" size={18} />
          </button>
        </Card>

        <Section label="Mon rôle">
          <Card className="flex flex-wrap gap-2 p-3.5">
            {roles.map((r) => {
              const on = r.id === me.role
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => update({ role: r.id, title: r.title })}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] leading-[18px] font-semibold ${on ? 'bg-teal text-white' : 'bg-sand text-ink'}`}
                >
                  {on && <Icon name="check-white" size={13} className="pop" />}
                  {r.label}
                </button>
              )
            })}
          </Card>
        </Section>

        <Section label="Suivi">
          <Card>
            <Row to="/enfants" className="py-[13px]">
              <Badge icon="users" bg="bg-violet-soft" />
              <RowText title="Enfants suivis" />
              <span className="rounded-full bg-violet px-2 py-0.5 text-xs leading-[17px] font-bold text-white">{children.length}</span>
              <Icon name="chev-r-grey" size={16} />
            </Row>
            <Row to="/partager" className="py-[13px]">
              <Badge icon="link" bg="bg-mint-soft" />
              <RowText title="Partages actifs" />
              <span className="text-sm leading-5 font-medium text-muted">{me.activeShares}</span>
              <Icon name="chev-r-grey" size={16} />
            </Row>
          </Card>
        </Section>

        <Section label="Notifications">
          <Card>
            <Row className="py-[13px]">
              <Badge icon="bell" bg="bg-sand" />
              <RowText title="Alertes de transition" />
              <Switch label="Alertes de transition" checked={me.notifications.transitions} onChange={(v) => update({ notifications: { ...me.notifications, transitions: v } })} />
            </Row>
            <Row className="py-[13px]">
              <Badge icon="formation-dark" bg="bg-sand" />
              <RowText title="Rappels de formation" />
              <Switch label="Rappels de formation" checked={me.notifications.formation} onChange={(v) => update({ notifications: { ...me.notifications, formation: v } })} />
            </Row>
          </Card>
        </Section>

        <VoiceCommand />

        <Section label="Données">
          <Card>
            <Row onClick={soon} className="py-[13px]">
              <Badge icon="shield" bg="bg-sand" />
              <RowText title="Consentements" />
              <Icon name="chev-r-grey" size={16} />
            </Row>
            <Row onClick={soon} className="py-[13px]">
              <Badge icon="list" bg="bg-sand" />
              <RowText title="Journal des accès" />
              <Icon name="chev-r-grey" size={16} />
            </Row>
          </Card>
        </Section>

        <button
          type="button"
          onClick={() => {
            // Démo : on remet les données fictives à zéro
            resetDemo()
            invalidate('me', 'children', 'invitations', 'incidents', 'training')
            toast('Données de démo réinitialisées')
            navigate('/', { replace: true })
          }}
          className="flex items-center justify-center gap-2 pt-1.5 text-sm leading-5 font-semibold text-coral"
        >
          <Icon name="logout" size={16} />
          Se déconnecter
        </button>
      </Content>
    </>
  )
}
