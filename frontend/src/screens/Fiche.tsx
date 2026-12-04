import { q, useQuery } from '../api/store'
import { useSession } from '../state/session'
import { useStatusBar } from '../lib/statusBar'
import { AppBar, Avatar, Badge, Card, Content, IconButton, Row, RowText, Section, Tag } from '../components/ui'

export default function Fiche() {
  useStatusBar('light')
  const { child } = useSession()
  const fiche = useQuery(q.fiche(child.id)).data

  return (
    <>
      <AppBar title="Fiche" right={<IconButton icon="send-dark" label="Transmettre la fiche" to="/partager" />} />
      {fiche && (
        <Content>
          <div className="flex items-center gap-3.5">
            <Avatar initials={child.firstName[0]} color={child.color} size={56} text={24} />
            <div className="flex flex-col gap-1.5">
              <h1 className="font-serif text-[26px] leading-[30px] font-semibold">{fiche.firstName}</h1>
              <div className="flex flex-wrap gap-1.5">
                <Tag tone="green" icon="check-green-12">Mise à jour le {fiche.updatedAt}</Tag>
                <Tag tone="white" icon="user-12">Référent {fiche.referent.label}</Tag>
              </div>
            </div>
          </div>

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
            <Section label="Ses points forts" dot="green">
              <div className="flex flex-wrap gap-1.5">
                {fiche.forces.map((f) => <Tag key={f} tone="green">{f}</Tag>)}
              </div>
            </Section>
          )}

          {fiche.leviers.length > 0 && (
            <Section label="Ce qui l’aide au quotidien" dot="amber">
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
        </Content>
      )}
    </>
  )
}
