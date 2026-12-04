import { Link } from 'react-router-dom'
import { q, useQuery } from '../api/store'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { Avatar, Badge, Card, Icon, Row, RowText, Section, initials, kindStyle } from '../components/ui'

export default function Accueil() {
  useStatusBar('dark')
  const { me, child } = useSession()
  const fiche = useQuery(q.fiche(child.id)).data
  const reactions = useQuery(q.reactions(child.id)).data
  const last = useQuery(q.incidents(child.id)).data?.[0]

  return (
    <>
      <header className="flex flex-col gap-4 rounded-b-[30px] bg-ink px-5 pt-[max(16px,calc(env(safe-area-inset-top)+8px))] pb-[22px]">
        <div className="flex items-center justify-between">
          <Link to="/espace" className="flex items-center gap-2.5">
            <Avatar initials={initials(me.firstName, me.lastName)} color={me.avatarColor} size={38} text={16} />
            <span className="flex flex-col">
              <span className="text-sm leading-5 font-bold text-white">{me.firstName} {me.lastName}</span>
              <span className="text-xs leading-[17px] text-white/60">{me.title}</span>
            </span>
          </Link>
          <Link to="/espace" aria-label="Mon espace" className="flex size-10 items-center justify-center rounded-full bg-ink-soft">
            <Icon name="gear" size={19} />
          </Link>
        </div>

        <div className="flex items-end justify-between gap-3">
          <Link to="/fiche" className="flex min-w-0 flex-col gap-0.5">
            <h1 className="font-serif text-[32px] leading-[37px] font-semibold text-white">
              {child.firstName}, {child.age} ans
            </h1>
            <p className="text-[13px] leading-[18px] text-white/65">{fiche?.classLabel ?? child.school}</p>
          </Link>
          <Link to="/enfants" className="flex shrink-0 items-center gap-1.5 rounded-full bg-ink-soft px-3 py-2 text-xs font-semibold text-white">
            <Icon name="swap" size={14} />
            Changer
          </Link>
        </div>

        <Link to="/incident" className="flex items-center gap-3 rounded-[18px] bg-coral py-3.5 pr-4 pl-3.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white/20">
            <Icon name="pen-white" size={20} />
          </span>
          <span className="flex flex-1 flex-col gap-px">
            <span className="text-base font-bold text-white">Renseigner un incident</span>
            <span className="text-xs font-medium text-white/75">{last ? `Dernier : ${last.date} · 2 min` : 'Environ 2 min'}</span>
          </span>
          <Icon name="chev-r-white" size={18} />
        </Link>
      </header>

      <main className="stagger flex flex-1 flex-col gap-3 px-5 pt-4 pb-2">
        {fiche && fiche.enBref.length > 0 && (
          <Section label="En bref">
            <Card>
              {fiche.enBref.map((r) => (
                <Row key={r.title} to="/reactions" className="py-[13px]">
                  <Badge icon={kindStyle[r.kind].icon} bg={kindStyle[r.kind].bg} />
                  <RowText title={r.title} sub={kindStyle[r.kind].sub} />
                </Row>
              ))}
            </Card>
          </Section>
        )}

        <div className="flex gap-3">
          <Shortcut to="/reactions" bg="bg-coral-soft" icon="bolt" chev="chev-r-red" title="Réactions" sub={`${reactions?.triggers.length ?? 0} déclencheurs`} />
          <Shortcut to="/fiche" bg="bg-mint-soft" icon="book" chev="chev-r-green" title="Fiche" sub={fiche ? `Màj ${fiche.updatedAt}` : ''} />
        </div>

        <div className="flex gap-2.5">
          <ActionButton to="/partager" icon="send" label="Partager" />
          <ActionButton to="/incident" icon="pen" label="Note" />
        </div>
      </main>
    </>
  )
}

function Shortcut(p: { to: string; bg: string; icon: string; chev: string; title: string; sub: string }) {
  return (
    <Link to={p.to} className={`flex flex-1 flex-col gap-2 rounded-[18px] p-3.5 ${p.bg}`}>
      <span className="flex items-center justify-between">
        <Icon name={p.icon} size={20} />
        <Icon name={p.chev} size={16} />
      </span>
      <span className="font-serif text-[19px] leading-[22px] font-semibold">{p.title}</span>
      <span className="text-xs leading-[17px] font-medium text-text-2">{p.sub}</span>
    </Link>
  )
}

function ActionButton(p: { to: string; icon: string; label: string }) {
  return (
    <Link to={p.to} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white px-3 py-[13px] text-[15px] leading-[21px] font-bold shadow-card">
      <Icon name={p.icon} size={18} />
      {p.label}
    </Link>
  )
}
