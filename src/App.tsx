import { Scene } from './scene/Scene.tsx'
import { ControlRail } from './ui/ControlRail.tsx'
import { useSitewiseStore } from './ui/store.ts'

function App() {
  const project = useSitewiseStore((s) => s.project)
  const selectedBlock = useSitewiseStore((s) => s.selectedBlock)
  const selectBlock = useSitewiseStore((s) => s.selectBlock)
  const moveBlock = useSitewiseStore((s) => s.moveBlock)
  return (
    <div className="app-layout">
      <ControlRail />
      <div className="viewport">
        {project ? (
          // Remount per typology so the camera reframes to the new plot;
          // parameter edits keep the current camera.
          <Scene
            key={project.building.typology}
            project={project}
            selectedBlock={selectedBlock}
            onSelectBlock={selectBlock}
            onMoveBlock={moveBlock}
          />
        ) : (
          <div className="viewport-empty">
            Pick a template to see a building on your plot.
          </div>
        )}
      </div>
    </div>
  )
}

export default App
