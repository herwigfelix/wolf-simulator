// A rounded pad impact, snow compacting under load, and a softer scuff
// as the toes push off. Each render has a different grain pattern.
export const pawRate = 24000
export function snowStep(random = Math.random) {
  const out = new Float32Array(pawRate * 0.32)
  let thump = 0,
    bass = 0,
    pad = 0,
    snow = 0,
    powder = 0,
    grain = 0
  const weight = 0.82 + random() * 0.32
  for (let i = 0; i < out.length; i++) {
    const t = i / pawRate
    const n = random() * 2 - 1
    bass += 0.048 * (n - bass)
    pad += 0.048 * (bass - pad)
    thump += 0.032 * (pad - thump)
    snow += 0.23 * (n - snow)
    powder += 0.48 * (snow - powder)
    grain *= 0.977
    if (random() < 0.004) grain += random() * 0.8
    const load = (1 - Math.exp(-t * 85)) * Math.exp(-24 * t)
    const scuff = Math.exp(-((t - 0.11) ** 2) / 0.0018)
    out[i] =
      Math.min(1, t * 110, (0.32 - t) * 30) *
      Math.tanh(
        (3.9 * weight * thump + 1.2 * pad) * load +
          0.18 *
            Math.sin(2 * Math.PI * t * (76 * weight + 40 * Math.exp(-28 * t))) *
            load +
          (powder - pad) * (0.28 + grain) * (0.61 * load + 0.19 * scuff) +
          (snow - powder) * (0.09 + grain) * (0.24 * load + 0.11 * scuff),
      )
  }
  return out
}
