import { useState } from 'react'
import { q, useQuery } from '../api/store'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { AppBar, Avatar, Badge, Card, Content, Icon, IconButton, Row, RowText, Section, Segmented, Tag } from '../components/ui'

type TabId = 'infos' | 'historique' | 'contacts'

export default function Fiche() {
  useStatusBar('light')
  const { child } = useSession()
  const fiche = useQuery(q.fiche(child.id)).data
  const incidents = useQuery(q.incidents(child.id)).data ?? []
  const [tab, setTab] = useState<TabId>('infos')

  return (
    <>
      <AppBar title="Fiche" right={<IconButton icon="send-dark" label="Partager la fiche" to="/partager" />} />
      {fiche && (
        <Content>
          <div className="flex items-center gap-3.5">
            <Avatar initials={child.firstName[0]} color={child.color} size={56} text={24} />
            <div className="flex flex-col gap-1.5">
              <h1 className="font-serif text-[26px] leading-[30px] font-semibold">{fiche.firstName}</h1>
              <div className="flex gap-1.5">
                <Tag tone="green" icon="check-green-12">Màj {fiche.updatedAt}</Tag>
                <Tag tone="white" icon="user-12">Réf. {fiche.referent.label}</Tag>
              </div>
            </div>
          </div>

          <Segmented<TabId>
            value={tab}
            onChange={setTab}
            options={[
              { id: 'infos', label: 'Infos' },
              { id: 'historique', label: 'Historique' },
              { id: 'contacts', label: 'Contacts' },
            ]}
          />

          {/* key : rejoue l'animation d'apparition à chaque changement d'onglet */}
          <div key={tab} className="stagger flex flex-col gap-3.5">
            {tab === 'infos' && (
              <>
                <Section label="Repères">
                  <Card>
                    {fiche.reperes.map((r) => (
                      <Row key={r.label}>
                        <RowText title={r.label} />
                        <span className="text-sm leading-5 font-semibold text-text-2">{r.value}</span>
                      </Row>
                    ))}
                  </Card>
                </Section>
                {fiche.forces.length > 0 && (
                  <Section label="Forces" dot="green">
                    <div className="flex flex-wrap gap-1.5">
                      {fiche.forces.map((f) => <Tag key={f} tone="green">{f}</Tag>)}
                    </div>
                  </Section>
                )}
                {fiche.leviers.length > 0 && (
                  <Section label="Leviers" dot="amber">
                    <Card>
                      {fiche.leviers.map((l) => (
                        <Row key={l}>
                          <Badge icon="check-green-15" bg="bg-mint-soft" size={30} iconSize={15} />
                          <RowText title={l} />
                        </Row>
                      ))}
                    </Card>
                  </Section>
                )}
                {fiche.restricted.length > 0 && (
                  <Card>
                    {fiche.restricted.map((r) => (
                      <Row key={r}>
                        <Badge icon="lock" bg="bg-sand" size={30} iconSize={15} />
                        <RowText title={r} muted />
                        <Tag tone="grey">Restreint</Tag>
                      </Row>
                    ))}
                  </Card>
                )}
              </>
            )}

            {tab === 'historique' && (
              <Section label={`${incidents.length} incident${incidents.length > 1 ? 's' : ''}`}>
                {incidents.length === 0 ? (
                  <p className="px-1 text-sm text-muted">Aucun incident renseigné.</p>
                ) : (
                  <Card>
                    {incidents.map((i) => (
                      <Row key={i.id} className="items-start">
                        <span className="flex w-12 shrink-0 flex-col">
                          <span className="text-sm font-bold">{i.date}</span>
                          <span className="text-xs text-muted">{i.start}</span>
                        </span>
                        <RowText title={i.observation || 'Sans observation'} sub={`${i.place}${i.words ? ` · « ${i.words} »` : ''}`} />
                      </Row>
                    ))}
                  </Card>
                )}
              </Section>
            )}

            {tab === 'contacts' && (
              <Section label="Contacts">
                <Card>
                  {fiche.contacts.map((c) => (
                    <a key={c.name} href={`tel:${c.phone}`} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0 active:bg-sand">
                      <Badge icon="user-15" bg="bg-sand" size={30} iconSize={15} />
                      <RowText title={c.name} sub={c.role} />
                      <Tag tone="green">Appeler</Tag>
                    </a>
                  ))}
                </Card>
              </Section>
            )}
          </div>
        </Content>
      )}
    </>
  )
}
