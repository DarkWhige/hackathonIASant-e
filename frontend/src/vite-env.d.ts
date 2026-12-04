/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL de l'API (ex. http://10.0.2.2:8000/api). Vide = données de démo locales. */
  readonly VITE_API_URL?: string
}
