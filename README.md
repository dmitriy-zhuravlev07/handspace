# Handspace

Handspace is a browser-based gesture lab with five interactive 3D experiments. Use a mouse, a touchscreen, or a webcam to steer light, disturb a particle field, draw in space, explore the Solar System, and patch together a signal graph.

[Open the live demo](https://handspace.dzlabs.workers.dev/)

![The Light experiment in Handspace, with a lit sculpture, orbiting light source, and scene controls](docs/screenshots/handspace-light.png)

## Experiments

| Scene | What you can do |
| --- | --- |
| **Light** | Orbit a light around a procedural sculpture and adjust its elevation, color, and intensity. |
| **Field** | Attract, repel, or swirl particles. Add gravity nodes and adjust the range of the interaction. |
| **Trace** | Draw luminous strokes with glow, flow, or fade effects. Clear the canvas when you want to start over. |
| **Orbit** | Explore the Solar System, focus on a planet, and control zoom and orbital speed. The scene uses illustrative scales. |
| **Nodes** | Connect signal sources, modifiers, and outputs in a visual editor. The resulting signals drive a particle reactor. |

## Getting started

Use **Node.js 22.12+** with npm. The 3D scenes require a browser with WebGL 2. A mouse or touchscreen is enough to explore all five scenes.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173/). Vite prints the actual URL if the default port is in use.

### Optional webcam control

Install the camera model before starting the app, then select **Enable camera** and grant permission in the browser.

```sh
npm run setup:camera
```

This command downloads the pinned [MediaPipe Hand Landmarker model](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) from Google and verifies its SHA-256 checksum. The webcam requires `localhost` or an HTTPS deployment. Hand tracking runs locally in the browser. The application makes no uploads of video frames or landmarks.

### Controls

| Input | Grab and move | Zoom in Orbit and Nodes |
| --- | --- | --- |
| Mouse | Click and drag | Scroll wheel |
| Touch | Drag with one finger | Pinch with two fingers |
| Webcam | Pinch your thumb and index finger, then move your hand | Pinch with both hands and change the distance between them |

Press **1–5** to switch scenes with the keyboard. Open **?** in the interface to see the introduction and gesture guide. On phones, drag the settings sheet up to open it and down to collapse it.

## Tech stack

| Area | Technology |
| --- | --- |
| Languages | TypeScript, CSS, HTML, JavaScript and GLSL shaders |
| Interface | React, Zustand and CSS |
| 3D rendering | Three.js, React Three Fiber, Drei and postprocessing |
| Hand tracking | MediaPipe Tasks Vision with WebAssembly |
| Build tooling | Vite, npm and the TypeScript compiler |

## Architecture

- `src/input/` normalizes mouse, touch, and hand tracking into a shared pointer and gesture API. Scenes consume the same grab and zoom signals regardless of input source.
- `src/scenes/` contains the React Three Fiber scenes, render setup, and quality controls. The camera model loads separately from the scene code.
- `src/graph/` manages node state, wiring, cycle prevention, and per-frame signal evaluation for the Nodes reactor.
- `src/ui/`, `src/state/`, and `src/i18n/` contain the controls, shared application state, and English, Ukrainian, and Russian translations.
- `scripts/` prepares the local MediaPipe runtime and installs the optional camera model.

## Production build

```sh
npm run typecheck
npm run build
npm run preview
```

Serve `dist/` with a static host. For a build with webcam support, run `npm run setup:camera` before `npm run build` and serve the result over HTTPS. The build includes the prepared WASM runtime and, when installed, the model. The front end requires no API keys or backend service.

## Credits

Handspace is a portfolio project by [Dmytro Zhuravlov](https://github.com/dmitriy-zhuravlev07). It uses [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) for hand tracking and Inter, Space Grotesk, and JetBrains Mono for typography.

## License

All rights reserved for the original Handspace materials. See [LICENSE](LICENSE) for details. Third-party components are governed by their respective licenses.
