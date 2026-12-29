// Two bars of original 100 bpm lounge funk. Render once, then seek into
// the same take when the player resumes a paused scene.
export const cueStart = 1.8
export const beat = 0.6
export function renderRomance(rate) {
  const { sin, exp, PI, min } = Math
  const mix = new Float32Array(Math.round(8 * beat * rate))
  const tau = 2 * PI
  let seed = 417
  function note(start, length, key, gain, voice) {
    const from = Math.round(start * beat * rate)
    const n = min(mix.length - from, Math.round(length * beat * rate))
    const omega = tau * 440 * 2 ** ((key - 69) / 12)
    for (let i = 0; i < n; i++) {
      const t = i / rate
      const fade = min(1, t * 420, ((n - i) / rate) * 28)
      mix[from + i] += gain * fade * voice(omega * t, t)
    }
  }
  // Rounded finger bass, with short octave pickups.
  for (const [at, key, len] of [
    [0, 33, 0.83],
    [0.88, 45, 0.22],
    [1.5, 40, 0.4],
    [2, 43, 0.48],
    [2.75, 40, 0.2],
    [3.3, 36, 0.42],
    [3.8, 37, 0.17],
    [4, 38, 0.83],
    [5.25, 45, 0.22],
    [5.55, 48, 0.37],
    [6, 40, 0.6],
    [6.8, 32, 0.2],
    [7, 33, 0.94],
  ]) {
    note(
      at,
      len,
      key,
      0.31,
      (p, t) => exp(-2 * t) * (sin(p) + 0.35 * sin(2 * p) + 0.16 * sin(3 * p)),
    )
  }
  // Wah guitar. A decaying phase modulation sweeps each chord shut.
  for (const at of [0.48, 1.32, 1.8, 2.53, 3.48, 4.5, 5.32, 5.8, 6.51, 7]) {
    const chord =
      at < 4 || at === 7
        ? [55, 60, 64, 71]
        : at < 6
          ? [54, 60, 64, 69]
          : [56, 62, 65, 72]
    chord.forEach((key, i) =>
      note(
        at + i * 0.009,
        at === 7 ? 0.85 : 0.33,
        key,
        0.054,
        (p, t) => exp(-8 * t) * sin(p + 2.9 * exp(-22 * t) * sin(2 * p)),
      ),
    )
  }
  // Bent, breathy lead with a deliberately exaggerated vibrato.
  for (const [at, key, len, bend] of [
    [0.02, 69, 1.23, -0.23],
    [1.42, 67, 0.32, 0.07],
    [1.8, 64, 1.24, 0.17],
    [3.23, 60, 0.25, -0.11],
    [3.53, 64, 0.36, 0],
    [4, 71, 0.76, -0.15],
    [4.87, 69, 0.39, 0.06],
    [5.47, 66, 0.45, -0.12],
    [6, 68, 0.85, -0.1],
    [7, 69, 1, -0.18],
  ]) {
    note(at, len, key, 0.138, (p, t) => {
      const x =
        p * (1 + bend * exp(-17 * t)) + 0.66 * sin(34 * t) * min(1, 5 * t)
      return (
        min(1, 28 * t) *
        (0.82 + 0.18 * sin(t * 29)) *
        (sin(x) + 0.44 * sin(x * 2) + 0.24 * sin(x * 3) + 0.14 * sin(x * 4))
      )
    })
  }
  const hiss = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1
  for (const at of [0, 1.78, 2.54, 4, 5.78, 6, 7])
    note(
      at,
      0.44,
      35,
      0.36,
      (p, t) => exp(-15 * t) * sin(p + 10 * (1 - exp(-50 * t))),
    )
  for (const at of [1, 3, 5, 7])
    note(at, 0.33, 51, 0.15, (p, t) => exp(-19 * t) * (sin(p) + hiss()))
  let prev = 0
  for (let i = 0; i < 16; i++)
    note(i * 0.5 + (i % 2) * 0.045, 0.19, 0, i % 2 ? 0.076 : 0.045, (_, t) => {
      const next = hiss(),
        sample = next - prev
      prev = next
      return sample * exp(-40 * t)
    })
  // Short slapback and a soft release under the fade to black.
  const delay = Math.round(0.127 * rate)
  for (let i = 0; i < mix.length; i++) {
    mix[i] =
      Math.tanh(mix[i] + (i >= delay ? 0.15 * mix[i - delay] : 0)) *
      min(1, (mix.length - i) / (0.25 * rate))
  }
  return mix
}
