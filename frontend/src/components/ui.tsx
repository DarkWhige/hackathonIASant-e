// Briques d'interface communes, reprises des composants du Figma (page 2).
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ic } from '../lib/icons'
import { useBack } from '../lib/nav'
import type { EnBrefKind, Tone } from '../api/types'

export function Icon({ name, size, className = '' }: { name: string; size: number; className?: string }) {
  return <img src={ic(name)} alt="" width={size} height={size} className={`shrink-0 ${className}`} />
}

/** Bouton rond 40px de la barre d'app */
export function IconButton({ icon, label, onClick, to, dark }: { icon: string; label: string; onClick?: () => void; to?: string; dark?: boolean }) {
  const cls = `flex size-10 shrink-0 items-center justify-center rounded-full ${dark ? 'bg-ink-soft' : 'bg-white shadow-card'}`
  const img = <Icon name={icon} size={19} />
  return to ? (
    <Link to={to} aria-label={label} className={cls}>{img}</Link>
  ) : (
    <button type="button" aria-label={label} onClick={onClick} className={cls}>{img}</button>
  )
}

/** Barre d'app : bouton retour/fermer, titre centré, action à droite */
export function AppBar({ title, close, fallback = '/', onClose, right, dark }: {
  title: ReactNode
  close?: boolean
  fallback?: string
  onClose?: () => void
  right?: ReactNode
  dark?: boolean
}) {
  const back = useBack(fallback)
  return (
    <header className="flex items-center justify-between px-4 pt-[max(10px,calc(env(safe-area-inset-top)+2px))] pb-2.5">
      <IconButton icon={close ? (dark ? 'x-white' : 'x-dark') : 'back'} label={close ? 'Fermer' : 'Retour'} onClick={onClose ?? back} dark={dark} />
      <div className={`text-[17px] leading-6 font-bold ${dark ? 'text-white' : 'text-ink'}`}>{title}</div>
      {right ?? <span className="size-10" />}
    </header>
  )
}

/** Contenu défilant d'un écran */
export function Content({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <main className={`stagger flex flex-1 flex-col gap-3.5 px-5 pt-0.5 pb-6 ${className}`}>{children}</main>
}

const dotIcon = { green: 'dot-green', amber: 'dot-amber', coral: 'dot-coral' } as const

export function Section({ label, dot, icon, children }: { label: string; dot?: keyof typeof dotIcon; icon?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="flex items-center gap-2 px-1 text-[11px] leading-[15px] font-bold tracking-[1.1px] text-muted uppercase">
        {dot && <Icon name={dotIcon[dot]} size={7} />}
        {icon && <Icon name={icon} size={14} />}
        {label}
      </h2>
      {children}
    </section>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`overflow-hidden rounded-[18px] bg-white shadow-card ${className}`}>{children}</div>
}

/** Ligne de liste (bordure basse sauf la dernière). Devient un lien ou un bouton si to/onClick. */
export function Row({ children, to, onClick, className = '' }: { children: ReactNode; to?: string; onClick?: () => void; className?: string }) {
  const cls = `flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left last:border-0 ${className}`
  if (to) return <Link to={to} className={`${cls} active:bg-sand`}>{children}</Link>
  if (onClick) return <button type="button" onClick={onClick} className={`${cls} active:bg-sand`}>{children}</button>
  return <div className={cls}>{children}</div>
}

export function RowText({ title, sub, strong, muted }: { title: ReactNode; sub?: ReactNode; strong?: boolean; muted?: boolean }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-px">
      <span className={`text-[15px] leading-[21px] ${strong ? 'font-bold text-ink' : `font-medium ${muted ? 'text-text-2' : 'text-ink'}`}`}>{title}</span>
      {sub && <span className="text-xs leading-[17px] text-muted">{sub}</span>}
    </span>
  )
}

