import { shop } from './trade.js'
import { camp } from './survival.js'
import { height } from './sim.js'
const { PI, sin, cos, hypot } = Math
export const mapRange = (g) =>
  g.scent ? 145 : Math.min(135, 36 + g.territory * 1.55)
let terrain, source
function atlas(objects) {
  if (source === objects) return terrain
  source = objects
  terrain = document.createElement('canvas')
  terrain.width = terrain.height = 800
  const c = terrain.getContext('2d')
  c.translate(400, 400)
  c.scale(3, 3)
  for (let x = -133; x <= 133; x++)
    for (let z = -133; z <= 133; z++) {
      const h = height(x, z)
      const contour = Math.abs(h * 2 - Math.round(h * 2)) < 0.065
      c.fillStyle = contour
        ? '#43555c'
        : h > 0.8
          ? '#293f44'
          : h > 0
            ? '#24383d'
            : h > -0.85
              ? '#192f37'
              : '#162830'
      c.fillRect(x, z, 1, 1)
    }
  c.fillStyle = '#07192196'
  for (const p of objects) {
    c.beginPath()
    c.arc(p.x, p.z, p.rock ? p.r : 1.1, 0, 2 * PI)
    c.fill()
  }
  return terrain
}
export function radar(canvas, g) {
  const ctx = canvas.getContext('2d'),
    w = g.wolf,
    wide = g.scent,
    base = wide ? { x: 0, z: 0 } : w
  const yaw = wide ? 0 : w.yaw,
    r = mapRange(g),
    scale = 170 / r
  ctx.resetTransform()
  ctx.clearRect(0, 0, 360, 360)
  ctx.save()
  ctx.translate(180, 180)
  function circle(x, y, size) {
    ctx.moveTo(x + size, y)
    ctx.arc(x, y, size, 0, 2 * PI)
  }
  ctx.beginPath()
  circle(0, 0, 172)
  ctx.fillStyle = '#07161cef'
  ctx.fill()
  ctx.strokeStyle = '#041419'
  ctx.lineWidth = 10
  ctx.stroke()
  ctx.clip()
  ctx.save()
  ctx.rotate(-yaw)
  ctx.scale(scale, scale)
  ctx.translate(-base.x, -base.z)
  ctx.beginPath()
  circle(0, 0, 133)
  ctx.strokeStyle = '#f8d58d'
  ctx.lineWidth = 4 / scale
  ctx.stroke()
  ctx.clip()
  ctx.drawImage(atlas(g.objects), -133.33, -133.33, 266.66, 266.66)
  ctx.beginPath()
  for (const a of g.claims) circle(a.x, a.z, a.r)
  ctx.strokeStyle = '#7fe4ffcc'
  ctx.lineWidth = 2.7 / scale
  ctx.stroke()
  ctx.fillStyle = '#319cec6b'
  ctx.fill()
  ctx.restore()
  function blip(p, color, size = 6, shape = 'dot', outline = '#071218') {
    const x = (p.x - base.x) * scale,
      z = (p.z - base.z) * scale
    if (hypot(x, z) > 169) return
    ctx.save()
    ctx.translate(x * cos(yaw) + z * sin(yaw), z * cos(yaw) - x * sin(yaw))
    ctx.fillStyle = color
    ctx.strokeStyle = outline
    ctx.lineWidth = 2.4
    ctx.beginPath()
    if (shape === 'dot') circle(0, 0, size)
    else if (shape === 'player') {
      ctx.rotate(w.yaw - yaw)
      ctx.moveTo(0, -17)
      ctx.lineTo(-12, 12)
      ctx.lineTo(0, 7)
      ctx.lineTo(12, 12)
      ctx.closePath()
    } else if (shape === 'diamond') {
      ctx.rotate(0.785)
      ctx.rect(-size, -size, size * 2, size * 2)
    } else {
      circle(0, 0, size)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = outline
      ctx.font = 'bold ' + Math.round(size * 1.35) + 'px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(shape, 0, 1)
      ctx.restore()
      return
    }
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  for (const a of g.actors) {
    if (a.hunter && a.dead && !a.looted && !a.eaten)
      blip(a, '#fff4cf', 6, 'diamond')
    if (a.eaten || a.dead) continue
    if (a.hunter || a.bear) blip(a, '#ff755c', wide ? 5 : 7, 'diamond')
    else if (wide || g.vision) blip(a, '#ffcf8d', 4)
  }
  for (const a of g.wolves)
    blip(
      a,
      a.member ? '#70ffc0' : '#e0c3ff',
      a.member ? 5 : 7,
      a.member ? 'dot' : 'diamond',
    )
  for (const a of g.bottles) blip(a, '#ef9b41', 10, 'W')
  for (const s of g.sharks)
    blip(s, g.bait ? '#89c8ed' : '#fc5142', 11, g.bait ? '≈' : '!')
  if (g.heli) blip(g.heli, '#ff755c', 13, 'H')
  if (g.ufo) blip(g.ufo, '#80f7ff', 11, 'U')
  if (g.hole) blip(g.hole, '#071820', 6, 'dot', '#fff')
  blip(camp, '#ffcf86', 14, 'G')
  blip(shop, '#9df8ff', 14, 'S')
  blip(w, '#ffffff', 11, 'player')
  ctx.restore()
  ctx.beginPath()
  circle(180, 180, 171)
  ctx.strokeStyle = '#dfecdda8'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.font = 'bold 22px sans-serif'
  ctx.textAlign = 'center'
  const x = 180 - 154 * sin(yaw),
    y = 187 - 154 * cos(yaw)
  ctx.strokeStyle = '#0d1c25'
  ctx.lineWidth = 6
  ctx.strokeText('N', x, y)
  ctx.fillStyle = '#fff'
  ctx.fillText('N', x, y)
}
