import { useState } from 'react'
import { Link } from 'react-router-dom'
import { q, useQuery } from '../api/store'
import type { TrainingModule, TrainingTheme } from '../api/types'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { Avatar, Badge, Icon, Section, Tag } from '../components/ui'

// Écran 07 : formation par thèmes (troubles), chacun avec ses mises en situation
export default function Formation() {
  useStatusBar('light')
  const { child } = useSession()
  const t = useQuery(q.training(child.id)).data
  const [search, setSearch] = useState('')
  // Thèmes dépliés : le premier thème conseillé l'est par défaut
  const [open, setOpen] = useState<Set<string> | null>(null)
  if (!t) return null

  const opened = open ?? new Set(t.themes.filter((x) => x.recommended).slice(0, 1).map((x) => x.id))
  const toggle = (id: string) => {
    const next = new Set(opened)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setOpen(next)
  }

  const term = search.trim().toLowerCase()
  const match = (th: TrainingTheme) =>
    !term || th.title.toLowerCase().includes(term) || th.situations.some((s) => s.title.toLowerCase().includes(term))
  const reco = t.themes.filter((x) => x.recommended && match(x))
  const others = t.themes.filter((x) => !x.recommended && match(x))
  const card = (th: TrainingTheme) => (
    // Pendant une recherche, les thèmes trouvés sont dépliés
    <ThemeCard key={th.id} theme={th} expanded={!!term || opened.has(th.id)} onToggle={() => toggle(th.id)} />
  )

  return (
    <>
      <header className="flex items-center justify-between px-5 pt-[max(12px,calc(env(safe-area-inset-top)+4px))] pb-3">
        <h1 className="font-serif text-[32px] leading-[37px] font-semibold">Formation</h1>
        <Tag tone="violet" icon="check-violet-12">{t.themes.length} thèmes</Tag>
      </header>

      <main className="stagger flex flex-1 flex-col gap-3.5 px-5 pb-4">
        <Link to="/fiche" className="flex items-center gap-3 rounded-[20px] bg-violet px-4 py-3.5">
          <Avatar initials={child.firstName[0]} color={child.color} size={36} text={15} className="border-2 border-violet" />
          <span className="flex min-w-0 flex-col gap-px">
            <span className="text-[15px] leading-[21px] font-bold text-white">Pour accompagner {t.childName}</span>
            <span className="text-xs leading-[17px] text-white/85">
              {t.themes.filter((x) => x.recommended).length} thèmes conseillés d’après sa fiche
            </span>
          </span>
        </Link>

        <label className="flex min-h-11 items-center gap-2.5 rounded-[14px] bg-white px-3.5 py-3 shadow-card">
          <Icon name="search" size={18} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un trouble ou une situation"
            aria-label="Rechercher un trouble ou une situation"
            className="min-w-0 flex-1 bg-transparent text-[15px] leading-[21px] outline-none placeholder:text-muted"
          />
        </label>

        {reco.length > 0 && (
          <Section label={`Conseillé pour ${t.childName}`}>
            <div className="flex flex-col gap-2.5">{reco.map(card)}</div>
          </Section>
        )}
        {others.length > 0 && (
          <Section label={term ? 'Résultats' : 'Tous les thèmes'}>
            <div className="flex flex-col gap-2.5">{others.map(card)}</div>
          </Section>
        )}
        {!reco.length && !others.length && <p className="px-1 text-sm text-text-2">Aucun thème ne correspond à « {search} ».</p>}

        <p className="px-2 pt-1 text-center text-xs leading-[17px] text-muted">
          Situations fictives, à valider par des professionnels de santé. Un thème n’est pas un diagnostic.
        </p>
      </main>
    </>
  )
}

function ThemeCard({ theme, expanded, onToggle }: { theme: TrainingTheme; expanded: boolean; onToggle: () => void }) {
  const done = theme.situations.filter((s) => s.done).length
  const current = theme.situations.find((s) => !s.done)
  const n = theme.situations.length

  return (
    <div className="overflow-hidden rounded-[18px] bg-white shadow-card">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className={`flex min-h-16 w-full items-center gap-3 py-3.5 pr-3.5 pl-4 text-left transition-colors ${expanded ? 'bg-violet-soft' : ''}`}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className={`leading-[21px] font-bold text-ink ${expanded ? 'text-base' : 'text-[15px]'}`}>{theme.title}</span>
          <span className={`text-xs leading-[17px] ${expanded ? 'font-medium text-violet-ink' : 'text-muted'}`}>
            {expanded
              ? `${done} situation${done > 1 ? 's' : ''} sur ${n} faite${done > 1 ? 's' : ''} · environ ${n * 2} min`
              : `${n} situations · ${theme.situations.map((s) => s.title).join(', ')}`}
          </span>
        </span>
        {/* Chevron : à droite replié, vers le haut déplié */}
        <Icon name="chev-r-grey" size={16} className={`transition-transform duration-300 ${expanded ? '-rotate-90' : ''}`} />
      </button>

      {expanded && (
        <div className="stagger">
          {theme.situations.map((s) => (
            <SituationRow key={s.id} s={s} current={s.id === current?.id} started={done > 0} />
          ))}
        </div>
      )}
    </div>
  )
}

function SituationRow({ s, current, started }: { s: TrainingModule; current: boolean; started: boolean }) {
  const state = s.done ? ' · Fait' : current && started ? ' · En cours' : ''
  return (
    <Link to={`/formation/${s.id}`} className="flex min-h-16 items-center gap-3 border-t border-line px-3.5 py-3 active:bg-sand">
      {current ? (
        <Badge icon="play" bg="bg-violet" size={30} iconSize={12} round />
      ) : s.done ? (
        <Badge icon="check-green-14" bg="bg-mint-soft" size={30} iconSize={14} round />
      ) : (
        <Icon name="status-todo" size={30} />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className={`text-[15px] leading-[21px] ${current ? 'font-bold text-ink' : s.done ? 'font-medium text-text-2' : 'font-medium text-ink'}`}>{s.title}</span>
        <span className="text-xs leading-[17px] text-muted">{s.place}{state}</span>
      </span>
      {current ? <Tag tone="violet">{started ? 'Reprendre' : 'Commencer'}</Tag> : <Icon name="chev-r-grey" size={16} />}
    </Link>
  )
}
