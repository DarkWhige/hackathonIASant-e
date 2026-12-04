/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL de l'API (ex. http://10.0.2.2:8000/api). Vide = données de démo locales. */
  readonly VITE_API_URL?: string
}

interface ImportMetaEnv {
  /** Clé API Gemini (frontend/.env.local, jamais commitée) */
  readonly VITE_GEMINI_API_KEY?: string
  /** Modèles essayés dans l'ordre, séparés par des virgules */
  readonly VITE_GEMINI_MODELS?: string
}
