import { useEffect } from 'react'
import { Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { takeTranscript } from './lib/wakeWord'
import { SessionProvider } from './state/session'
import Dock from './components/Dock'
import Accueil from './screens/Accueil'
import MonEspace from './screens/MonEspace'
import EnfantsSuivis from './screens/EnfantsSuivis'
import Fiche from './screens/Fiche'
import Reactions from './screens/Reactions'
import Partager from './screens/Partager'
import Formation from './screens/Formation'
import Quiz from './screens/Quiz'
import Crise from './screens/Crise'
import Incident from './screens/Incident'
import Placeholder from './screens/Placeholder'

// Écrans d'inscription (12 à 16) pas encore implémentés
const todo = [
  { path: '/bienvenue', title: 'Bienvenue' },
  { path: '/inscription/identite', title: 'Inscription · Identité' },
  { path: '/inscription/etablissement', title: 'Inscription · Établissement' },
  { path: '/inscription/roles', title: 'Inscription · Rôles' },
  { path: '/inscription/enfant', title: 'Lier un enfant' },
]

// « Ouvrir dans kap » depuis la bulle vocale : la retranscription devient une note d'incident
function useVoiceTranscript() {
  const navigate = useNavigate()
  useEffect(() => {
    const check = () =>
      takeTranscript().then((text) => {
        if (text) navigate('/incident', { state: { transcript: text } })
      })
    check()
    const onVis = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [navigate])
}

export default function App() {
  useVoiceTranscript()
  const location = useLocation()
  const navType = useNavigationType()
  const tab = (location.state as { tab?: boolean } | null)?.tab
  // Animation d'entrée : glisse depuis la droite (avancer), la gauche (retour) ou fondu (onglets)
  const anim = tab ? 'page-fade' : navType === 'POP' ? 'page-back' : 'page-fwd'
  const withDock = location.pathname === '/' || location.pathname === '/formation'

  return (
    <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col bg-sand shadow-[0_20px_50px_rgba(0,0,0,0.12)]">
      <SessionProvider>
        <div key={location.pathname} className={`flex flex-1 flex-col ${anim}`}>
          <Routes location={location}>
            <Route path="/" element={<Accueil />} />
            <Route path="/espace" element={<MonEspace />} />
            <Route path="/enfants" element={<EnfantsSuivis />} />
            <Route path="/fiche" element={<Fiche />} />
            <Route path="/reactions" element={<Reactions />} />
            <Route path="/partager" element={<Partager />} />
            <Route path="/formation" element={<Formation />} />
            <Route path="/formation/:moduleId" element={<Quiz />} />
            <Route path="/crise" element={<Crise />} />
            <Route path="/incident" element={<Incident />} />
            {todo.map((s) => (
              <Route key={s.path} path={s.path} element={<Placeholder title={s.title} />} />
            ))}
            <Route path="*" element={<Accueil />} />
          </Routes>
        </div>
        {withDock && <Dock />}
      </SessionProvider>
    </div>
  )
}
