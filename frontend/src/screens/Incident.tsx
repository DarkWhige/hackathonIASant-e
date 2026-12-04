import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api } from '../api/client'
import { invalidate, q, useQuery } from '../api/store'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { useBack } from '../lib/nav'
import { AppBar, Button, Content, Icon } from '../components/ui'
import { hhmm } from './Crise'

// Valeurs pré-remplies pour la démo (cf. Figma)
const DEMO = {
  observation: 'A quitté sa place après une remarque. Pause couloir, retour 10:35.',
  words: 'Voulait s’excuser.',
}
const placesList = ['En classe', 'Couloir', 'Récréation', 'Cantine', 'Sortie', 'Transport']

export default function Incident() {
  useStatusBar('light')
  const { child, toast } = useSession()
  const fiche = useQuery(q.fiche(child.id)).data
  const state = useLocation().state as { fromCrisis?: boolean; start?: string; end?: string; transcript?: string } | null
  const back = useBack()

  const [start] = useState(() => state?.start ?? hhmm(new Date(Date.now() - 15 * 60000)))
  const [end] = useState(() => state?.end ?? hhmm(new Date()))
  const [place, setPlace] = useState(0)
  const [observation, setObservation] = useState(state?.transcript ?? DEMO.observation)
  const [words, setWords] = useState(state?.transcript ? '' : DEMO.words)
  const referent = `Référent ${fiche?.referent.label ?? ''}`.trim()
  // Sélection par identifiant : le libellé du référent n'est connu qu'une fois la fiche chargée
  const [sel, setSel] = useState<string[]>(['referent'])
  const choices = [{ id: 'referent', label: referent }, { id: 'famille', label: 'Famille' }]
  const to = choices.filter((c) => sel.includes(c.id)).map((c) => c.label)
  const [saving, setSaving] = useState(false)

  const toggle = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id])

  const save = async () => {
    setSaving(true)
    try {
      const d = new Date()
      await api.createIncident(child.id, {
        date: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
        start, end, place: placesList[place], observation, words, unknown: '', recipients: to,
      })
      invalidate(`incidents:${child.id}`)
      toast(to.length ? `Incident enregistré et envoyé` : 'Incident enregistré')
      back()
    } catch {
      toast('Enregistrement impossible, réessayez')
      setSaving(false)
    }
  }

  return (
    <>
      <AppBar title="Incident" close />
      <Content>
        <div className="flex gap-2">
          <span className="flex min-h-11 items-center gap-[5px] rounded-full bg-white px-3.5 text-xs leading-[17px] font-semibold text-text-2">
            <Icon name="clock-13" size={13} />
            {start} → {end}
          </span>
          <button type="button" onClick={() => setPlace((place + 1) % placesList.length)} className="min-h-11 rounded-full bg-white px-3.5 text-xs leading-[17px] font-semibold text-text-2">
            {placesList[place]}
          </button>
        </div>

        <Field icon="eye-grey-14" label="Observation" value={observation} onChange={setObservation} />
        <Field icon="msg-14" label="Ses mots" value={words} onChange={setWords} />

        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-xs leading-4 font-bold tracking-[1.1px] text-muted">ENVOYER À</h2>
          <div className="flex gap-2">
            {choices.map(({ id, label: r }) => {
              const on = sel.includes(id)
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggle(id)}
                  className={`flex min-h-11 items-center gap-[5px] rounded-full px-3.5 text-xs leading-[17px] font-semibold ${on ? 'bg-teal text-white' : 'bg-white text-text-2'}`}
                >
                  {on && <Icon name="check-white-13" size={13} className="pop" />}
                  {r}
                </button>
              )
            })}
          </div>
        </section>

        <div className="flex-1" />
        <Button icon="check-white-18" onClick={save} disabled={saving}>
          Enregistrer
        </Button>
      </Content>
    </>
  )
}

function Field({ icon, label, value, onChange, placeholder }: { icon: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="flex items-center gap-1.5 px-1 text-xs leading-4 font-bold tracking-[1.1px] text-muted uppercase">
        <Icon name={icon} size={14} />
        {label}
      </span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={1}
        className="min-h-[47px] w-full resize-none rounded-[14px] bg-white px-3.5 py-[13px] text-[15px] leading-[21px] shadow-card outline-none [field-sizing:content] placeholder:text-muted focus:ring-2 focus:ring-teal/40"
      />
    </label>
  )
}
