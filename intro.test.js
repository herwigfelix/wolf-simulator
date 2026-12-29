import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createStage, shots, storyLength } from './src/intro-scenes.js'
import { terrain } from './src/sim.js'

for (const [name, aspect, calm] of [
  ['desktop', 16 / 9, false],
  ['portrait with reduced motion', 390 / 844, true],
]) {
  test('the origin film completes without starting survival on ' + name, () => {
    const sounds = []
    const stage = createStage(terrain(), (event) =>
      sounds.push(event.type || event),
    )
    const lines = new Set()
    let grew = false
    for (let i = 0; i < 60 * (storyLength + 1) && !stage.done; i++) {
      stage.update(1 / 60, aspect, calm)
      const g = stage.game
      if (stage.line) lines.add(stage.line[2])
      if (stage.index === 3 && !stage.wolves[0].pup) grew = true
      assert.ok(
        [g.wolf.x, g.wolf.z, g.wolf.yaw, g.wolf.pitch, g.lift].every(
          Number.isFinite,
        ),
      )
      assert.equal(g.survived, 0)
      assert.equal(g.wolf.hp, 100)
      assert.equal(g.packCount, 0)
    }
    assert.ok(stage.done && grew)
    assert.equal(stage.index, shots.length - 1)
    assert.equal(
      lines.size,
      shots.reduce((n, shot) => n + shot.lines.length, 0),
    )
    assert.deepEqual(sounds, ['shot', 'howl'])
    assert.equal(stage.fade, 1)
  })
}
