import { Scene } from './scene/Scene.tsx'
import { defaultProject } from './schema/project.ts'

const project = defaultProject('school')
// Demo site blocks so the labelled-block layer is visible; delete freely.
project.siteBlocks.push(
  { type: 'parking', position: { x: 12, y: 8 }, width: 16, depth: 10, label: 'Parking' },
  { type: 'playground', position: { x: 66, y: 11 }, width: 20, depth: 14, label: 'Playground' },
)

function App() {
  return <Scene project={project} />
}

export default App
