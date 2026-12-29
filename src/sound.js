import { strideAt } from './wildlife/wolf-gait.js'
import { snowStep, pawRate } from './paws.js'
import { cueStart, cueLength } from './romance.js'
let ac, master, buffer
/** The shared audio context. Call from a click or key press first. */
export function audio() {
  if (!ac) open()
  return ac
}
const clips = new Map()
/** Fetches and decodes a recording once. Resolves to null if it is missing. */
export function clip(name) {
  if (!clips.has(name))
    clips.set(
      name,
      fetch('/audio/' + name + '.mp3')
        .then((r) => {
          if (!r.ok) throw new Error(r.status + ' for ' + name)
          return r.arrayBuffer()
        })
        .then((data) => audio().decodeAudioData(data))
        .catch((e) => {
          console.warn('Sound unavailable:', name, e)
          clips.delete(name)
          return null
        }),
    )
  return clips.get(name)
}
function noise(hz, duration, volume, delay = 0, pan = 0) {
  if (!ac) return
  const src = ac.createBufferSource(),
    filter = ac.createBiquadFilter(),
    gain = ac.createGain()
  src.buffer = buffer
  src.loop = true
  filter.frequency.value = hz
  const t = ac.currentTime + delay
  gain.gain.setValueAtTime(0.001, t)
  gain.gain.linearRampToValueAtTime(volume, t + 0.015)
  if (duration) {
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration)
  }
  const stereo = ac.createStereoPanner()
  stereo.pan.value = pan
  src.connect(filter).connect(gain).connect(stereo).connect(master)
  src.start(t, Math.random() * 2)
  if (duration) src.stop(t + duration)
  return filter
}
function open() {
  ac = new AudioContext()
  master = ac.createGain()
  // Silent until a screen asks for sound.
  master.gain.value = 0
  master.connect(ac.destination)
  buffer = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const wind = noise(360, 0, 0.22),
    osc = ac.createOscillator(),
    strength = ac.createGain()
  osc.frequency.value = 0.095
  strength.gain.value = 155
  osc.connect(strength).connect(wind.frequency)
  osc.start()
}
export function volume(level) {
  audio().resume()
  master.gain.setTargetAtTime(level, ac.currentTime, 0.035)
}
const steps = []
let lastStep = -1
// Pace the contacts from actual ground covered. Running against a tree
// should not keep producing a full-speed gallop.
let walker, lastX, lastZ, contactPhase
export function footfall(game) {
  const w = game.wolf
  if (walker !== w) {
    walker = w
    contactPhase = 0.2
    lastX = w.x
    lastZ = w.z
  }
  const distance = Math.hypot(w.x - lastX, w.z - lastZ)
  lastX = w.x
  lastZ = w.z
  if (
    !ac ||
    !game.speed ||
    !distance ||
    distance > 2 ||
    game.lift ||
    game.hidden ||
    game.courtship
  )
    return
  const stride = game.human ? (2 * Math.PI) / 1.36 : strideAt(game.speed)
  const previous = Math.floor(contactPhase)
  contactPhase += (2 * distance) / stride
  if (previous === Math.floor(contactPhase)) return
  if (!steps.length)
    for (let i = 0; i < 8; i++) {
      const samples = snowStep()
      const take = ac.createBuffer(1, samples.length, pawRate)
      take.copyToChannel(samples, 0)
      steps.push(take)
    }
  const right = Math.floor(contactPhase) % 2
  function pad(delay, weight, side) {
    lastStep =
      (lastStep + 1 + Math.floor(Math.random() * (steps.length - 1))) %
      steps.length
    const src = ac.createBufferSource(),
      level = ac.createGain(),
      pan = ac.createStereoPanner()
    src.buffer = steps[lastStep]
    src.playbackRate.value =
      (game.human ? 0.82 : 1) * (0.88 + Math.random() * 0.22)
    level.gain.value =
      weight *
      (game.stalk ? 0.16 : game.sprint ? 0.55 : 0.37) *
      (0.85 + Math.random() * 0.25)
    pan.pan.value = side
    src.connect(level).connect(pan).connect(master)
    src.start(ac.currentTime + delay)
  }
  const side = right ? 0.15 : -0.15
  const delay = game.sprint && !game.human && right ? 0.019 : 0
  pad(delay, right && game.limp ? 0.56 : right ? 0.78 : 1, side)
  if (!game.human)
    pad(
      delay +
        (game.sprint ? 0.035 : game.stalk ? 0.126 : 0.014) +
        Math.random() * 0.012,
      0.53,
      -side,
    )
}
export function sound(event) {
  if (event === 'fin') {
    noise(360, 0.75, 1.3)
    noise(3700, 0.47, 0.32, 0.12)
  }
  if (event === 'whiskey') {
    for (let i = 0; i < 3; i++) noise(530 + i * 70, 0.2, 0.55, 0.16 * i)
  }

  if (event === 'howl' || event === 'transform') howl()
  if (event === 'ufo') {
    const sweep = noise(140, 2.8, 1.3)
    if (sweep) {
      sweep.Q.value = 9
      sweep.frequency.exponentialRampToValueAtTime(1150, ac.currentTime + 2.75)
    }
  }
  if (event === 'growl') {
    for (let i = 0; i < 7; i++)
      noise(230 + 50 * Math.sin(i * 0.8), 0.19, 0.8, i * 0.072)
  }
  if (event.type === 'shot') {
    noise(4900, 0.39, 1.9, 0, event.pan)
    noise(370, 1.5, 2.1, 0, event.pan)
    noise(820, 1, 0.31, 0.21)
  }
  if (event.type === 'rustle') {
    noise(1800, 0.31, 0.17, 0, event.pan)
    noise(2100, 0.22, 0.12, 0.17, event.pan)
  }
  if (event === 'bite' || event === 'feed') {
    noise(540, 0.35, 0.95)
    noise(2100, 0.14, 0.4, 0.1)
  }
  if (event === 'impact') {
    noise(190, 0.27, 1.7)
    noise(850, 0.13, 0.48, 0.05)
  }
  if (event === 'step') {
    noise(340, 0.2, 0.49)
    noise(3600, 0.18, 0.088, 0.024)
  }
  if (event === 'scent' || event === 'bone') {
    noise(1400, 0.36, 0.21)
    noise(1950, 0.26, 0.18, 0.23)
  }
}
let cue, playing
export const loadCue = () => clip('courtship').then((b) => (cue = b))
function stopCue() {
  playing?.stop()
  playing = null
}
function score(scene) {
  if (!ac) return
  if (!scene || scene.pups) {
    if (playing) stopCue()
    return
  }
  const offset = scene.time - cueStart
  if (offset < 0 || playing) return
  if (!cue) return void loadCue()
  if (offset >= cueLength) return
  playing = ac.createBufferSource()
  playing.buffer = cue
  playing.connect(master)
  playing.start(0, offset, cueLength - offset)
}
let teller,
  telling = 0
