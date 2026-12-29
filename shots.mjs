import { disablePointerLock } from './headless.mjs'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
await mkdir('/tmp/frost-revision', { recursive: true })
const browser = await chromium.launch({
  headless: true,
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await disablePointerLock(p)
  p.on('pageerror', console.error)
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type()))
      console.log(m.text().slice(0, 1500))
  })
  await p.goto(process.env.URL || 'http://127.0.0.1:5187/')
  await p.waitForSelector('#start svg')
  const shot = async (name) => {
    await p.waitForTimeout(430)
    await p.screenshot({
      path:
        '/tmp/frost-revision/' +
        (process.argv[2] || 'before') +
        '-' +
        name +
        '.jpg',
      quality: 93,
    })
    console.log(name)
  }
  await shot('menu')
  await p.evaluate(async () => {
    const { Hunt } = await import(
      performance
        .getEntriesByType('resource')
        .find((e) => e.name.includes('/src/sim.js')).name
    )
    const tick = Hunt.prototype.tick
    Hunt.prototype.tick = function (...args) {
      window.sim = this
      if (!window.freeze) tick.apply(this, args)
    }
  })
  await p.click('#start')
  await p.click('#intro-skip')
  await p.waitForFunction(() => window.sim?.time > 0.4)
  await p.evaluate(() => {
    window.freeze = true
  })
  await shot('start')
  await p.evaluate(() => {
    Object.assign(sim.actors[0], { x: 0.35, z: -3.4, yaw: -1.89 })
  })
  await shot('stag')
  await p.evaluate(() => {
    Object.assign(sim.actors[0], { x: 4, z: -7 })
    Object.assign(sim.actors[1], { x: -0.52, z: -2.2, yaw: 2.1 })
    Object.assign(sim.actors[3], { x: 0.52, z: -4.4, yaw: 3.3 })
    sim.wolf.pitch = -0.08
  })
  await shot('hunt')
  await p.evaluate(() => {
    sim.wolf.yaw = 2.57
    sim.wolf.pitch = 0.02
  })
  await shot('woods')
  await p.evaluate(() => {
    sim.wolf.yaw = -1.2
    sim.wolf.pitch = -0.13
    sim.scent = true
    sim.tracks = Array.from({ length: 16 }, (_, i) => ({
      x: -i * 0.89,
      z: -i * 0.36,
      yaw: -1.24,
      time: sim.time - i / 15,
    }))
  })
  await shot('scent')
} finally {
  await browser.close()
}
