import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { invalidate, q, useQuery } from '../api/store'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { useBack } from '../lib/nav'
import { Button, Icon, Tag, kindStyle } from '../components/ui'

// Écrans 08 (mise en situation) et 09 (explication) : une situation du parcours de formation
export default function Quiz() {
  useStatusBar('light')
  const { moduleId } = useParams()
  const { child } = useSession()
  const t = useQuery(q.training(child.id)).data
  const navigate = useNavigate()
  const close = useBack('/formation')
  const [choice, setChoice] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)

  // Situation et thème (trouble) auxquels elle appartient
  const theme = t?.themes.find((th) => th.situations.some((s) => s.id === moduleId))
  const modules = theme?.situations ?? []
  const index = modules.findIndex((s) => s.id === moduleId)
  if (!t || !theme || index < 0) return null
  const m = modules[index]
  const correct = checked && m.options.find((o) => o.id === choice)?.correct === true

  const validate = () => {
    setChecked(true)
    if (m.options.find((o) => o.id === choice)?.correct) {
      api.completeModule(child.id, m.id).then(() => invalidate(`training:${child.id}`))
    }
  }
  const next = () => {
    // Situation suivante non faite, sinon retour à la liste
    const after = [...modules.slice(index + 1), ...modules.slice(0, index)].find((x) => !x.done)
    if (after) navigate(`/formation/${after.id}`, { replace: true })
    else close()
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center gap-3.5 px-5 pt-[max(12px,calc(env(safe-area-inset-top)+2px))] pb-2">
        <button type="button" aria-label="Quitter" onClick={close} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white shadow-card">
          <Icon name="x" size={18} />
        </button>
        <div className="flex flex-1 gap-1">
          {modules.map((x, i) => (
            <span
              key={x.id}
              className={`h-1.5 flex-1 rounded-[3px] transition-colors duration-500 ${
                x.done || (i === index && correct) ? 'bg-violet' : i === index ? 'bg-violet/45' : 'bg-line'
              }`}
            />
          ))}
        </div>
        <span className="text-[13px] leading-[18px] font-bold text-text-2">Situation {index + 1} sur {modules.length}</span>
      </header>

      <div className="flex gap-1.5 px-5 pt-1">
        <Tag tone="violet" icon={m.place === 'En classe' ? 'school-12' : undefined}>{m.place}</Tag>
        <Tag tone="white">Situation inspirée de {t.childName}</Tag>
      </div>

      <main className="flex flex-1 flex-col gap-3 px-5 pt-3.5 pb-6">
        {!checked && (
          <>
            <div className="rise flex flex-col gap-2.5 rounded-[22px] bg-ink p-[18px]">
              <span className="text-xs leading-4 font-bold tracking-[1.1px] text-white/85">SITUATION</span>
              <p className="font-serif text-[21px] leading-[27px] font-semibold text-white">{m.situation}</p>
            </div>
            <p className="text-[17px] leading-6 font-bold">{m.prompt}</p>
          </>
        )}

        <div className="stagger flex flex-col gap-2.5">
          {m.options.map((o, i) => {
            const letter = String.fromCharCode(65 + i)
            if (checked) {
              return (
                <div
                  key={o.id}
                  className={`flex items-center gap-3.5 rounded-[18px] border-2 px-4 py-[11px] transition-colors ${o.correct ? 'border-teal bg-mint-soft' : 'border-transparent bg-white'}`}
                >
                  <span className={`pop flex size-8 shrink-0 items-center justify-center rounded-[10px] ${o.correct ? 'bg-teal' : 'bg-coral-soft'}`}>
                    <Icon name={o.correct ? 'check-white-16' : 'x-coral-16'} size={16} />
                  </span>
                  <span className={`flex-1 text-sm leading-5 font-medium ${o.correct ? 'text-ink' : 'text-text-2'}`}>{o.label}</span>
                </div>
              )
            }
            const sel = o.id === choice
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => setChoice(o.id)}
                className={`flex items-center gap-3.5 rounded-[18px] border-2 bg-white px-4 py-[13px] text-left shadow-card ${sel ? 'border-violet' : 'border-transparent'}`}
              >
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-[10px] text-sm font-bold transition-colors ${sel ? 'bg-violet text-white' : 'bg-sand text-text-2'}`}>
                  {letter}
                </span>
                <span className="flex-1 text-[15px] leading-[21px] font-medium">{o.label}</span>
              </button>
            )
          })}
        </div>

        <div className="flex-1" />
        {!checked && (
          <Button color="violet" disabled={!choice} onClick={validate}>
            Valider ma réponse
          </Button>
        )}
      </main>

      {checked && (
        <section className="sheet flex flex-col gap-3.5 rounded-t-[28px] bg-white px-5 pt-[22px] pb-[max(28px,env(safe-area-inset-bottom))] shadow-[0_-8px_15px_rgba(28,38,51,0.1)]">
          <div className="flex items-center justify-between">
            <h2 className={`font-serif text-2xl leading-7 font-semibold ${correct ? 'text-teal-ink' : 'text-coral'}`}>
              {correct ? 'Bonne réponse' : 'Pas tout à fait'}
            </h2>
            {correct && <Tag tone="green" icon="check-green-12" className="pop">Situation réussie</Tag>}
          </div>
          <ul className="flex flex-col gap-2.5">
            {m.points.map((p) => (
              <li key={p.text} className="flex items-center gap-2.5">
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-[9px] ${kindStyle[p.kind].bg}`}>
                  <Icon name={kindStyle[p.kind].icon14} size={14} />
                </span>
                <span className="flex-1 text-sm leading-5 font-medium">{p.text}</span>
              </li>
            ))}
          </ul>
          <p className="flex items-center gap-1.5 text-xs leading-[17px] text-muted">
            <Icon name="book-13" size={13} />
            {m.source}
          </p>
          {correct ? (
            <Button color="violet" icon="arrow-r-white" onClick={next}>Continuer</Button>
          ) : (
            <Button color="violet" onClick={() => { setChecked(false); setChoice(null) }}>Réessayer</Button>
          )}
        </section>
      )}
    </div>
  )
}
