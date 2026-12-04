import { useState } from 'react'
import { Link } from 'react-router-dom'
import { q, useQuery } from '../api/store'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { AppBar, Badge, Card, Content, Icon, IconButton, Row, RowText, Section, Tag } from '../components/ui'

export default function Reactions() {
  useStatusBar('light')
  const { child } = useSession()
  const r = useQuery(q.reactions(child.id)).data
  const [help, setHelp] = useState(false)

  return (
    <>
      <AppBar title="Réactions" right={<IconButton icon="info" label="Aide" onClick={() => setHelp((h) => !h)} />} />
      {r && (
        <Content>
          {help && (
            <p className="rise rounded-[14px] bg-white px-3.5 py-3 text-[13px] leading-[18px] text-text-2 shadow-card">
              <b>Déclencheurs</b> : ce qui peut faire monter la tension. <b>Signal</b> : le signe à repérer. <b>Réponses</b> : ce qui aide ou ce qu’il faut éviter.
            </p>
          )}

          <Section label="Déclencheurs" dot="coral">
            <Card>
              {r.triggers.map((t) => (
                <Row key={t}>
                  <Badge icon="bolt-15" bg="bg-coral-soft" size={30} iconSize={15} />
                  <RowText title={t} />
                </Row>
              ))}
            </Card>
          </Section>

          <Link to="/crise" className="flex items-center gap-3.5 rounded-[20px] bg-amber-soft p-4">
            <Badge icon="eye-white-22" bg="bg-amber" size={46} iconSize={22} />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-[11px] leading-[15px] font-bold tracking-[1.1px] text-amber">SIGNAL</span>
              <span className="font-serif text-[22px] leading-[25px] font-semibold">{r.signal}</span>
            </span>
            <Tag tone="white" className="!text-amber">Agir</Tag>
          </Link>

          <Section label="Réponses" dot="green">
            <Card>
              {r.responses.map((x) => (
                <Row key={x.label}>
                  <Badge icon={x.kind === 'aide' ? 'leaf-15' : 'ban-15'} bg={x.kind === 'aide' ? 'bg-mint-soft' : 'bg-coral-soft'} size={30} iconSize={15} />
                  <RowText title={x.label} />
                  <Tag tone={x.kind === 'aide' ? 'green' : 'coral'}>{x.kind === 'aide' ? 'Aide' : 'À éviter'}</Tag>
                </Row>
              ))}
            </Card>
          </Section>

          <div className="flex items-center gap-2.5 rounded-[14px] bg-sand-2 px-3.5 py-3">
            <Icon name="info-18" size={18} />
            <p className="flex-1 text-[13px] leading-[18px] font-medium text-text-2">{r.vigilance}</p>
          </div>
        </Content>
      )}
    </>
  )
}