/** Reads one line of the story, or falls silent without a number. */
export async function narrate(line) {
  const turn = ++telling
  teller?.stop()
  teller = null
  if (!line || !ac) return
  const take = await clip('story/' + line)
  // The film may have moved on while the first take was loading.
  if (!take || turn !== telling) return
  const gain = ac.createGain()
  gain.gain.value = 1.5
  teller = ac.createBufferSource()
  teller.buffer = take
  teller.connect(gain).connect(master)
  teller.start()
}
export function quiet() {
  stopCue()
  if (ac) master.gain.setTargetAtTime(0, ac.currentTime, 0.045)
}
export function pulse(game, dt) {
  score(game.courtship)
  if (game.courtship) return
  const crossing = (hz) =>
    Math.floor(game.time * hz) !== Math.floor((game.time - dt) * hz)
  if (game.dig && crossing(5)) noise(1600, 0.26, 0.31)
  if (game.heli && crossing(9)) noise(149, 0.11, game.hidden ? 0.14 : 0.66)
  if (game.ufo && crossing(3)) {
    const hum = noise(
      510 + 80 * Math.sin(game.time * 5),
      0.52,
      game.hidden ? 0.03 : 0.12,
    )
    if (hum) hum.Q.value = 11
  }
  if (game.storm && crossing(2)) {
    const wet = game.weather === 'Rain'
    noise(
      wet ? 5200 : 520,
      0.92,
      game.storm * (game.hidden ? 0.028 : wet ? 0.117 : 0.54) + 0.002,
    )
  }
  if (game.atCamp && crossing(11))
    noise(1500 + Math.random() * 2300, 0.08, 0.07 * Math.random() + 0.01)
  // Short, irregular splashes stop as soon as marking is interrupted.
  if (
    game.markProgress > 0.22 &&
    game.markProgress < 0.96 &&
    Math.floor(game.time * 19) !== Math.floor((game.time - dt) * 19)
  ) {
    noise(1200 + Math.random() * 1900, 0.18, 0.085 + Math.random() * 0.08)
  }
  const beat = game.wolf.hp < 40 ? 0.72 : 1.2
  if (
    game.wolf.hp < 40 &&
    Math.floor(game.time / beat) !== Math.floor((game.time - dt) / beat)
  ) {
    noise(95, 0.26, 1.45)
    noise(110, 0.2, 1, 0.15)
  }
  if (
    game.wolf.energy < 34 &&
    Math.floor(game.time / 0.68) !== Math.floor((game.time - dt) / 0.68)
  ) {
    noise(1100, 0.47, 0.15)
    noise(570, 0.42, 0.31, 0.04)
  }
}

// A breathy vocal fold sweep with a quiet, delayed reflection off the ridge.
function howl() {
  if (!ac) return
  const shape = Float32Array.from({ length: 180 }, (_, i) => {
    const t = i / 179
    return (
      276 +
      182 * (1 - Math.exp(-17 * t)) -
      91 * t ** 2 +
      4 * Math.sin(34 * t) +
      1.6 * Math.sin(82 * t)
    )
  })
  for (const echo of [false, true]) {
    const start = ac.currentTime + (echo ? 0.37 : 0),
      gain = ac.createGain()
    const osc = ac.createOscillator()
    const harmonics = Float32Array.from([
      0, 1, 0.26, 0.11, 0.05, 0.03, 0.015, 0.02,
    ])
    osc.setPeriodicWave(
      ac.createPeriodicWave(new Float32Array(harmonics.length), harmonics),
    )
    osc.frequency.setValueCurveAtTime(shape, start, 1.92)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(echo ? 0.027 : 0.14, start + 0.27)
    gain.gain.linearRampToValueAtTime(echo ? 0.018 : 0.088, start + 1.28)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.94)
    osc.connect(gain).connect(master)
    osc.start(start)
    osc.stop(start + 2)
  }
  noise(880, 1.7, 0.18)
}