/** Pastille carrée colorée contenant une icône */
export function Badge({ icon, bg, size = 32, iconSize = 16, round }: { icon: string; bg: string; size?: number; iconSize?: number; round?: boolean }) {
  return (
    <span className={`flex shrink-0 items-center justify-center ${round ? 'rounded-full' : 'rounded-[10px]'} ${bg}`} style={{ width: size, height: size }}>
      <Icon name={icon} size={iconSize} />
    </span>
  )
}

const tones: Record<Tone, string> = {
  green: 'bg-mint-soft text-teal-ink',
  violet: 'bg-violet-soft text-violet',
  amber: 'bg-amber-soft text-amber',
  coral: 'bg-coral-soft text-coral',
  grey: 'bg-sand text-muted',
}

export function Tag({ tone, icon, iconSize = 12, children, className = '' }: { tone: Tone | 'white'; icon?: string; iconSize?: number; children: ReactNode; className?: string }) {
  const c = tone === 'white' ? 'bg-white text-text-2' : tones[tone]
  return (
    <span className={`inline-flex shrink-0 items-center gap-[5px] rounded-full px-[9px] py-1 text-[11px] leading-[15px] font-semibold whitespace-nowrap ${c} ${className}`}>
      {icon && <Icon name={icon} size={iconSize} />}
      {children}
    </span>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-[26px] w-11 shrink-0 rounded-full transition-colors duration-200 ${checked ? 'bg-teal' : 'bg-line'}`}
    >
      <span className={`absolute top-[3px] left-[3px] size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${checked ? 'translate-x-[18px]' : ''}`} />
    </button>
  )
}

/** Onglets segmentés (fond beige, onglet actif blanc) avec indicateur qui glisse */
export function Segmented<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const i = Math.max(0, options.findIndex((o) => o.id === value))
  return (
    <div className="relative flex gap-1 rounded-[14px] bg-sand-2 p-1">
      <span
        className="absolute top-1 bottom-1 left-1 rounded-[10px] bg-white shadow-card transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)]"
        style={{ width: `calc((100% - 8px - ${(options.length - 1) * 4}px) / ${options.length})`, transform: `translateX(calc(${i} * (100% + 4px)))` }}
      />
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`relative flex-1 py-[9px] text-[13px] leading-[18px] ${o.id === value ? 'font-bold text-ink' : 'font-medium text-text-2'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Avatar({ initials, color, size, text, className = '' }: { initials: string; color: string; size: number; text: number; className?: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-serif font-semibold text-white ${className}`}
      style={{ width: size, height: size, background: color, fontSize: text }}
    >
      {initials}
    </span>
  )
}

/** Gros bouton plein (Valider, Enregistrer, Envoyer…) */
export function Button({ children, onClick, color = 'teal', disabled, icon }: { children: ReactNode; onClick?: () => void; color?: 'teal' | 'violet'; disabled?: boolean; icon?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center justify-center gap-2 rounded-2xl px-[18px] py-[15px] text-[15px] leading-[21px] font-bold text-white disabled:opacity-45 ${color === 'teal' ? 'bg-teal' : 'bg-violet'}`}
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  )
}

/** Représentation visuelle des 3 catégories « En bref » (signal / aide / à éviter) */
export const kindStyle: Record<EnBrefKind, { bg: string; sub: string; icon: string; icon14: string; icon15: string }> = {
  signal: { bg: 'bg-amber-soft', sub: 'Signal d’alerte', icon: 'eye', icon14: 'eye-14', icon15: 'eye' },
  aide: { bg: 'bg-mint-soft', sub: 'Ce qui l’aide', icon: 'leaf', icon14: 'leaf-14', icon15: 'leaf-15' },
  eviter: { bg: 'bg-coral-soft', sub: 'À éviter', icon: 'ban', icon14: 'ban-14', icon15: 'ban-15' },
}

export const initials = (first: string, last = '') => (first[0] + (last[0] ?? '')).toUpperCase()
