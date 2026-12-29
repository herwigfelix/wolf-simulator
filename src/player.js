import { familyAt } from './pack.js'
import { dress } from './gear.js'
import * as T from 'three'
import { height, angle, clamp, direction } from './sim.js'
import { animal } from './animals.js'
import { winterLight } from './atmosphere.js'
import { createWolf } from './wolf.js'
const { sin, cos, PI, max, min } = Math
export function player(scene, camera) {
  const wolf = createWolf()
  const traveler = {
    x: 0,
    z: 0,
    yaw: 0,
    kind: 'Human',
    player: true,
    speed: 0,
    walk: 0,
    alert: 0,
    bite: 0,
  }
  const man = animal(traveler)
  const anchor = new T.Group()
  scene.add(man, anchor)
  anchor.add(wolf)
  const lit = new Set()
  for (const root of [man, anchor])
    root.traverse((o) => {
      if (o.material?.isMeshStandardMaterial && !lit.has(o.material)) {
        winterLight(o.material)
        lit.add(o.material)
      }
    })
  const focus = new T.Vector3(),
    eye = new T.Vector3(),
    offset = new T.Vector3()
  let body = 0,
    camRange = 3.5,
    markingView = 0,
    prev,
    oldYaw = 0
  return (game, dt, third, motion, zoom = 1, eating) => {
    const w = game.wolf,
      t = game.time
    if (prev !== game) {
      body = w.yaw
      prev = game
      markingView = 0
      camRange = 3.5
      oldYaw = body
    }
    const bond = game.courtship
    const hidden = game.hidden
    const y = height(w.x, w.z) + game.lift
    const run = game.speed > 0.15
    const marking = third && !game.human && game.markProgress > 0
    const turn = run || game.bite || game.feed || !third || marking
    const heading = marking
      ? direction(w, game.markSpot || game.groundMark) - PI * 0.565
      : run
        ? Math.atan2(game.vx, -game.vz)
        : w.yaw
    if (bond) body = bond.yaw
    else if (turn) body += angle(heading - body) * (1 - Math.exp(-dt * 15))
    const yawRate = clamp(angle(body - oldYaw) / max(0.001, dt), -5, 5)
    oldYaw = body
    const limp =
      game.limp && run ? Math.pow(max(0, sin(game.steps * 1.9)), 3) : 0
    const change = sin(game.shift * PI)
    const show = (third || !!bond) && !hidden
    anchor.visible = show && !game.human
    man.visible = show && game.human
    const bite = game.bite ? 1 - game.bite / 0.35 : 0
    if (anchor.visible) {
      dress(wolf, game.account)
      const fx = sin(body) * 0.55,
        fz = -cos(body) * 0.55
      const slope = Math.atan(
        (height(w.x + fx, w.z + fz) - height(w.x - fx, w.z - fz)) / 1.1,
      )
      anchor.position.set(w.x, y - 0.068 * limp, w.z)
      anchor.rotation.set(slope - 0.093 * limp, -body, 0.09 * limp, 'YXZ')
      anchor.scale.set(1 - change * 0.19, 1 + 0.59 * change, 1 - 0.36 * change)
      wolf.animate(
        {
          time: t + (bond?.time || 0),
          bond,
          speed: game.speed,
          steps: game.steps,
          stalk: !!game.stalk,
          bite,
          feed: eating,
          howl: game.howl ? 1 - game.howl / 1.6 : 0,
          dig: game.dig,
          mark: game.markProgress,
          burrow: hidden,
          turn: yawRate,
          backward: false,
          limp,
        },
        dt,
      )
    }
    if (man.visible) {
      Object.assign(traveler, {
        x: w.x,
        z: w.z,
        yaw: body,
        speed: game.speed,
        walk: (game.steps * 1.65) / 1.36,
        bite: sin(PI * bite),
      })
      man.scale.set(1, 1 - change * 0.43, 1)
      man.updatePose(y - limp * 0.086, t)
    }
    if (!show) {
      camera.position.y += game.lift + game.shift * 0.73 - 0.055 * limp * motion
      if (hidden) camera.position.y = y + 0.19
      return null
    }
    if (bond) {
      // A side view frames both muzzles. After the fade, come around to
      // the front so the pups can run into view between their parents.
      const { partner, side, yaw, time, pups } = bond
      const cx = (w.x + partner.x) / 2,
        cz = (w.z + partner.z) / 2
      focus.set(cx, height(cx, cz) + (pups ? 0.55 : 0.68), cz)
      const az =
        yaw +
        side *
          (pups ? 0.37 + (time - familyAt) * 0.14 : 1.75 - min(time, 3) * 0.095)
      const range =
        (pups
          ? 2.58
          : 2.15 +
            Math.max(0, Math.hypot(w.x - partner.x, w.z - partner.z) - 1.6) *
              0.62) * max(1, 1.43 / camera.aspect)
      offset.set(sin(az), pups ? 0.27 : 0.15, -cos(az))
      // Use the opposite bank or rise above foreground obstructions.
      eye.copy(focus).addScaledVector(offset, range)
      for (let d = 0.24; d <= range; d += 0.21) {
        const point = { x: cx + offset.x * d, z: cz + offset.z * d }
        if (
          game
            .nearby(point)
            .some((o) => Math.hypot(point.x - o.x, point.z - o.z) < o.r + 0.18)
        ) {
          eye.copy(focus).addScaledVector(offset, max(0.6, d - 0.3))
          eye.y += Math.sqrt(max(0, range * range - d * d))
          break
        }
      }
      camera.position.copy(eye)
      camera.lookAt(focus)
      return body
    }
    // Stationary orbit lets the player inspect the front and sides of the coat.
    // Pull the camera inward against trees and high rocks before they block it.
    focus.set(
      w.x,
      y + (game.human ? 1.18 : 0.87) - (game.stalk ? 0.21 : 0),
      w.z,
    )
    const tilt = clamp(0.22 - w.pitch, -0.23, 1.16)
    offset.set(-sin(w.yaw) * cos(tilt), sin(tilt), cos(w.yaw) * cos(tilt))
    let maxRange =
      (game.human ? 3.96 : 3.24) * (camera.aspect < 0.86 ? 1.23 : 1) * zoom
    for (let l = 0.32; l <= maxRange; l += 0.14) {
      eye.copy(focus).addScaledVector(offset, l)
      if (
        game
          .nearby(eye)
          .some(
            (o) =>
              (eye.x - o.x) ** 2 + (eye.z - o.z) ** 2 < (o.r + 0.245) ** 2 &&
              (!o.rock || eye.y < height(o.x, o.z) + o.h + 0.2),
          )
      ) {
        maxRange = max(0.27, l - 0.19)
        break
      }
    }
    camRange = min(maxRange, camRange + dt * 5.5)
    eye.copy(focus).addScaledVector(offset, camRange)
    eye.y = max(eye.y, height(eye.x, eye.z) + 0.35)
    camera.position.copy(eye)
    if (camRange < 1.12) {
      anchor.visible = man.visible = false
    }
    markingView +=
      ((game.markProgress ? 1 : 0) - markingView) * (1 - Math.exp(-dt * 12))
    focus.y +=
      0.17 - 0.52 * markingView - 0.75 * max(0, 1 - zoom) * (1 - markingView)
    camera.lookAt(focus)
    return body
  }
}
