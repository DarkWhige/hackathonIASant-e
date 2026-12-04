import { AppBar } from '../components/ui'
import { useStatusBar } from '../lib/statusBar'

// Écran pas encore implémenté depuis le Figma
export default function Placeholder({ title }: { title: string }) {
  useStatusBar('light')
  return (
    <>
      <AppBar title="" />
      <main className="flex flex-1 flex-col gap-4 px-5">
        <h1 className="font-serif text-[28px] font-semibold">{title}</h1>
        <p className="text-text-2">Écran à implémenter depuis la page 2 du Figma.</p>
      </main>
    </>
  )
}
