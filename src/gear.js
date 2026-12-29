import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createWolf } from './wolf.js'
const { sin, cos, PI } = Math
function mesh(parent, geo, color, x = 0, y = 0, z = 0) {
  const mat = new T.MeshStandardMaterial({ color, roughness: 0.7 })
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  parent.add(m)
  m.castShadow = true
  return m
}
function hat(id) {
  const root = new T.Group()
  root.position.set(0, 0.08, -0.055)
  const cap = (r1, r2, h, y, color) =>
    mesh(root, new T.CylinderGeometry(r1, r2, h, 40), color, 0, y)
  const ball = (x, y, z, r, c) =>
    mesh(root, new T.SphereGeometry(r, 18, 12), c, x, y, z)
  const gold = 0xffc253
  if (id === 'beanie') {
    ball(0, 0.054, 0, 0.124, 0xc62b19).scale.set(0.98, 1, 1.08)
    ball(0, 0.187, 0, 0.047, 0xf3e8c9)
    cap(0.131, 0.135, 0.054, 0.033, 0x8d2116)
    cap(0.134, 0.135, 0.009, 0.014, 0xffdc9b)
    for (let i = 0; i < 36; i++)
      cap(0.004, 0.004, 0.046, 0.035, 0xbc3726).position.set(
        0.132 * sin((i * PI) / 18),
        0.035,
        0.132 * cos((i * PI) / 18),
      )
    mesh(
      root,
      new T.BoxGeometry(0.062, 0.043, 0.014),
      0xd79b57,
      0,
      0.036,
      -0.136,
    )
  } else if (id === 'ranger') {
    cap(0.195, 0.204, 0.014, 0.036, 0x976431).scale.z = 1.14
    cap(0.113, 0.146, 0.14, 0.111, 0xb7854e)
    cap(0.147, 0.151, 0.038, 0.068, 0x412722)
    cap(0.151, 0.151, 0.006, 0.085, gold)
    for (const side of [-1, 1])
      ball(0.035 * side, 0.177, 0, 0.074, 0xb7854e).scale.set(1, 0.3, 1.29)
    mesh(root, new T.OctahedronGeometry(0.036), gold, 0, 0.07, -0.154).scale.z =
      0.35
  } else {
    cap(0.13, 0.115, 0.085, 0.065, gold)
    cap(0.124, 0.124, 0.018, 0.023, 0xffcd5c)
    cap(0.13, 0.135, 0.017, 0.11, 0xf39d31)
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5,
        x = 0.124 * sin(a),
        z = 0.124 * cos(a)
      const h = i % 2 ? 0.062 : 0.095
      const peak = mesh(
        root,
        new T.ConeGeometry(0.048, h, 4),
        gold,
        x,
        0.106 + h / 2,
        z,
      )
      peak.rotation.y = a + PI / 2
      ball(x, 0.107 + h, z, 0.012, 0xffda76)
      if (!(i % 2))
        mesh(
          root,
          new T.OctahedronGeometry(0.025),
          0x16acb8,
          x * 1.04,
          0.064,
          z * 1.04,
        )
    }
  }
  // The small seams and studs can share a single draw call per hat.
  const parts = root.children.map((o) => {
    o.updateMatrix()
    const geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    geometry.applyMatrix4(o.matrix)
    const count = geometry.attributes.position.count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) o.material.color.toArray(colors, i * 3)
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
    return geometry
  })
  const piece = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: id === 'crown' ? 0.45 : 0,
      roughness: id === 'crown' ? 0.28 : 0.77,
    }),
  )
  piece.position.copy(root.position)
  piece.castShadow = piece.receiveShadow = true
  return piece
}
// A fitted textile shell, weighted to the same four spine joints as the fur.
// Rows run from the shoulders to the rump, columns arch across the back.
function jacket(root, id) {
  const body = root.children.find((o) => o.isSkinnedMesh)
  const frame = body.skeleton.bones
  const cols = 48,
    rows = 72,
    pos = [],
    color = [],
    skin = [],
    weights = [],
    ix = []
  const joints = ['chest', 'back', 'loin', 'pelvis'].map((n) =>
    frame.findIndex((b) => b.name === n),
  )
  const c = new T.Color()
  const anchors = [-0.13, 0.04, 0.21, 0.37]
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      z = -0.32 + t * (id === 'rescue' ? 0.52 : id === 'night' ? 0.69 : 0.65)
    let k = 0
    while (k < 2 && z > anchors[k + 1]) k++
    const f = T.MathUtils.clamp(
      (z - anchors[k]) / (anchors[k + 1] - anchors[k]),
      0,
      1,
    )
    const chest = 1 / (1 + Math.exp((z + 0.046) * 16))
    const hem = i < 3 || i >= rows - 2
    for (let j = 0; j <= cols; j++) {
      const a = (j / cols - 0.5) * (id === 'night' ? 4.62 : 4.13)
      const trim = hem || j < 2 || j >= cols - 1
      const puff =
        (trim ? 0.008 : 0) +
        (id === 'rescue' ? 0.009 * Math.sin((i * PI) / 12) ** 2 : 0)
      const x = (0.164 + 0.034 * chest + puff + 0.032 * Math.pow(t, 4)) * sin(a)
      const y =
        0.666 +
        (0.181 + 0.03 * chest + puff) * cos(a) +
        0.029 * Math.max(0, 1 - i / 9) -
        (id === 'night' ? 0.16 * t * (1 - cos(a)) * 0.56 : 0)
      pos.push(x, y, z)
      skin.push(joints[k], joints[k + 1], 0, 0)
      weights.push(1 - f, f, 0, 0)
      if (id === 'plaid') {
        const dark = +(i % 14 < 7) + +(j % 12 < 6)
        c.set(trim ? 0x271d24 : [0xe04938, 0x962028, 0x2f2027][dark])
        if (!trim && (i % 28 === 10 || j % 24 === 9))
          c.lerp(new T.Color(0xffd386), 0.33)
      } else if (id === 'rescue') {
        const stripe = (i > 15 && i < 23) || (i > 49 && i < 57)
        c.set(
          trim
            ? 0x242e35
            : stripe
              ? 0xeff4db
              : i % 12 === 0
                ? 0xd73d08
                : 0xff6111,
        )
      } else {
        const star = Math.abs((i % 16) - 8) + Math.abs((j % 12) - 6) < 2.5
        c.set(trim || star ? 0xffc153 : i % 8 === 0 ? 0x482767 : 0x34204f)
      }
      color.push(c.r, c.g, c.b)
      if (i && j) {
        const n = i * (cols + 1) + j,
          prev = n - cols - 1
        ix.push(prev - 1, n - 1, n, prev - 1, n, prev)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(skin, 4))
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  const o = new T.SkinnedMesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.85,
    }),
  )
  o.bind(body.skeleton, new T.Matrix4())
  o.castShadow = o.receiveShadow = true
  o.frustumCulled = false
  return o
}

