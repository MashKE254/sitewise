import { Scene } from './scene/Scene.tsx'
import { ControlRail } from './ui/ControlRail.tsx'
import { MetricsOverlay } from './ui/MetricsOverlay.tsx'
import { useSitewiseStore } from './ui/store.ts'

function App() {
  const project = useSitewiseStore((s) => s.project)
  const viewMode = useSitewiseStore((s) => s.viewMode)
  const sunDate = useSitewiseStore((s) => s.sunDate)
  const sunTime = useSitewiseStore((s) => s.sunTime)
  const selectedBlock = useSitewiseStore((s) => s.selectedBlock)
  const selectBlock = useSitewiseStore((s) => s.selectBlock)
  const moveBlock = useSitewiseStore((s) => s.moveBlock)
  return (
    <div className="app-layout">
      <ControlRail />
      <div className="viewport">
        {project ? (
          // Remount per typology (new plot) or per 10 m building-height
          // bucket (tower grew materially) so the camera reframes; other
          // parameter edits keep the current camera.
          <>
            <Scene
              key={`${project.building.typology}-${Math.ceil(
                (project.building.floors * project.building.floorHeight) / 10,
              )}`}
              project={project}
              viewMode={viewMode}
              sunDate={sunDate}
              sunTime={sunTime}
              selectedBlock={selectedBlock}
              onSelectBlock={selectBlock}
              onMoveBlock={moveBlock}
            />
            <MetricsOverlay project={project} />
          </>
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
