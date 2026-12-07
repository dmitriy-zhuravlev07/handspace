import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import './styles.css'
import { App } from './App'
import { onHandsFrame } from './input/hand/handAdapter'
import { useHand } from './input/hand/handStore'
import { loadHandLandmarker } from './input/hand/handTracker'
import { pointer } from './input/pointer'
import { useApp } from './state/appStore'

if (import.meta.env.DEV) {
  // Debug handle for the console:
  //   __handspace.pointer, .app.getState(), .hand.getState()
  //   __handspace.feedHand(landmarks | null)  simulate a tracked frame without a camera
  //   __handspace.loadModel()                  check that the model and WASM load
  Object.assign(window, {
    __handspace: {
      pointer,
      app: useApp,
      hand: useHand,
      feedHand: (lm: { x: number; y: number; z: number }[] | null) =>
        onHandsFrame(lm ? [{ landmarks: lm, world: null }] : [], performance.now(), 4 / 3),
      feedHands: (hands: { x: number; y: number; z: number }[][]) =>
        onHandsFrame(hands.map((landmarks) => ({ landmarks, world: null })), performance.now(), 4 / 3),
      loadModel: () => loadHandLandmarker().then(() => 'ok'),
    },
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
