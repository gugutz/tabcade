import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import url from './tempest.glb?url'
const template = (await new GLTFLoader().loadAsync(url)).scene

// Linear radiance for PMREM. Warm sun and strip lights reflected in the paint.
export function lightStudio(scene, renderer) {
  const w = 512,
    h = 256,
    pixels = new Uint16Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = x / w,
        b = y / h
      const sky = Math.max(0, b - 0.48)
      const softbox =
        b > 0.555 &&
        b < 0.586 &&
        (a < 0.2 || a > 0.72 || Math.abs(a - 0.48) < 0.09)
          ? 4
          : 0
      const sun = 22 * Math.exp(-((a - 0.38) ** 2 + (b - 0.63) ** 2) * 460)
      const ground = b < 0.48 ? 0.08 : 1
      const rgb = [
        ground * (1.18 - 1.72 * sky) + sun,
        ground * (1.45 - sky) + 0.75 * sun,
        ground * 1.8 + 0.4 * sun
      ]
      for (let k = 0; k < 4; k++)
        pixels[4 * (y * w + x) + k] = T.DataUtils.toHalfFloat(
          k === 3 ? 1 : rgb[k] + softbox
        )
    }
  const texture = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType)
  texture.mapping = T.EquirectangularReflectionMapping
  texture.needsUpdate = true
  const pmrem = new T.PMREMGenerator(renderer)
  scene.environment = pmrem.fromEquirectangular(texture).texture
  scene.environmentIntensity = 0.42
  pmrem.dispose()
  texture.dispose()
}
function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.25, '#ffffff95')
  g.addColorStop(1, '#ffffff00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
const glow = glowTexture()
function light(parent, color, x, y, z, w, h, alpha) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      color,
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: alpha,
      depthWrite: false
    })
  )
  sprite.position.set(x, y, z)
  sprite.scale.set(w, h, 1)
  parent.add(sprite)
  return sprite
}
export function car(scene, color, hero = false) {
  const root = new T.Group(),
    body = template.clone()
  scene.add(root)
  root.add(body)
  body.traverse(obj => {
    if (!obj.isMesh) return
    const m = obj.material,
      name = m.name
    if (name === 'lacquer')
      obj.material = new T.MeshPhysicalMaterial({
        color,
        roughness: 0.24,
        metalness: 0.32,
        clearcoat: 0.42,
        clearcoatRoughness: 0.12
      })
    if (name === 'window')
      obj.material = new T.MeshStandardMaterial({
        color: 0x132043,
        metalness: 0.64,
        roughness: 0.14
      })
    if (['brake', 'core', 'exhaust'].includes(name))
      obj.material = new T.MeshBasicMaterial({ color: m.color })
    if (name === 'alloy') {
      m.metalness = 0.87
      m.roughness = 0.22
    }
    if (name === 'carbon') {
      m.metalness = 0.46
      m.roughness = 0.36
    }
  })
  const jets = []
  for (const k of [-1, 1]) {
    light(body, 0xff1510, k * 0.725, 0.75, 2.38, 1.15, 0.38, 0.68)
    const jet = new T.Group()
    jet.position.set(k * 0.191, 0.342, 2.44)
    body.add(jet)
    jets.push(jet)
    light(jet, 0x00cfff, 0, 0, 0.16, 1.12, 0.88, 0.82)
    const plume = new T.Mesh(
      new T.PlaneGeometry(0.385, 1.75),
      new T.ShaderMaterial({
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader:
          'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 v;void main(){
     float a=1.-smoothstep(.02,.54,abs(v.x-.5)/(.24+.8*v.y));
     gl_FragColor=vec4(mix(vec3(.01,.34,1.),vec3(.8,1.,1.),a*v.y),a*sqrt(v.y));}`
      })
    )
    plume.rotation.x = -Math.PI / 2
    plume.position.z = 0.875
    jet.add(plume)
    if (hero) light(body, 0xff2410, k * 0.7, 0.15, 2.66, 1.1, 0.12, 0.2)
  }
  const shadow = new T.Mesh(
    new T.PlaneGeometry(5.26, 8.9),
    new T.MeshBasicMaterial({
      map: glow,
      color: 0x010311,
      opacity: 1,
      transparent: true,
      depthWrite: false
    })
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.031
  root.add(shadow)
  root.userData = { jets, body }
  return root
}

// Body kits share the same attachment points on the original Tempest chassis.
export function configure(player, spec, id) {
  const { body } = player.userData
  body.scale.set(spec.width, spec.height, 1)
  const old = body.getObjectByName('kit')
  if (old) {
    old.traverse(o => {
      o.geometry?.dispose()
      o.material?.dispose()
    })
    old.removeFromParent()
  }
  body.traverse(o => {
    if (o.material?.isMeshPhysicalMaterial) o.material.color.setHex(spec.color)
  })
  const kit = new T.Group()
  kit.name = 'kit'
  body.add(kit)
  const color = spec.color,
    trim = [
      0xffffff, 0x083951, 0x171525, 0xfc5117, 0x32ffd1, 0x337aff, 0x202128,
      0x172324, 0xffa316
    ][id]
  function piece(x, y, z, w, h, d, c = trim) {
    const part = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({ color: c, roughness: 0.25, metalness: 0.38 })
    )
    part.position.set(x, y, z)
    kit.add(part)
    return part
  }
  if (!id) return
  for (const side of [-1, 1]) {
    piece(side * 1.11, 0.245, 0, 0.16, 0.15, 2.17)
    if ([1, 3, 4, 6, 8].includes(id)) {
      piece(side * 0.83, 1.34, 1.941, 0.06, 0.31, 0.13, 0x161622)
      piece(side * 1.152, 1.46, 1.94, 0.055, 0.23, 0.49, color).rotation.z =
        side * 0.26
    }
    if ([2, 4, 7, 8].includes(id)) {
      piece(side * 1.06, 1.08, 1.54, 0.054, 0.31, 0.73).rotation.z = side * 0.26
      piece(side * 0.9, 0.25, 2.295, 0.45, 0.07, 0.21, color)
    }
    if ([3, 5, 7].includes(id)) {
      piece(side * 0.53, 1.52, -0.04, 0.064, 0.13, 1.33, 0x13151a)
      piece(side * 0.52, 1.12, 2.05, 0.12, 0.07, 0.13)
    }
  }
  if ([1, 3, 4, 6, 8].includes(id)) piece(0, 1.49, 1.95, 2.34, 0.063, 0.27)
  if ([2, 5, 6, 8].includes(id)) {
    piece(-0.21, 1.47, 0.01, 0.49, 0.135, 0.62, color)
    piece(-0.21, 1.48, 0.328, 0.37, 0.069, 0.024, 0x101018)
  }
  if (id === 3 || id === 7) piece(0, 1.611, -0.03, 1.29, 0.093, 0.13)
  if (id === 5) piece(0, 1.625, 0.37, 1.16, 0.08, 0.1)
}
export function tireMist(player) {
  const smoke = new T.Group()
  player.add(smoke)
  const puffs = []
  for (let i = 0; i < 22; i++) {
    const p = light(smoke, 0xd0edff, 0, 0, 0, 1, 1, 0)
    puffs.push(p)
  }
  return (time, amount) => {
    smoke.visible = amount > 0
    if (!smoke.visible) return
    puffs.forEach((p, i) => {
      const u = (time * 2.5 + i * 0.281) % 1,
        side = i % 2 ? 1 : -1
      p.position.set(side * (1 + u * 0.5), 0.13 + u * 0.4, 1.69 + u * 2.4)
      p.scale.setScalar(0.5 + u * 1.3)
      p.material.opacity = amount * (1 - u) * 0.29
    })
  }
}
