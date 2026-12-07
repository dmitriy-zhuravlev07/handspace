import { useEffect, useRef, useState } from 'react'
import { attachHand } from './input/hand/handAdapter'
import { GraphView } from './graph/GraphView'
import { setNumHands } from './input/hand/handTracker'
import { attachMouse } from './input/mouseAdapter'
import { usePointerUi } from './input/pointer'
import { Stage } from './scenes/Stage'
import { useApp } from './state/appStore'
import { CameraDock } from './ui/CameraDock'
import { ControlsGuide } from './ui/ControlsGuide'
import { GfxSwitch } from './ui/GfxSwitch'
import { LanguageSwitch } from './ui/LanguageSwitch'
import { Cursor } from './ui/Cursor'
import { Hint } from './ui/Hint'
import { GuidePopover, HelpButton, Onboarding } from './ui/Onboarding'
import { Brand, Hud } from './ui/Hud'
import { SettingsPanel } from './ui/SettingsPanel'
import { Tabs } from './ui/Tabs'
import { Telemetry } from './ui/Telemetry'
import { Toast } from './ui/Toast'
import { PHONE_QUERY, useMedia } from './ui/useMedia'

export function App() {
  const sceneRef = useRef<HTMLDivElement>(null)
  const controlsRef = useRef<HTMLDivElement>(null)
  const source = usePointerUi((s) => s.source)
  const tab = useApp((s) => s.tab)
  const mobile = useMedia(PHONE_QUERY)
  const [sheetOpen, setSheetOpen] = useState(false)

  // Orbit and Nodes use two-hand zoom; elsewhere tracking one hand is cheaper.
  useEffect(() => setNumHands(tab === 'orbit' || tab === 'nodes' ? 2 : 1), [tab])

  useEffect(() => {
    if (!sceneRef.current) return
    attachHand(sceneRef.current)
    return attachMouse(sceneRef.current)
  }, [])

  return (
    <>
      <div ref={sceneRef} className="scene-layer" data-source={source}>
        <Stage />
        {tab === 'nodes' && <GraphView />}
        {/* Re-keyed on every tab change: dissolves the new scene in. */}
        <div key={tab} className="scene-fade" />
      </div>

      <div className="grain" aria-hidden="true" />
      <Hud />

      <div className="ui-layer">
        <div ref={controlsRef} className="ui-controls">
          <Brand />
          <HelpButton placement="brand" />
          <Tabs />
          <div className="top-right">
            <HelpButton placement="corner" />
            <GfxSwitch />
            <LanguageSwitch />
          </div>
          <SettingsPanel mobile={mobile} sheetOpen={sheetOpen} toggleSheet={() => setSheetOpen((open) => !open)} />
          <Hint />
          <div className="left-stack">
            <ControlsGuide />
            <CameraDock />
          </div>
          <Telemetry />
          <Toast deferActions={mobile && sheetOpen} />
          <GuidePopover />
        </div>
        <Onboarding sceneRef={sceneRef} controlsRef={controlsRef} />
      </div>

      <Cursor />
    </>
  )
}
