/**
 * English interface text. This object is the source of truth: every other locale
 * must provide the same shape (enforced by the `Messages` type).
 */
export const en = {
  brand: {
    sub: 'Gesture lab',
  },

  language: {
    label: 'Interface language',
    soon: 'Coming soon',
  },

  gfx: {
    label: 'Graphics quality',
    title: 'GFX',
    high: 'HI',
    low: 'LO',
    highName: 'High: full resolution, glass refraction, 24K particles',
    lowName: 'Low: lighter effects for smoother motion',
    suggestTitle: 'Frame rate is dropping',
    suggestText: 'Low graphics will run smoother.',
    switchLow: 'Use Low',
    keep: 'Keep',
  },

  tabs: {
    aria: 'Experiments',
    light: 'Light',
    field: 'Field',
    trace: 'Trace',
    orbit: 'Orbit',
    nodes: 'Nodes',
  },

  panel: {
    expand: 'Show settings',
    collapse: 'Hide settings',
    exp: (n: number) => `EXP ${String(n).padStart(2, '0')}`,
    ready: 'READY',
    active: 'ACTIVE',
    settings: (title: string) => `${title} settings`,
  },

  light: {
    desc: 'Grab anywhere and move: sideways orbits the light, up and down sets its height.',
    azimuth: 'AZIMUTH',
    elevation: 'ELEVATION',
    intensity: 'Intensity',
    color: 'Color',
    colors: { warm: 'Warm', white: 'White', cyan: 'Cyan', rose: 'Rose' },
    reset: 'Reset light',
    dialAria: (az: number, el: number) => `Azimuth ${az} degrees, elevation ${el} degrees`,
  },

  field: {
    desc: 'Sweep to push particles, hold still to drop a gravity node, release for a shockwave.',
    force: 'Force',
    attract: 'Attract',
    repel: 'Repel',
    swirl: 'Swirl',
    radius: 'Radius',
    effects: 'Effects',
    wake: 'Wake',
    shock: 'Shock',
    nodesToggle: 'Nodes',
    clearNodes: 'Clear nodes',
  },

  trace: {
    desc: 'Hold to start a line, move to draw, release to finish. Pick a color and an effect for the next stroke.',
    strokes: 'STROKES',
    color: 'Color',
    colors: {
      cyan: 'Cyan',
      violet: 'Violet',
      magenta: 'Magenta',
      amber: 'Amber',
      lime: 'Lime',
      white: 'White',
    },
    effect: 'Effect',
    effects: { glow: 'Glow', flow: 'Flow', fade: 'Fade' },
    effectDesc: {
      glow: 'A steady neon line.',
      flow: 'Energy runs along the stroke.',
      fade: 'Light painting: strokes dissolve after a few seconds.',
    },
    clear: 'Clear canvas',
  },

  orbit: {
    desc: 'Pick a body to fly to it, or explore the whole system. Two hands zoom; pull them together to back out.',
    bodiesLabel: 'Bodies',
    system: 'Solar system',
    systemView: 'Whole system',
    distance: 'Distance',
    time: 'Time',
    paused: 'Paused',
    radius: 'RADIUS',
    day: 'DAY',
    year: 'YEAR',
    au: 'FROM SUN',
    km: 'km',
    auUnit: 'AU',
    hours: 'h',
    days: 'd',
    years: 'y',
    bodies: {
      sun: { name: 'Sun', kind: 'Star' },
      mercury: { name: 'Mercury', kind: 'Rocky planet' },
      venus: { name: 'Venus', kind: 'Rocky planet' },
      earth: { name: 'Earth', kind: 'Rocky planet' },
      mars: { name: 'Mars', kind: 'Rocky planet' },
      jupiter: { name: 'Jupiter', kind: 'Gas giant' },
      saturn: { name: 'Saturn', kind: 'Gas giant' },
      uranus: { name: 'Uranus', kind: 'Ice giant' },
      neptune: { name: 'Neptune', kind: 'Ice giant' },
    },
  },

  nodes: {
    desc: 'Wire sources through modifiers into outputs. The outputs drive the particle reactor below the graph.',
    templates: 'Templates',
    templateNames: { heartbeat: 'Beat', handstorm: 'Storm', tide: 'Tide' },
    add: 'Add node',
    reset: 'Reset graph',
    nodes: 'NODES',
    links: 'LINKS',
    remove: 'Remove',
    confirmRemove: 'Confirm remove',
    settings: 'Node settings',
    reactor: 'REACTOR',
    force: 'FORCE',
    color: 'COLOR',
    off: 'OFF',
    groups: { source: 'SOURCE', modifier: 'MODIFIER', output: 'OUTPUT' },
    types: {
      noise: { name: 'Noise', kind: 'Random drift' },
      pulse: { name: 'Pulse', kind: 'Beat' },
      wave: { name: 'Wave', kind: 'Sine LFO' },
      gain: { name: 'Gain', kind: 'Multiply' },
      invert: { name: 'Invert', kind: '1 − x' },
      force: { name: 'Force', kind: 'Reactor shape' },
      color: { name: 'Color', kind: 'Reactor hue' },
    },
    params: { rate: 'Speed', bpm: 'Tempo', freq: 'Frequency', gain: 'Gain', mode: 'Mode', palette: 'Palette' },
    paramUnits: { rate: ' Hz', bpm: ' bpm', freq: ' Hz', gain: '×' } as Record<string, string>,
    modes: ['Attract', 'Repel', 'Swirl'],
    palettes: ['Aurora', 'Ember', 'Lime'],
  },

  hints: {
    light: [
      { key: 'Drag', text: 'move the light' },
      { key: '←→', text: 'angle' },
      { key: '↑↓', text: 'height' },
    ],
    field: [
      { key: 'Drag', text: 'force + wake' },
      { key: 'Hold', text: 'drop a node' },
      { key: 'Release', text: 'shockwave' },
    ],
    trace: [
      { key: 'Drag', text: 'draw' },
      { key: 'Release', text: 'finish stroke' },
      { key: 'C', text: 'clear' },
    ],
    nodes: [
      { key: 'Drag port', text: 'connect' },
      { key: 'Drag node', text: 'move' },
      { key: 'Click node', text: 'settings' },
      { key: 'Wheel', text: 'zoom' },
    ],
    orbit: [
      { key: 'Drag', text: 'rotate' },
      { key: 'Click', text: 'fly to a planet' },
      { key: 'Wheel', text: 'zoom' },
      { key: 'Esc', text: 'whole system' },
    ],
  },

  guide: {
    aria: 'Controls',
    popTitle: 'How to control',
    popSub: 'GESTURE GUIDE',
    close: 'Close',
    show: (section: string) => `Show ${section}`,
    hide: (section: string) => `Hide ${section}`,
    /** First dropdown: what the gestures do in the open scene. */
    sceneTitle: (scene: string) => `In ${scene}`,
    sceneSub: 'By hand or with the mouse',
    sceneSubTouch: 'By hand or by touch',
    /** Second dropdown: gestures that work everywhere. */
    basicsTitle: 'Basics',
    basicsSub: 'Works everywhere',
    scenes: {
      light: {
        drag: { title: 'Pinch + move', text: 'Orbit the light around the sculpture.', mouse: 'Drag', touch: 'Drag' },
        release: { title: 'Open fingers', text: 'The light stays where you let go.', mouse: 'Release', touch: 'Lift' },
      },
      field: {
        drag: { title: 'Pinch + sweep', text: 'Force follows you; fast sweeps leave a wake.', mouse: 'Drag', touch: 'Drag' },
        hold: { title: 'Pinch, hold still', text: 'Drops a gravity node. Tap it to remove.', mouse: 'Hold', touch: 'Hold' },
        release: { title: 'Open fingers', text: 'Releases a shockwave.', mouse: 'Release', touch: 'Lift' },
      },
      trace: {
        pinch: { title: 'Pinch', text: 'Pen down, a stroke starts.', mouse: 'Press', touch: 'Touch' },
        drag: { title: 'Move pinched', text: 'Draw in the air.', mouse: 'Drag', touch: 'Drag' },
        release: { title: 'Open fingers', text: 'Pen up, stroke done.', mouse: 'Release', touch: 'Lift' },
      },
      nodes: {
        wire: { title: 'Pinch a port, pull', text: 'Release on another port to connect; pull a wire off to cut it.', mouse: 'Drag', touch: 'Drag' },
        drag: { title: 'Pinch a node, move', text: 'Move it; pinch empty space to pan.', mouse: 'Drag', touch: 'Drag' },
        tap: { title: 'Thumb to middle finger', text: 'Over a node: opens its settings. Or pinch the tab under the card.', mouse: 'Click', touch: 'Tap' },
        zoom2: { title: 'Pinch with both hands', text: 'Spread to zoom in, together to zoom out.', mouse: 'Wheel', touch: 'Pinch' },
      },
      orbit: {
        drag: { title: 'Pinch + move', text: 'Rotate around the system or a planet.', mouse: 'Drag', touch: 'Drag' },
        tap: { title: 'Quick pinch on a planet', text: 'Fly to it and orbit it.', mouse: 'Click', touch: 'Tap' },
        zoom2: { title: 'Pinch with both hands', text: 'Spread to zoom in, pull together to zoom out or leave.', mouse: 'Wheel', touch: 'Pinch' },
      },
    },
    common: {
      point: { title: 'Cursor', text: 'Sits between thumb and index finger.', mouse: 'Move', touch: '' },
      press: { title: 'Pinch a control', text: 'Press buttons, drag sliders.', mouse: 'Click', touch: 'Tap' },
      lost: { title: 'Out of frame', text: 'Stops the action. Open, then pinch.', mouse: '', touch: '' },
    },
  },

  camera: {
    aria: 'Camera',
    on: 'CAMERA ON',
    blocked: 'BLOCKED',
    missing: 'NO CAMERA',
    mouseMode: 'MOUSE MODE',
    emptyOff: 'Enable the camera to steer the scenes with your hand.',
    emptyBlocked: 'Camera is off. Every scene works with the mouse.',
    enable: 'Enable camera',
    waiting: 'Waiting…',
    retry: 'Try camera again',
    turnOff: 'Turn camera off',
    toastUnsupported: 'This browser cannot access a camera here. Everything still works with the mouse.',
    toastDenied: 'Camera access was declined. Every scene still works with the mouse.',
    toastMissing: 'No camera found. Every scene still works with the mouse.',
    toastEnded: 'The camera disconnected. You can try reconnecting it or continue with the mouse.',
    toastTracking: 'Hand tracking could not start. The scenes still work with the mouse.',
    loading: 'LOADING MODEL',
    hand: 'HAND',
    pinch: 'PINCH',
    noHand: 'NO HAND',
    trackingOff: 'TRACKING OFF',
    showHand: 'Raise a hand into the frame',
  },

  cursor: {
    openFingers: 'Open fingers',
  },

  stage: {
    contextLost: 'The graphics connection was interrupted. Reload the page if the scene does not recover.',
    noWebgl:
      'This browser could not start WebGL, so the 3D scenes are unavailable. Try a recent Chrome, Edge or Firefox with hardware acceleration turned on.',
  },

  onboarding: {
    aria: 'How Handspace works',
    help: 'How it works',
    skip: 'Skip',
    back: 'Back',
    next: 'Next',
    start: 'Start exploring',
    step: (i: number, n: number) => `${String(i).padStart(2, '0')} / ${String(n).padStart(2, '0')}`,
    welcome: {
      title: 'Welcome to Handspace',
      text: 'Five small scenes you play with your hand, tracked through the webcam. No camera? The mouse or your finger does everything too.',
      hand: 'HAND',
      mouse: 'MOUSE',
      touch: 'TOUCH',
    },
    pinch: {
      title: 'Pinch to act',
      text: 'The cursor sits between your thumb and index finger. Pinch to grab, drag or press; open your fingers to let go.',
      open: 'OPEN · MOVE',
      closed: 'PINCH · GRAB',
    },
    touch: {
      title: 'Drag and pinch',
      text: 'Drag with one finger to play with a scene. Pinch with two fingers to zoom in Orbit and Nodes.',
      one: 'ONE FINGER · DRAG',
      two: 'TWO FINGERS · ZOOM',
    },
    layout: {
      title: 'Where things are',
      text: 'Scenes are tabs at the top. Each has its own settings on the right, and a cheat sheet for its gestures sits above the camera on the left.',
      textPhone: 'Scenes are tabs at the top. The “?” lists the gestures, the round button turns on the camera, and the sheet below holds settings.',
      tabs: 'SCENES',
      guide: 'GESTURES',
      camera: 'CAMERA',
      settings: 'SETTINGS',
    },
    privacy: {
      title: 'Your camera stays yours',
      text: 'Hand tracking runs entirely in this browser. Nothing is recorded or sent anywhere, and you can turn the camera off at any time.',
      camera: 'CAMERA',
      local: 'THIS BROWSER',
      cloud: 'NO UPLOAD',
    },
    chipTitle: 'How Handspace works',
    chipSub: 'A 4-step tour',
  },

  telemetry: {
    input: 'INPUT',
    state: 'STATE',
    fps: 'FPS',
    source: { mouse: 'MOUSE', hand: 'HAND' },
    phase: { idle: 'IDLE', hover: 'HOVER', grab: 'GRAB' },
  },
}

/** Shape every locale has to match. */
export type Messages = typeof en
