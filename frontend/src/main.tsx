import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { resumeWakeWord } from './lib/wakeWord'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

// « Hey Kap » : reprendre l'écoute à l'ouverture et au retour au premier plan
resumeWakeWord()
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') resumeWakeWord()
})
