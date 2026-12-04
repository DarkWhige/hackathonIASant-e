import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { invalidate, q, useQuery } from '../api/store'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { useBack } from '../lib/nav'
import { AppBar, Avatar, Card, Content, Icon, IconButton, Section, Tag } from '../components/ui'

export default function EnfantsSuivis() {
  useStatusBar('light')
  const { children, child: active, selectChild, toast } = useSession()
  const invitations = useQuery(q.invitations()).data ?? []
  const [search, setSearch] = useState('')
  const back = useBack()

  const list = children.filter((c) => c.firstName.toLowerCase().includes(search.trim().toLowerCase()))

  const answer = async (id: string, accept: boolean) => {
    await api.answerInvitation(id, accept)
    invalidate('invitations', 'children')
    toast(accept ? 'Invitation acceptée' : 'Invitation refusée')
  }

  return (
    <>
      <AppBar title="Enfants suivis" right={<IconButton icon="plus" label="Lier un enfant" to="/inscription/enfant" />} />
      <Content>
        <label className="flex items-center gap-2.5 rounded-[14px] bg-white px-3.5 py-3 shadow-card">
          <Icon name="search" size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher"
            className="min-w-0 flex-1 bg-transparent text-[15px] leading-[21px] outline-none placeholder:text-muted"
          />
        </label>

        <Section label={`${list.length} enfant${list.length > 1 ? 's' : ''}`}>
          <Card>
            {list.map((c) => {
              const on = c.id === active.id
              return (
                <div key={c.id} className="flex items-center gap-3 border-b border-line px-4 py-3.5 last:border-0">
                  {/* Toucher la ligne = choisir cet enfant ; toucher le prénom = ouvrir sa fiche */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (!on) {
                        selectChild(c.id)
                        toast(`${c.firstName} est l’enfant sélectionné`)
                      }
                      back()
                    }}
                    className="flex flex-1 cursor-pointer items-center gap-3 text-left"
                  >
                    <Avatar initials={c.firstName[0]} color={c.color} size={44} text={18} />
                    <span className="flex flex-1 flex-col items-start gap-1">
                      <Link
                        to="/fiche"
                        onClick={(e) => {
                          e.stopPropagation()
                          if (!on) selectChild(c.id)
                        }}
                        className="text-base leading-[22px] font-bold"
                      >
                        {c.firstName}
                      </Link>
                      <span className="text-xs leading-[17px] text-muted">{c.age} ans · {c.school}</span>
                      <Tag tone={c.access.tone}>{c.access.label}</Tag>
                    </span>
                  </div>
                  {on ? (
                    <span className="pop flex items-center gap-1 rounded-full bg-teal py-[5px] pr-2.5 pl-2 text-[11px] leading-[15px] font-bold text-white">
                      <Icon name="check-white-12" size={12} />
                      Actif
                    </span>
                  ) : (
                    <Icon name="chev-r-grey" size={16} />
                  )}
                </div>
              )
            })}
          </Card>
        </Section>

        {invitations.length > 0 && (
          <Section label="Invitation">
            {invitations.map((inv) => (
              <Card key={inv.id} className="flex flex-col gap-3 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <Avatar initials={inv.childName[0]} color={inv.color} size={36} text={15} />
                  <span className="flex flex-col gap-px">
                    <span className="text-[15px] leading-[21px] font-bold">{inv.childName}, {inv.age} ans</span>
                    <span className="text-xs leading-[17px] text-muted">De : {inv.from}</span>
                  </span>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => answer(inv.id, false)} className="flex-1 rounded-2xl bg-sand px-3 py-2.5 text-[15px] font-bold">
                    Refuser
                  </button>
                  <button type="button" onClick={() => answer(inv.id, true)} className="flex-1 rounded-2xl bg-teal px-3 py-2.5 text-[15px] font-bold text-white">
                    Accepter
                  </button>
                </div>
              </Card>
            ))}
          </Section>
        )}

        <div className="flex-1" />
        <Link to="/inscription/enfant" className="flex items-center justify-center gap-2 rounded-2xl bg-white px-[18px] py-[15px] text-[15px] font-bold shadow-card">
          <Icon name="plus-18" size={18} />
          Ajouter avec un code
        </Link>
      </Content>
    </>
  )
}
