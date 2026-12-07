import { createHash, randomUUID } from 'node:crypto'
import { link, mkdir, readFile, rm, writeFile } from 'node:fs/promises'

const source = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const sha256 = 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'
const directory = new URL('../public/models/', import.meta.url)
const model = new URL('hand_landmarker.task', directory)

function verify(bytes) {
  if (createHash('sha256').update(bytes).digest('hex') !== sha256) {
    throw new Error('The camera model does not match the expected SHA-256 checksum.')
  }
}

async function installModel() {
  const existing = await readFile(model).catch((error) => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  if (existing) {
    verify(existing)
    console.log('[mediapipe] Camera model is already installed.')
    return
  }

  const response = await fetch(source, { redirect: 'error', signal: AbortSignal.timeout(45_000) })
  if (!response.ok) throw new Error(`Camera model download failed (HTTP ${response.status}).`)
  const bytes = Buffer.from(await response.arrayBuffer())
  verify(bytes)

  await mkdir(directory, { recursive: true })
  const temporary = new URL(`.hand_landmarker.${randomUUID()}.tmp`, directory)
  try {
    await writeFile(temporary, bytes, { flag: 'wx' })
    // Publish the verified bytes atomically without overwriting another installation.
    await link(temporary, model).catch(async (error) => {
      if (error.code !== 'EEXIST') throw error
      verify(await readFile(model))
    })
  } finally {
    await rm(temporary, { force: true })
  }
  console.log('[mediapipe] Camera model installed.')
}

await installModel()
