import { Link } from 'react-router-dom'
import { q, useQuery } from '../api/store'
import type { TrainingModule } from '../api/types'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { Avatar, Badge, Card, Icon, Section, Tag, initials } from '../components/ui'

export const places = {
  classe: { label: 'En classe', icon: 'school', tagIcon: 'school-12' },
  couloir: { label: 'Couloir · récré', icon: 'walk', tagIcon: 'walk' },
  sortie: { label: 'Sortie scolaire', icon: 'bus', tagIcon: 'bus' },
} as const

export default function Formation() {
  useStatusBar('light')
  const { me, child } = useSession()
  const t = useQuery(q.training(child.id)).data
  if (!t) return null

  const done = t.modules.filter((m) => m.done).length
  const current = t.modules.find((m) => !m.done)

  return (
    <>
      <header className="flex items-center justify-between px-5 pt-[max(12px,calc(env(safe-area-inset-top)+4px))] pb-3">
        <h1 className="font-serif text-[32px] leading-[37px] font-semibold">Formation</h1>
        <Tag tone="violet" icon="check-violet-12">{done} / {t.modules.length} modules</Tag>
      </header>

      <main className="stagger flex flex-1 flex-col gap-3.5 px-5 pb-2">
        <div className="flex flex-col gap-3 rounded-[20px] bg-violet px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Link to="/fiche" className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex">
                <Avatar initials={initials(me.firstName, me.lastName)} color="#8e84d6" size={36} text={15} className="-mr-2.5 border-2 border-violet" />
                <Avatar initials={child.firstName[0]} color={child.color} size={36} text={15} className="border-2 border-violet" />
              </span>
              <span className="flex min-w-0 flex-col gap-px">
                <span className="truncate text-[15px] leading-[21px] font-bold text-white">{t.audience}</span>
                <span className="text-xs leading-[17px] text-white/70">{t.duration}</span>
              </span>
            </Link>
            <Link to="/espace" className="rounded-full bg-white/18 px-2.5 py-1.5 text-xs leading-[17px] font-semibold text-white">
              Modifier
            </Link>
          </div>
          <div className="flex gap-1">
            {t.modules.map((m) => (
              <span key={m.id} className={`h-[5px] flex-1 rounded-[3px] transition-colors duration-500 ${m.done ? 'bg-white' : 'bg-white/28'}`} />
            ))}
          </div>
        </div>

        {(Object.keys(places) as (keyof typeof places)[]).map((place) => {
          // Ordre d'affichage (comme le Figma) : en cours, puis faits, puis à faire
          const rank = (m: TrainingModule) => (m.id === current?.id ? 0 : m.done ? 1 : 2)
          const list = t.modules.filter((m) => m.place === place).sort((a, b) => rank(a) - rank(b))
          if (!list.length) return null
          return (
            <Section key={place} label={places[place].label} icon={places[place].icon}>
              <Card>
                {list.map((m) => <ModuleRow key={m.id} m={m} current={m.id === current?.id} />)}
              </Card>
            </Section>
          )
        })}
      </main>
    </>
  )
}

function ModuleRow({ m, current }: { m: TrainingModule; current: boolean }) {
  return (
    <Link to={`/formation/${m.id}`} className="flex items-center gap-3 border-b border-line px-3.5 py-3 last:border-0 active:bg-sand">
      {current ? (
        <Badge icon="play" bg="bg-violet" size={30} iconSize={12} round />
      ) : m.done ? (
        <Badge icon="check-green-14" bg="bg-mint-soft" size={30} iconSize={14} round />
      ) : (
        <Icon name="status-todo" size={30} />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className={`text-[15px] leading-[21px] ${current ? 'font-bold text-ink' : m.done ? 'font-medium text-text-2' : 'font-medium text-ink'}`}>{m.title}</span>
        <span className="text-xs leading-[17px] text-muted">{m.theme}</span>
      </span>
      {current ? <Tag tone="violet">{m.done ? 'Revoir' : 'Reprendre'}</Tag> : <Icon name="chev-r-grey" size={16} />}
    </Link>
  )
}
