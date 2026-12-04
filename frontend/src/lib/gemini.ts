// Appels à Gemini Flash (API REST generativelanguage). Plusieurs modèles sont essayés dans l'ordre :
// l'API renvoie souvent 503 (« forte demande ») ou 404 transitoires.

export const GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY ?? ''
export const GEMINI_MODELS = (import.meta.env.VITE_GEMINI_MODELS ?? 'gemini-3.5-flash,gemini-flash-latest,gemini-3.5-flash-lite,gemini-3.8-flash')
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean)
export const geminiAvailable = !!GEMINI_KEY

type Part = { text: string } | { inlineData: { mimeType: string; data: string } }

export async function generateJson<T>(opts: {
  system: string
  parts: Part[]
  schema: object
  timeoutMs?: number
  signal?: AbortSignal
}): Promise<T> {
  if (!GEMINI_KEY) throw new Error('Clé Gemini absente (VITE_GEMINI_API_KEY)')
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: [{ role: 'user', parts: opts.parts }],
    // Réflexion « low » : ~3 s au lieu de ~15 s, suffisant pour ces décisions courtes
    generationConfig: { responseMimeType: 'application/json', responseSchema: opts.schema, temperature: 0.3, thinkingConfig: { thinkingLevel: 'low' } },
  })
  let lastError: unknown
  for (const model of GEMINI_MODELS) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 15000)
    opts.signal?.addEventListener('abort', () => ctrl.abort())
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
        body,
        signal: ctrl.signal,
      })
      if (!res.ok) throw new Error(`${model} → HTTP ${res.status}`)
      const data = await res.json()
      const text: string | undefined = data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('')
      if (!text) throw new Error(`${model} → réponse vide`)
      return JSON.parse(text) as T
    } catch (e) {
      lastError = e
      if (opts.signal?.aborted) break
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastError
}
