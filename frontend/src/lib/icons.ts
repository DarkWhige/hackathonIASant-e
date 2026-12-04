// Icônes SVG exportées du Figma (src/assets/icons), accessibles par leur nom de fichier.
const files = import.meta.glob<string>('../assets/icons/*.svg', { eager: true, import: 'default' })

export function ic(name: string): string {
  const src = files[`../assets/icons/${name}.svg`]
  if (!src) throw new Error(`Icône inconnue : ${name}`)
  return src
}
