import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Hunt, terrain, seedRandom, direction, angle } from './src/sim.js'
function arena() {
  const g = new Hunt([], seedRandom(182))
  g.actors = []
  return g
}
function advance(g, seconds, input = {}) {
  for (let i = 0; i < seconds * 60; i++)
    g.tick(1 / 60, { x: 0, z: 0, ...input })
}
test('sprinting consumes stamina, forces rest and then recovers', () => {
  const g = arena()
  advance(g, 8, { run: true, z: 1 })
  assert.ok(g.exhausted && !g.sprint)
  advance(g, 4)
  assert.ok(g.wolf.energy > 25 && !g.exhausted)
})
test('tree stops movement and prevents bites through it', () => {
  const g = arena()
  g.spawn('Doe', 0, -2, 0)
  g.objects.push({ x: 0, z: -1, r: 0.3, h: 12 })
  g.attack()
  assert.equal(g.actors[0].hp, 1)
  advance(g, 2, { z: 1 })
  assert.ok(g.wolf.z > -0.5)
})
test('hunter needs sustained sight, cover interrupts aim, staying exposed ends hunt', () => {
  const g = arena()
  g.spawn('Hunter', 0, -12, Math.PI)
  advance(g, 1)
  assert.ok(g.danger)
  assert.equal(g.wolf.hp, 100)
  g.objects.push({ x: 0, z: -6, r: 2, h: 12 })
  advance(g, 1.1)
  assert.equal(g.wolf.hp, 100)
  assert.ok(!g.danger)
  g.objects = []
  advance(g, 22)
  assert.equal(g.wolf.hp, 0)
  assert.equal(g.end, 'Taken down')
})
test('stag needs two bites with cooldown, then feeding counts only once', () => {
  const g = arena()
  g.spawn('Stag', 0, -1, 0)
  g.attack()
  g.attack()
  assert.equal(g.actors[0].hp, 1)
  advance(g, 0.47, { z: 1 })
  g.wolf.yaw = direction(g.wolf, g.actors[0])
  g.attack()
  assert.equal(g.actors[0].dead, true)
  advance(g, 0.5)
  g.attack()
  advance(g, 0.5)
  g.attack()
  advance(g, 3.1, { feed: true })
  assert.equal(g.count, 1)
  assert.ok(g.wolf.food > 99)
})
test('individual prey flee a noisy approach before a stalking one', () => {
  const g = arena()
  g.spawn('Hare', 0, -7, Math.PI)
  advance(g, 0.25, { stalk: true })
  assert.equal(g.actors[0].panic, 0)
  advance(g, 0.25, { run: true, z: 1 })
  assert.ok(g.actors[0].panic > 0)
})
test('three meals on the real map keep the run going', () => {
  const g = new Hunt(terrain(), seedRandom(1)),
    p = g.wolf
  const distance = (a) => Math.hypot(p.x - a.x, p.z - a.z)
  let t = g.actors[0]
  for (let i = 0; i < 60 * 90 && !g.end && g.count < 3; i++) {
    if (t.eaten || distance(t) > 45)
      t = g.actors
        .filter((a) => !a.hunter && !a.eaten)
        .sort((a, b) => distance(a) - distance(b))[0]
    const d = distance(t)
    p.yaw += Math.max(-0.06, Math.min(0.06, angle(direction(p, t) - p.yaw)))
    if (g.target()) g.attack()
    advance(g, 1 / 60, {
      feed: true,
      z: d > 1.6 ? 1 : 0,
      run: d < 25,
      stalk: d > 12 && d < 16,
    })
  }
  assert.ok(!g.end)
  assert.equal(g.count, 3)
})
test('a ridge blocks sight across an otherwise empty clearing', () => {
  const g = arena()
  g.wolf.x = 7
  g.wolf.z = 94
  assert.equal(g.clear({ x: 7, z: 69, hunter: true }, g.wolf), false)
  assert.equal(g.clear({ x: 7, z: 91, hunter: true }, g.wolf), true)
})
test('a feeding attempt resets when the wolf moves or releases bite', () => {
  const g = arena()
  g.spawn('Doe', 0, -1, 0)
  g.attack()
  advance(g, 2, { feed: true })
  assert.ok(g.feed > 1)
  advance(g, 0.1, { x: 1, feed: true })
  assert.equal(g.feed, 0)
  advance(g, 2, { feed: true })
  advance(g, 0.1)
  assert.equal(g.feed, 0)
  assert.equal(g.count, 0)
})
test('hunter patrols are independent of unseen player positions', () => {
  const a = arena(),
    b = arena()
  a.spawn('Hunter', 0, -44, Math.PI)
  b.spawn('Hunter', 0, -44, Math.PI)
  b.wolf.x = 43
  advance(a, 7)
  advance(b, 7)
  for (const key of ['x', 'z', 'yaw', 'alert', 'search', 'patrol'])
    assert.deepEqual(a.actors[0][key], b.actors[0][key])
})
test('an evasive wolf can escape a shot and reloading resets aim', () => {
  const g = arena()
  g.spawn('Hunter', 0, -12, Math.PI)
  g.random = () => 0.9
  g.actors[0].alert = 0.999
  advance(g, 0.05, { run: true, x: 1 })
  assert.equal(g.shots[0].hit, false)
  assert.equal(g.wolf.hp, 100)
  assert.ok(g.actors[0].reload > 0)
  assert.equal(g.actors[0].alert, 0)
})
test('a sprint lunge connects before it can pass a close deer', () => {
  const g = arena()
  g.spawn('Stag', 0.53, -0.69, Math.PI)
  g.sprint = true
  g.attack()
  assert.equal(g.actors[0].hp, 1)
  assert.ok(g.wolf.z > g.actors[0].z)
  advance(g, 0.5, { feed: true, run: true, z: 1 })
  assert.equal(g.actors[0].dead, true)
  assert.ok(g.wolf.z > g.actors[0].z)
})
test('early bite connects as a running wolf enters range', () => {
  const g = arena()
  g.spawn('Doe', 0, -4.42, 0)
  g.actors[0].stun = 1
  g.sprint = true
  g.attack()
  assert.ok(!g.actors[0].dead)
  advance(g, 0.22, { run: true, z: 1 })
  assert.ok(g.actors[0].dead)
})
test('chase assist catches the opening stag while sprint and bite are held', () => {
  const g = new Hunt(terrain(), seedRandom(10))
  advance(g, 4, { run: true, z: 1, feed: true })
  assert.equal(g.actors[0].dead, true)
  assert.ok(g.wolf.energy > 0)
})
test('the opening chase usually allows time for a first meal on the real map', () => {
  const map = terrain()
  let fed = 0
  for (let i = 1; i <= 20; i++) {
    const g = new Hunt(map, seedRandom(i))
    advance(g, 7, { feed: true, run: true, z: 1 })
    if (g.count) fed++
  }
  assert.ok(fed >= 16, 'first meals completed out of 20 runs = ' + fed)
})
test('deer bodies stop a full-speed charge without an attack', () => {
  const g = arena()
  g.spawn('Doe', 0, -4, 0)
  g.actors[0].stun = 2
  advance(g, 1, { run: true, z: 1 })
  assert.ok(g.wolf.z > -3.1 && g.wolf.z < -2.8)
  assert.ok(!g.actors[0].dead)
})
test('a wolf can interrupt an aiming hunter and take them down without feeding', () => {
  const g = arena()
  g.spawn('Hunter', 0, -2, Math.PI)
  const hunter = g.actors[0]
  hunter.alert = 0.999
  g.danger = hunter
  g.attack()
  assert.equal(hunter.hp, 1)
  assert.equal(g.danger, null)
  advance(g, 0.5, { feed: true })
  assert.ok(hunter.dead)
  assert.equal(g.takedowns, 1)
  assert.equal(g.target(), undefined)
  advance(g, 12, { feed: true })
  assert.equal(g.count, 0)
  assert.equal(g.wolf.hp, 100)
  assert.equal(g.danger, null)
  assert.ok(!g.events.some((e) => e.type === 'shot'))
})
test('holding bite does not attack hunters behind cover', () => {
  const g = arena()
  g.spawn('Hunter', 0, -2, Math.PI)
  g.objects.push({ x: 0, z: -1, r: 0.43, h: 10 })
  g.sprint = true
  g.attack()
  advance(g, 0.6, { run: true, z: 1, feed: true })
  assert.equal(g.actors[0].hp, 2)
})
test('the player can disable assisted steering and strafe out of it', () => {
  for (const input of [
    { assist: false, x: 0 },
    { assist: true, x: 0.8 },
  ]) {
    const g = arena()
    g.spawn('Doe', 2, -9, 0)
    advance(g, 0.22, { feed: true, run: true, z: 1, ...input })
    assert.equal(g.wolf.yaw, 0)
  }
})
test('held bite catches deer facing different directions in a clearing', () => {
  for (const kind of ['Stag', 'Doe']) {
    for (let i = 0; i < 12; i++) {
      const g = arena()
      g.spawn(kind, 0, -12, (i / 12) * 2 * Math.PI)
      advance(g, 4.5, { feed: true, run: true, z: 1 })
      assert.ok(g.actors[0].dead, kind + ' at ' + 30 * i + ' degrees')
    }
  }
})
test('continuing to hold forward and bite through a takedown stops at the meal', () => {
  const g = arena()
  g.spawn('Stag', 0, -12, 0)
  advance(g, 5, { feed: true, run: true, z: 1 })
  assert.ok(g.actors[0].dead && g.feed > 0)
  assert.ok(Math.hypot(g.wolf.x - g.actors[0].x, g.wolf.z - g.actors[0].z) < 2)
  advance(g, 2, { feed: true, run: true, z: 1 })
  assert.equal(g.count, 1)
})

