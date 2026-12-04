import { NavLink } from 'react-router-dom'
import { Icon } from './ui'

// Barre de navigation flottante (Figma « Navigation › Dock »)
export default function Dock() {
  const tab = ({ isActive }: { isActive: boolean }) =>
    `flex flex-1 items-center justify-center gap-2 rounded-full py-3 text-sm font-bold transition-colors duration-300 ${
      isActive ? 'bg-white text-ink' : 'text-white/85'
    }`
  return (
    <nav className="sticky bottom-0 z-10 px-6 pt-2 pb-[max(26px,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-1.5 rounded-full bg-ink p-1.5 shadow-[0_10px_30px_rgba(29,39,51,0.25)]">
        <NavLink to="/" end replace state={{ tab: true }} className={tab}>
          {({ isActive }) => (
            <>
              <Icon name={isActive ? 'home' : 'home-white'} size={18} />
              Accueil
            </>
          )}
        </NavLink>
        <NavLink to="/formation" end replace state={{ tab: true }} className={tab}>
          {({ isActive }) => (
            <>
              <Icon name={isActive ? 'formation-ink' : 'formation'} size={18} />
              Formation
            </>
          )}
        </NavLink>
        <NavLink to="/crise" className="flex items-center gap-2 rounded-full bg-coral px-[18px] py-3 text-sm font-bold text-white">
          <Icon name="alert" size={18} />
          Crise
        </NavLink>
      </div>
    </nav>
  )
}