export function dress(root, gear) {
  const wardrobe = (root.userData.wardrobe ||= new Map())
  for (const [id, o] of wardrobe)
    o.visible = id === gear.hat || id === gear.coat
  for (const slot of ['hat', 'coat']) {
    const id = gear[slot]
    if (!id || wardrobe.has(id)) continue
    const piece = slot === 'hat' ? hat(id) : jacket(root, id)
    const parent = slot === 'hat' ? root.bones.head : root
    parent.add(piece)
    wardrobe.set(id, piece)
  }
}
export function fittingRoom(renderer) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(33, 1, 0.01, 25)
  const wolf = createWolf({ ground: () => 0 })
  scene.background = new T.Color(0x10252e)
  scene.add(wolf, new T.HemisphereLight(0xf1faff, 0xaeb4cb, 1.48))
  const rim = new T.DirectionalLight(0x83ccff, 4.1),
    key = new T.DirectionalLight(0xffdec0, 2.7)
  key.position.set(-2, 3, -4)
  rim.position.set(1, 2, 4)
  scene.add(key, rim)
  mesh(scene, new T.CylinderGeometry(1.18, 1.16, 0.05, 96), 0x48616a, 0, -0.036)
  mesh(
    scene,
    new T.CylinderGeometry(1.17, 1.17, 0.008, 96),
    0xe0a558,
    0,
    -0.064,
  )
  mesh(scene, new T.CylinderGeometry(1.16, 1.13, 0.12, 96), 0x172f39, 0, -0.127)
  const shadow = mesh(scene, new T.CircleGeometry(0.6, 40), 0x061419, 0, 0.002)
  shadow.rotation.x = -PI / 2
  shadow.scale.y = 0.4
  shadow.material.transparent = true
  shadow.material.opacity = 0.46
  for (const s of [-1, 1])
    for (const z of [-0.33, 0.44]) {
      const pad = shadow.clone()
      pad.scale.set(0.145, 0.092, 1)
      pad.position.set(s * 0.091, 0.003, z)
      scene.add(pad)
    }
  let time = 0
  return (display, dt) => {
    const rect = document.getElementById('turntable').getBoundingClientRect()
    camera.aspect = rect.width / rect.height
    camera.updateProjectionMatrix()
    const range = Math.max(3.12, 4.3 / camera.aspect)
    const a = display.angle
    camera.position.set(-range * sin(a), 0.58 + 0.18 * range, -range * cos(a))
    camera.lookAt(0, 0.54, 0)
    shadow.rotation.z = PI / 2
    dress(wolf, display.gear)
    wolf.animate({ time: (time += dt) }, dt)
    renderer.setViewport(
      rect.left,
      innerHeight - rect.bottom,
      rect.width,
      rect.height,
    )
    renderer.render(scene, camera)
    renderer.setViewport(0, 0, innerWidth, innerHeight)
  }
}