test('a fallen hunter can be marked once without counting as food', () => {
  const g = arena()
  g.spawn('Hunter', 0, -1.7, Math.PI)
  const hunter = g.actors[0]
  advance(g, 0.95, { feed: true })
  assert.equal(g.markSpot, hunter)
  assert.match(g.hint(), /Hold M/)
  assert.match(g.hint(true), /drop/)
  advance(g, 1, { mark: true })
  assert.ok(g.markProgress > 0.5 && g.markProgress < 1)
  advance(g, 1, { mark: true })
  assert.equal(hunter.marked, true)
  assert.equal(g.hint(), 'Territory marked')
  advance(g, 4, { mark: true })
  assert.equal(g.marks, 1)
  assert.equal(g.takedowns, 1)
  assert.equal(g.count, 0)
  assert.equal(g.markSpot, null)
})
test('marking requires a nearby, unobstructed downed hunter', () => {
  const g = arena()
  g.spawn('Hunter', 0, -1.7, 0)
  g.spawn('Doe', 0, -1, 0)
  g.actors[1].dead = true
  g.actors[1].fall = 1
  advance(g, 0.1, { mark: true })
  assert.equal(g.markSpot, null)
  const hunter = g.actors[0]
  Object.assign(hunter, { dead: true, fall: 0 })
  advance(g, 0.1, { mark: true })
  assert.equal(g.markSpot, null)
  g.objects.push({ x: 0, z: -0.8, r: 0.34, h: 8 })
  advance(g, 2, { mark: true })
  assert.equal(g.markSpot, null)
  g.objects = []
  g.wolf.x = 3
  advance(g, 2, { mark: true })
  assert.equal(g.markSpot, null)
  assert.equal(g.marks, 0)
})
test('releasing, moving, injury or switching bodies interrupts a mark', () => {
  const g = arena()
  for (const x of [-1, 1.4]) {
    g.spawn('Hunter', x, -0.7, Math.PI)
    Object.assign(g.actors.at(-1), { dead: true, fall: 1 })
  }
  for (const input of [{}, { x: 1, mark: true }, { feed: true, mark: true }]) {
    advance(g, 0.6, { mark: true })
    assert.ok(g.markProgress > 0)
    advance(g, 0.05, input)
    assert.equal(g.markProgress, 0)
  }
  advance(g, 1, { mark: true })
  g.hurt = 0.2
  advance(g, 0.1, { mark: true })
  assert.equal(g.markProgress, 0)
  g.wolf.x = -1
  advance(g, 1.4, { mark: true })
  g.wolf.x = 1
  advance(g, 0.8, { mark: true })
  assert.equal(g.marks, 0)
  advance(g, 1.1, { mark: true })
  assert.ok(g.actors[1].marked && !g.actors[0].marked)
})
