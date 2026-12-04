import { useState } from 'react'
import { Link } from 'react-router-dom'
import { q, useQuery } from '../api/store'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { AppBar, Badge, Card, Content, IconButton, Row, RowText, Section, Tag } from '../components/ui'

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
              <b>Signal d’alerte</b> : le signe à repérer. <b>Ce qui peut le faire réagir</b> : ce qui fait monter la tension.{' '}
              <b>Comment réagir</b> : ce qui aide et ce qu’il faut éviter.
            </p>
          )}

          {/* Signal personnalisé : « Nino quitte sa place » */}
          <Link to="/crise" className="flex items-center gap-3.5 rounded-[20px] bg-amber-soft p-4">
            <Badge icon="eye-white-22" bg="bg-amber" size={46} iconSize={22} />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-xs leading-4 font-bold tracking-[1.1px] text-amber-ink">SIGNAL D’ALERTE</span>
              <span className="font-serif text-[22px] leading-[25px] font-semibold">
                {child.firstName} {r.signal.charAt(0).toLowerCase() + r.signal.slice(1)}
              </span>
              <span className="text-[13px] leading-[18px] font-medium text-[#5c4310]">C’est le moment d’agir, avant que la tension monte.</span>
            </span>
          </Link>

          <Section label="Ce qui peut le faire réagir" dot="coral">
            <Card>
              {r.triggers.map((t) => (
                <Row key={t}>
                  <Badge icon="bolt-15" bg="bg-coral-soft" size={30} iconSize={15} />
                  <RowText title={t} />
                </Row>
              ))}
            </Card>
          </Section>

          <Section label="Comment réagir" dot="green">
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
        </Content>
      )}
    </>
  )
}
