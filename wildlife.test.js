import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bear, bearBones } from './src/wildlife/bear.js'
import { deer, deerBones } from './src/wildlife/deer.js'
import { hare, hareBones } from './src/wildlife/hare.js'
import { hunter, hunterBones } from './src/wildlife/hunter.js'

for (const [kind, make, bones] of [
  ['stag', (d) => deer(true, d), deerBones],
  ['doe', (d) => deer(false, d), deerBones],
  ['hare', hare, hareBones],
  ['hunter', hunter, hunterBones],
  ['human', (d) => hunter(d, true), hunterBones],
  ['bear', bear, bearBones],
]) {
  test(
    kind +
      ' meshes have finite geometry and normalized skin weights at both detail levels',
    () => {
      for (const detailed of [false, true]) {
        const body = make(detailed)
        const geo = body.geometry()
        const { position, skinIndex, skinWeight } = geo.attributes
        for (const attr of Object.values(geo.attributes)) {
          assert.equal(attr.count, position.count)
          assert.ok(attr.array.every(Number.isFinite))
        }
        assert.ok(geo.index.array.every((i) => i < position.count))
        assert.ok(skinIndex.array.every((i) => i < bones.length))
        for (let i = 0; i < skinWeight.array.length; i += 4) {
          const w = skinWeight.array
          assert.ok(
            Math.abs(w[i] + w[i + 1] + w[i + 2] + w[i + 3] - 1) < 0.0001,
          )
        }
        geo.computeBoundingBox()
        assert.ok(geo.boundingBox.min.y > -0.15 && geo.boundingBox.min.y < 0.15)
        geo.dispose()
      }
    },
  )
}

test('hunter drops to the snow after a takedown and stays down', async () => {
  const { Hunt, height } = await import('./src/sim.js')
  const { animal } = await import('./src/animals.js')
  const hunt = new Hunt([])
  const hunter = hunt.actors.find((a) => a.hunter)
  Object.assign(hunter, { x: 0, z: -1, yaw: Math.PI, alert: 0.75 })
  hunt.actors = [hunter]
  const model = animal(hunter)
  let head
  model.traverse((o) => {
    if (o.isSkinnedMesh)
      head = o.skeleton.bones[hunterBones.findIndex((b) => b.name === 'head')]
  })
  const ground = height(hunter.x, hunter.z)
  const pose = () => {
    model.updatePose(ground, hunt.time)
    model.updateMatrixWorld(true)
    assert.ok(head.matrixWorld.elements.every(Number.isFinite))
    return head.matrixWorld.elements[13] - ground
  }
  assert.ok(pose() > 1.3)
  hunt.attack()
  for (let i = 0; i < 65; i++) {
    hunt.tick(1 / 60, { x: 0, z: 0, feed: true })
    pose()
  }
  assert.equal(hunt.takedowns, 1)
  // The knees buckle before the body topples: just under a second in all.
  while (hunt.time - hunter.downAt < 0.95) {
    hunt.tick(1 / 60, { x: 0, z: 0 })
    pose()
  }
  assert.ok(pose() < 0.5)
  // The limbs can keep settling after the head hits the snow.
  for (let i = 0; i < 40; i++) {
    hunt.tick(1 / 60, { x: 0, z: 0 })
    pose()
  }
  const final = head.matrixWorld.clone()
  hunt.time += 5
  pose()
  assert.ok(head.matrixWorld.equals(final))
  model.dispose()
})

test('a stag struck broadside flexes its legs independently and settles on the snow', async () => {
  const { Hunt, height } = await import('./src/sim.js')
  const { animal } = await import('./src/animals.js')
  const hunt = new Hunt([])
  hunt.actors = []
  const stag = hunt.spawn('Stag', 0, -1.6, Math.PI / 2)
  const model = animal(stag)
  try {
    let skeleton
    model.traverse((o) => {
      if (o.isSkinnedMesh) skeleton = o.skeleton
    })
    const bone = (name) =>
      skeleton.bones[deerBones.findIndex((b) => b.name === name)]
    const pose = () => {
      model.updatePose(height(stag.x, stag.z), hunt.time)
      model.updateMatrixWorld(true)
      return bone('head').matrixWorld.elements.slice(12, 15)
    }
    pose()
    const leg = bone('foreL').quaternion.clone()
    hunt.fury = 15
    hunt.attack()
    assert.ok(stag.dead)
    let flex = 0
    for (let i = 0; i < 95; i++) {
      hunt.tick(1 / 60, { x: 0, z: 0 })
      pose()
      flex = Math.max(flex, leg.angleTo(bone('foreL').quaternion))
    }
    assert.ok(flex > 0.1)
    const [x, y, z] = pose()
    assert.ok(Math.abs(y - height(x, z)) < 0.42)
    hunt.time += 3
    assert.deepEqual(pose(), [x, y, z])
  } finally {
    model.dispose()
  }
})

// Skinned surface of the coarse mesh, in world space.
async function surface(model) {
  const { Vector3 } = await import('three')
  let body
  model.traverse((o) => {
    if (!o.isSkinnedMesh || o.geometry.isInstancedBufferGeometry) return
    const n = o.geometry.attributes.position.count
    if (!body || n < body.geometry.attributes.position.count) body = o
  })
  const n = body.geometry.attributes.position.count,
    points = Array.from({ length: Math.ceil(n / 7) }, () => new Vector3())
  return () => {
    model.updateMatrixWorld(true)
    points.forEach((p, i) =>
      body.getVertexPosition(i * 7, p).applyMatrix4(body.matrixWorld),
    )
    return points
  }
}
function victim(kind, i, hit) {
  const hunter = kind === 'Hunter'
  return {
    kind,
    hunter,
    hare: kind === 'Hare',
    bear: kind === 'Bear',
    x: 17 * i - 30,
    z: 24 - 13 * i,
    yaw: i * 1.7,
    speed: hunter ? 0 : (i % 2) * 6,
    walk: 0,
    alert: hunter ? 0.6 : 0,
    reload: 0,
    hit,
  }
}
function kill(a, time) {
  a.dead = true
  a.downAt = time
  a.fall = a.speed = a.alert = 0
  a.impact = { angle: a.yaw + a.hit, force: 1.2, time }
}

