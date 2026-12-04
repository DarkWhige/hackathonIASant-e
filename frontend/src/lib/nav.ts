import { useNavigate } from 'react-router-dom'

/** Retour arrière : historique si possible, sinon la page parente donnée. */
export function useBack(fallback = '/') {
  const navigate = useNavigate()
  return () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate(fallback, { replace: true })
  }
}
