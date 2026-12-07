// Copies the MediaPipe WASM runtime from node_modules into public/, so hand tracking
// is served from our own origin (no CDN). Runs before `dev` and `build`.
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm')
const dest = join(root, 'public', 'mediapipe', 'wasm')
const files = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']

mkdirSync(dest, { recursive: true })
for (const f of files) {
  const from = join(src, f)
  const to = join(dest, f)
  if (existsSync(to) && statSync(to).size === statSync(from).size) continue
  copyFileSync(from, to)
  console.log(`[mediapipe] copied ${f}`)
}

if (!existsSync(join(root, 'public', 'models', 'hand_landmarker.task'))) {
  console.warn(
    '[mediapipe] The camera model is missing. Run npm run setup:camera to enable hand tracking.',
  )
}