for (const kind of ['Stag', 'Doe', 'Hare', 'Bear', 'Hunter'])
  test(
    kind + ' falls smoothly from any side and rests on the terrain',
    async () => {
      const { height } = await import('./src/sim.js')
      const { animal } = await import('./src/animals.js')
      for (let i = 0; i < 6; i++) {
        const a = victim(kind, i, (i * Math.PI) / 3 + 0.1)
        const label = kind + ' ' + i
        const model = animal(a),
          read = await surface(model)
        let t = 4
        const pose = () => {
          model.updatePose(height(a.x, a.z), t)
          return read().map((p) => p.clone())
        }
        for (let f = 0; f < 20; f++) {
          t += 1 / 60
          a.walk += a.speed / 60
          pose()
        }
        let last = pose()
        const tall = Math.max(...last.map((p) => p.y)) - height(a.x, a.z)
        kill(a, t)
        const step = (limit) => {
          const next = pose()
          let far = 0
          next.forEach((p, j) => (far = Math.max(far, p.distanceTo(last[j]))))
          assert.ok(far < limit, label + ' jumped ' + far)
          last = next
        }
        // The first frame carries on from the living pose.
        step(0.001)
        for (let f = 0; f < 125; f++) {
          t += 1 / 60
          step(0.3)
        }
        const gaps = last.map((p) => p.y - height(p.x, p.z))
        const down = Math.min(...gaps)
        assert.ok(down < 0.01 && down > -0.13, label + ' contact ' + down)
        if (kind !== 'Stag')
          assert.ok(Math.max(...gaps) < tall * 0.75, label + ' still upright')
        t += 5
        step(1e-9)
        // Feeding and marking measure from the actor, so stay within reach.
        assert.ok(
          Math.hypot(model.contact.x - a.x, model.contact.z - a.z) < 1.4,
        )
        if (a.hunter) {
          const mark = model.markPoint(last[0].clone())
          assert.ok(Math.hypot(mark.x - a.x, mark.z - a.z) < 1.4)
          assert.ok(mark.y >= height(mark.x, mark.z) + 0.2)
        }
        model.dispose()
      }
    },
  )

test('a fall does not depend on frame rate, and its direction follows the hit', async () => {
  const { height } = await import('./src/sim.js')
  const { animal } = await import('./src/animals.js')
  const run = async (kind, hit, frames) => {
    const a = victim(kind, 2, hit),
      model = animal(a),
      read = await surface(model)
    model.updatePose(height(a.x, a.z), 4)
    kill(a, 4)
    for (let i = 0; i <= frames; i++)
      model.updatePose(height(a.x, a.z), 4 + (0.7 * i) / frames)
    const mid = read().map((p) => p.clone())
    model.updatePose(height(a.x, a.z), 9)
    read()
    const lean = model.contact
      .clone()
      .sub(model.position)
      .applyQuaternion(model.quaternion.clone().invert())
    model.dispose()
    return { mid, lean }
  }
  for (const kind of ['Doe', 'Hunter']) {
    const slow = await run(kind, 1.5, 9),
      fast = await run(kind, 1.5, 84)
    slow.mid.forEach((p, i) => assert.ok(p.distanceTo(fast.mid[i]) < 1e-6))
    const other = await run(kind, -1.5, 9)
    assert.ok(slow.lean.x > 0.1 && other.lean.x < -0.1)
  }
  const forward = await run('Hunter', 0, 9),
    back = await run('Hunter', Math.PI, 9)
  assert.ok(forward.lean.z < -0.2 && back.lean.z > 0.2)
})

test('playable wolf has three skinned layers, articulated paws and distinct feeding and howling poses', async () => {
  const { createWolf } = await import('./src/wolf.js')
  const root = createWolf({ ground: () => 0 })
  try {
    const layers = root.children.filter((c) => c.isSkinnedMesh)
    assert.equal(layers.length, 3)
    for (const layer of layers) {
      const geo = layer.geometry
      assert.ok(geo.attributes.position.array.every(Number.isFinite))
      assert.ok(
        geo.attributes.skinIndex.array.every(
          (i) => i < layer.skeleton.bones.length,
        ),
      )
    }
    let time = 0,
      steps = 0
    const animate = (frames, state = {}) => {
      const speed = state.speed || 0
      for (let f = 0; f < frames; f++) {
        time += 1 / 60
        root.position.z -= speed / 60
        steps += (speed * 1.36) / 60
        root.animate({ time, speed, steps, ...state }, 1 / 60)
        root.updateMatrixWorld(true)
        for (const bone of Object.values(root.bones))
          assert.ok(bone.matrixWorld.elements.every(Number.isFinite))
      }
      return root.bones.jaw.matrixWorld.elements[13]
    }
    const idle = animate(30)
    assert.equal(root.paws().length, 4)
    assert.ok(animate(48, { howl: 0.5 }) > idle)
    assert.ok(animate(60, { feed: true }) < idle)
    for (const state of [
      { speed: 2, stalk: true },
      { speed: 5 },
      { speed: 11, turn: 2 },
      { speed: 6, limp: 1 },
      { bite: 0.55 },
      { mark: 0.5 },
      { dig: 0.3 },
      { burrow: true },
    ]) {
      animate(40, state)
    }
  } finally {
    root.dispose()
  }
})
