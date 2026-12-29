import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { Hunt, seedRandom } from './src/sim.js'
import { shots } from './src/intro-scenes.js'
import { placed } from './src/ears.js'
import {
  bearing,
  find,
  position,
  report,
  side,
  spoken,
  surroundings,
  vitals,
} from './src/senses.js'

function hunt() {
  const g = new Hunt([], seedRandom(5))
  g.actors = []
  g.wolves = []
  return g
}
test('directions follow the way the wolf faces', () => {
  const g = hunt()
  const stag = g.spawn('Stag', 10, 0, 0)
  assert.equal(side(bearing(g.wolf, stag)), 'right')
  assert.ok(placed(bearing(g.wolf, stag), 10).pan > 0.9)
  g.wolf.yaw = Math.PI / 2
  assert.equal(side(bearing(g.wolf, stag)), 'ahead')
  assert.ok(Math.abs(placed(bearing(g.wolf, stag), 10).pan) < 0.01)
  g.wolf.yaw = Math.PI
  assert.equal(side(bearing(g.wolf, stag)), 'left')
  assert.match(report(g, stag), /^Stag, 10 meters left, calm/)
  assert.match(position(g), /^Facing south/)
})
test('distance and facing change what you hear', () => {
  assert.ok(placed(0, 5).gain > placed(0, 30).gain)
  // Still audible at the edge of earshot.
  assert.ok(20 * Math.log10(placed(0, 48).gain) > -30)
  assert.ok(placed(Math.PI, 5).cutoff < placed(0, 5).cutoff)
})
test('tracking sorts by distance and drops what is gone', () => {
  const g = hunt()
  const far = g.spawn('Doe', 0, -20, 0),
    near = g.spawn('Hare', 0, -8, 0),
    hunter = g.spawn('Hunter', 5, -9, 0)
  assert.deepEqual(find(g, 1), [near, far])
  assert.deepEqual(find(g, 2), [hunter])
  near.dead = true
  assert.deepEqual(find(g, 1), [far])
  assert.deepEqual(find(g, 6), [near])
  near.eaten = true
  assert.deepEqual(find(g, 6), [])
  hunter.alert = 0.5
  hunter.aimAt = g.wolf
  assert.match(surroundings(g), /^Hunter, 10 meters ahead right, aiming at you/)
  assert.match(vitals(g), /Health 100, stamina 100, food 76/)
})
test('screen text becomes speakable', () => {
  assert.equal(spoken('E  ·  Eat at barbecue'), 'Press E: Eat at barbecue')
  assert.equal(spoken('Feeding  ·  33%'), 'Feeding')
  assert.equal(spoken('Hit  ·  Find cover'), 'Hit. Find cover')
})
test('every game message reaches the queue once', () => {
  const g = hunt()
  g.say('one')
  g.say('two')
  assert.deepEqual(g.messages, ['one', 'two'])
})
test('every recording the code names is on disk', () => {
  const code = readFileSync('src/ears.js', 'utf8')
  const names = code
    .slice(
      code.indexOf('const files = ['),
      code.indexOf(']', code.indexOf('const files = [')),
    )
    .match(/'[^']+'/g)
    .map((s) => s.slice(1, -1))
  assert.equal(names.length, 32)
  for (const n of names) assert.ok(existsSync(`public/audio/sfx/${n}.mp3`), n)
  for (const file of ['ears', 'blind'])
    for (const [, n] of readFileSync(`src/${file}.js`, 'utf8').matchAll(
      /\bhit\('([^']+)'/g,
    ))
      assert.ok(names.includes(n), n)
  const lines = shots.flatMap((s) => s.lines)
  lines.forEach((_, i) =>
    assert.ok(existsSync(`public/audio/story/${i + 1}.mp3`)),
  )
  assert.ok(existsSync('public/audio/courtship.mp3'))
})
