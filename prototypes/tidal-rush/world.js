import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { gate, deadline } from './race.js'
import horizonUrl from './horizon.webp'
import canyonUrl from './canyon.webp'
import auroraUrl from './aurora.webp'
import coral from './coral.webp'
import storm from './storm.webp'
import ice from './ice.webp'
import lava from './lava.webp'
const skies = await Promise.all(
  [horizonUrl, canyonUrl, auroraUrl, coral, storm, ice, lava].map(url =>
    new T.TextureLoader().loadAsync(url)
  )
)
for (const sky of skies) sky.wrapS = T.MirroredRepeatWrapping
import rockUrl from './basalt.webp'
const rockMap = await new T.TextureLoader().loadAsync(rockUrl)
rockMap.wrapS = rockMap.wrapT = T.MirroredRepeatWrapping
rockMap.anisotropy = 8
let seed = 17
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const black = 0x111528,
  white = 0xfff8e5
function mesh(parent, g, m, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(g, m)
  parent.add(obj)
  obj.position.set(x, y, z)
  return obj
}
const paint = color =>
  new T.MeshPhongMaterial({ color, shininess: 28, side: T.DoubleSide })
const flat = color => new T.MeshBasicMaterial({ color, side: T.DoubleSide })
const cube = new T.BoxGeometry()
function box(parent, c, x, y, z, w, h, d, r = 0) {
  const obj = mesh(
    parent,
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : cube,
    c.isMaterial ? c : paint(c),
    x,
    y,
    z
  )
  if (!r) obj.scale.set(w, h, d)
  return obj
}
// Bake static pieces sharing a material into a single draw.
function batch(group) {
  const sets = new Map()
  for (const obj of [...group.children]) {
    if (!obj.isMesh || obj.material.isShaderMaterial) continue
    const m = obj.material,
      key =
        m.type +
        m.color.getHexString() +
        ':' +
        Math.floor(-obj.position.z / 160)
    if (!sets.has(key)) sets.set(key, { m, parts: [] })
    obj.updateMatrix()
    const g = obj.geometry.index
      ? obj.geometry.toNonIndexed()
      : obj.geometry.clone()
    g.deleteAttribute('uv')
    g.applyMatrix4(obj.matrix)
    sets.get(key).parts.push(g)
    group.remove(obj)
  }
  for (const { m, parts } of sets.values())
    mesh(group, mergeGeometries(parts), m)
}
const noise = `
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float n(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
float fb(vec2 p){return .54*n(p)+.28*n(p*2.1)+.13*n(p*4.3)+.05*n(p*9.);}
`
function shader(time, frag) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time, horizon: { value: null } },
    vertexShader: `
 varying vec3 p; varying vec2 st;
 void main(){st=uv;p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p; varying vec2 st; uniform float time;uniform sampler2D horizon;${noise}
 void main(){${frag}gl_FragColor=sRGBTransferEOTF(vec4(col,1.));}`
  })
}
function strip(parent, start, end, steps, point, mat) {
  const positions = [],
    uv = [],
    index = []
  for (let i = 0; i <= steps; i++) {
    const s = start + ((end - start) * i) / steps
    for (let j = 0; j < 2; j++) {
      positions.push(...point(s, j))
      uv.push(j, s / 12)
    }
    let k = i * 2
    if (i) index.push(k - 2, k - 1, k, k, k - 1, k + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return mesh(parent, g, mat)
}
function asphalt(night, desert) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 768
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#47485b'
  ctx.fillRect(0, 0, 512, 768)
  for (let i = 0; i < 45000; i++) {
    const x = rand() * 512
    ctx.fillStyle = rand() > 0.5 ? '#f4e2ca22' : '#13163336'
    ctx.fillRect(x, rand() * 768, 1 + rand() * 2, rand() * 6)
  }
  for (let i of [89, 183, 329, 423]) {
    const grad = ctx.createLinearGradient(i - 38, 0, i + 38, 0)
    grad.addColorStop(0, '#12152b00')
    grad.addColorStop(0.5, '#12152b55')
    grad.addColorStop(1, '#12152b00')
    ctx.fillStyle = grad
    ctx.fillRect(i - 38, 0, 76, 768)
  }
  ctx.fillStyle = '#e7e3d7'
  ctx.fillRect(251, 0, 10, 268)
  const map = new T.CanvasTexture(c)
  map.wrapT = T.RepeatWrapping
  map.anisotropy = 8
  const mat = shader(
    { value: 0 },
    `
 vec3 d=normalize(p-cameraPosition);
 vec3 base=texture2D(roadMap,st).rgb;
 float grain=n(p.xz*vec2(52.,11.))-.5;
 float wet=fb(p.xz*vec2(2.5,.84));
 vec2 uv=vec2(.5+atan(d.x,-d.z)*.47,.269-asin(d.y)*.88);
 vec3 reflection=texture2D(horizon,uv+vec2(.16*grain,.25*wet-.17)).rgb;
 float strength=smoothstep(.42,.78,wet)*.39+.065;
 vec3 col=mix(base*.92,reflection,strength)+grain*.055;
 ${
   night
     ? `
 col*=vec3(.48,.53,.89);
 float lamp=pow(.5+.5*cos(p.z*.314),7.);
 col+=vec3(.022,.25,.32)*lamp*wet;
 col+=vec3(.4,.036,.31)*smoothstep(.49,.93,wet);
 col+=vec3(.22,.32,.49)*exp(-abs(d.x)*5.)*smoothstep(.1,.35,-d.y);
 `
     : desert
       ? `
 col*=vec3(1.31,.86,.62);
 col+=vec3(.51,.19,.055)*pow(max(dot(d,normalize(vec3(.6,-.12,-1.))),0.),32.)*wet;
 `
       : ''
 }

 float gateDist=min(min(abs(p.z+58.),abs(p.z+474.)),min(abs(p.z+874.),min(abs(p.z+1246.),abs(p.z+1480.))));
 col*=mix(vec3(.49,.54,.68),vec3(1.),smoothstep(.7,1.2,gateDist));
 float edge=abs(st.x-.5)*2.;
 col*=.93+.07*smoothstep(.0,.13,1.-edge);
 col*=.93+.07*smoothstep(.0,.11,min(st.x,1.-st.x));
 col=mix(col,${night ? 'vec3(.03,.08,.24)' : desert ? 'vec3(.95,.47,.24)' : 'vec3(.64,.74,.94)'},smoothstep(60.,240.,length(p-cameraPosition)));
 `
  )
  mat.uniforms.roadMap = { value: map }
  mat.fragmentShader = 'uniform sampler2D roadMap;' + mat.fragmentShader

  return mat
}
export function world(scene, course) {
  const { id, center, height, lane, finish } = course
  seed = 17 + id
  const { theme, family } = course
  const shore = id === 0,
    desert = family === 1,
    night = family === 2
  const frozen = theme === 'snow',
    fire = theme === 'lava',
    tropical = theme === 'palm',
    dusk = theme === 'rain'
  const accent = [
    0xffb331, 0xffb85c, 0xfb38de, 0x12eed1, 0xffbf2c, 0x31d3ff, 0xff4114,
    0x98ffff, 0xffdc70, 0xff2583, 0x89ff19, 0xf5adff
  ][id]
  const edgeColor = side =>
    side < 0 ? accent : night ? 0x31faff : desert ? 0xff6726 : 0xf69f22
  scene.environmentIntensity = night ? 0.18 : 0.44
  scene.fog = new T.FogExp2(
    frozen
      ? 0xd6eaff
      : fire
        ? 0x802015
        : dusk
          ? 0x485a70
          : night
            ? 0x101944
            : desert
              ? 0xfeb06a
              : 0xbcdffc,
    theme === 'dust' ? 0.009 : 0.0052
  )
  scene.add(new T.HemisphereLight(0xfffaff, 0x909dc7, 0.82))
  const sun = new T.DirectionalLight(
    fire
      ? 0xff481b
      : frozen
        ? 0xafddff
        : night
          ? 0x50caff
          : desert
            ? 0xffad65
            : 0xffe3bc,
    night ? 1.68 : 3.75
  )
  sun.position.set(52, 36, -37)
  scene.add(sun)
  const rim = new T.DirectionalLight(
    night ? 0xff27ad : 0xffc06a,
    night ? 2.65 : 1.12
  )
  rim.position.set(-40, 9, 12)
  scene.add(rim)
  const fill = new T.PointLight(night ? 0x008aff : 0xff9c4f, 0, 14)
  scene.add(fill)
  const time = { value: 0 }
  const weather = atmosphere(scene, theme)

  const sky = mesh(
    scene,
    new T.SphereGeometry(340, 32, 24),
    shader(
      time,
      `
 vec3 d=normalize(p-cameraPosition);
 vec3 col=texture2D(horizon,vec2(.5+atan(d.x,-d.z)*.47,.269+asin(d.y)*.88)).rgb;
 `
    )
  )
  sky.renderOrder = 9
  sky.material.depthWrite = false
  const sea = mesh(
    scene,
    new T.PlaneGeometry(1150, 1150),
    shader(
      time,
      `
 vec2 q=p.xz*vec2(.76,2.25);
 float f=fb(q+time*.56)+.26*n(q*3.-time);
 vec3 col=mix(vec3(.018,.13,.32),vec3(.035,.66,.82),f);
 col=mix(col,vec3(.93,1.,1.),smoothstep(.76,.975,f));
 ${desert ? `col=vec3(.64,.28,.13)*(.65+.48*fb(p.xz*.25));` : night ? `col*=vec3(.08,.14,.31); col+=vec3(.21,.07,.29)*pow(f,6.);` : `col+=vec3(.93,.74,.52)*smoothstep(.79,.99,f)*.46;`}
 vec3 d=normalize(p-cameraPosition);
 ${fire ? `col=mix(vec3(.12,.02,.06),vec3(1.,.28,.02),smoothstep(.43,.69,f));` : frozen ? `col=vec3(.62,.83,.99)*(.84+.24*f);` : dusk ? `col*=vec3(.44,.56,.67);` : tropical ? `col+=vec3(.0,.23,.07);` : ''}
 col=mix(col,texture2D(horizon,vec2(.5+atan(d.x,-d.z)*.47,.269+asin(d.y)*.88)).rgb,smoothstep(35.,165.,length(cameraPosition-p)));
 `
    ),
    0,
    desert ? -16 : shore ? -1.56 : -3.25,
    0
  )
  sea.renderOrder = 8
  sea.rotation.x = -Math.PI / 2
  const road = asphalt(night || dusk, desert && !frozen),
    rotors = []
  const staticGroup = new T.Group()
  scene.add(staticGroup)
  const prop = (...args) => box(staticGroup, ...args)
  for (let side of [-1, 1]) {
    const at = s => lane(s, side),
      y = s => height(s, side)
    for (let a = -20; a < finish + 60; a += 80) {
      const ribbon = (offset, width, h, material) =>
        strip(
          scene,
          a,
          a + 80,
          80,
          (s, j) => [at(s) + offset + (j - 0.5) * width, y(s) + h, -s],
          material
        )
      ribbon(0, 8, 0, road)
      ribbon(side * 3.43, 0.17, 0.016, flat(white))
      ribbon(side * 3.8, 0.4, 0.012, flat(edgeColor(side)))
      strip(
        scene,
        a,
        a + 80,
        80,
        (s, j) => [at(s) + side * 4, y(s) - 0.8 + j * 1.48, -s],
        paint(night ? 0x221d43 : desert ? 0xad613e : 0xbfc4ce)
      )
      ribbon(side * 4, 0.29, 0.68, night ? flat(edgeColor(side)) : paint(white))
      if (night) ribbon(side * 3.23, 0.055, 0.019, flat(edgeColor(side)))
    }
    for (let s = 0; s < finish + 40; s += 8) {
      prop(
        flat(s % 16 ? 0xffb21c : white),
        at(s) + side * 3.94,
        y(s) + 0.48,
        -s,
        0.18,
        0.16,
        1.9
      ).rotation.y = -Math.atan(at(s + 0.5) - at(s - 0.5))
      if (((s > 180 && s < 400) || desert || night) && s % 24 === 0)
        prop(0x727992, at(s), y(s) - 22, -s, 2, 43, 2)
    }
    if (shore)
      strip(
        scene,
        181,
        399,
        160,
        (s, j) => [at(s) - side * 4, y(s) - 0.7 + j * 1.3, -s],
        paint(0x65708a)
      )
    if (shore)
      strip(
        scene,
        181,
        399,
        160,
        (s, j) => [at(s) - side * 4 + j * 0.19, y(s) + 0.6, -s],
        flat(0xffb116)
      )
  }
  if (shore)
    for (let s = 0; s < 14; s++)
      prop(
        s % 2 ? black : 0xffbf14,
        0,
        0.075 + s * 0.092,
        -181,
        1.9 - s * 0.12,
        0.095,
        1
      )
  if (shore)
    for (let s = 189; s < 284; s += 9)
      for (const k of [-1, 1]) {
        const arrow = prop(
          flat(0x50ffce),
          lane(s, 1) + k * 1.25,
          height(s, 1) + 0.045,
          -s,
          2.93,
          0.02,
          0.64
        )
        arrow.rotation.y = -k * 0.5
      }
  // Boost strips follow the local grade including the crown of a hill.
  for (const [at, x] of course.pads) {
    const bad = -Math.sign(x)
    const y = height(at, 1),
      mid = center(at)
    prop(black, mid, y + 5.68, -at, 0.2, 1.58, 0.24)
    for (const k of [-1, 1]) {
      const signColor = flat(k === bad ? 0xff3639 : 0x38ffb6)
      prop(black, mid + 4 * k, y + 5.68, -at, 8.1, 1.54, 0.38)
      prop(signColor, mid + 4 * k, y + 4.87, -at, 7.95, 0.12, 0.42)
      prop(black, mid + 8 * k, y + 2.98, -at, 0.36, 6.1, 0.48)
      for (const direction of [-1, 1]) {
        for (const offset of [-2, 0, 2]) {
          prop(
            signColor,
            mid + 4 * k + offset + (k === bad ? 0 : 0.29 * direction),
            y + 5.68,
            -at + 0.24,
            k === bad ? 1.44 : 0.92,
            0.2,
            0.06
          ).rotation.z = (k === bad ? 0.78 : -0.79) * direction
        }
      }
    }
    for (let j = 0; j < 6; j++) {
      const station = at - 2 * j
      strip(
        scene,
        station,
        station + 0.72,
        1,
        (s, u) => [center(s) + bad * (0.3 + u * 7.5), height(s, 1) + 0.042, -s],
        flat(0xff3732)
      )
    }
    for (const side of [-1, 1])
      for (let n = 0; n < 5; n++) {
        strip(
          scene,
          0,
          1,
          6,
          (u, j) => {
            const s = at - 5 + n * 2.4 - u * 1.36 + j * 0.77
            return [
              center(s) + x + side * u * 1.95,
              height(s, side) + 0.046,
              -s
            ]
          },
          flat(n % 2 ? 0xbcfff4 : 0x26ffb4)
        )
      }
  }
  const endY = height(finish, 1)
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 3; j++)
      prop(
        (i + j) % 2 ? black : white,
        center(finish - j) - 7.5 + i,
        height(finish - j, 1) + 0.085,
        -finish + j,
        1,
        0.031,
        1
      )
  for (const side of [-1, 1])
    prop(black, center(finish) + 8 * side, endY + 4, -finish, 0.5, 8, 0.5)
  prop(0xff8126, center(finish), endY + 7.6, -finish, 17, 1, 1)
  const basalt = shader(
    time,
    `
 vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
 vec3 weights=pow(abs(normal),vec3(4.));
 weights/=dot(weights,vec3(1.));
 vec3 tex=texture2D(cliff,p.zy*.067).rgb*weights.x+texture2D(cliff,p.xz*.067).rgb*weights.y+texture2D(cliff,p.xy*.067).rgb*weights.z;
 float lit=max(.0,dot(normal,normalize(vec3(1.,.62,-.68))));
 vec3 col=tex*(vec3(.55,.64,.94)+vec3(1.7,1.29,.84)*lit);
 col+=vec3(.022,.031,.075);
 ${desert ? `col=vec3(1.0,.41,.18)*(.2+tex.r*1.38)*(.72+.55*lit)*(.95+.11*sin(p.y*2.+sin(p.x*.8))); col+=vec3(.02,.0,.075);` : ''}
 ${frozen ? `col=mix(tex*vec3(.32,.51,.81),vec3(.94,.97,1.),smoothstep(.1,.52,normal.y+.21*tex.r));` : fire ? `col=tex*vec3(.44,.23,.31)+vec3(1.,.16,.02)*smoothstep(.48,.62,tex.r);` : ''}
 col=mix(col,${frozen ? 'vec3(.8,.89,.99)' : fire ? 'vec3(.43,.09,.11)' : desert ? 'vec3(.82,.39,.23)' : 'vec3(.68,.75,.93)'},smoothstep(33.,340.,length(cameraPosition-p))*.89);
 `
  )
  basalt.uniforms.cliff = { value: rockMap }
  basalt.fragmentShader = 'uniform sampler2D cliff;' + basalt.fragmentShader
  basalt.side = T.FrontSide
  const rock = new T.IcosahedronGeometry(1, 5)
  const points = rock.attributes.position
  for (let i = 0; i < points.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(points, i)
    const r =
      1 +
      0.18 * Math.sin(v.x * 28 + v.z * 14) +
      0.043 * Math.cos(v.z * 18 + v.y * 11)
    points.setXYZ(
      i,
      v.x * r,
      Math.sign(v.y) * Math.pow(Math.abs(v.y), 0.48) * (0.96 + 0.04 * r),
      v.z * r
    )
  }
  rock.computeVertexNormals()
  function island(x, z, r, h) {
    for (let i = 0; i < 3; i++) {
      const px = x + (rand() - 0.5) * r,
        pz = z + rand() * r,
        top = h * (0.53 + 0.46 * rand())
      const obj = mesh(staticGroup, rock, basalt, px, -3, pz)
      obj.rotation.y = rand() * 6
      obj.scale.set(0.51 * r, top + 3, r * 0.64)
      if (desert && !frozen) continue
      const cap = mesh(
        staticGroup,
        rock,
        paint(frozen ? 0xe7faff : i % 2 ? 0x85a631 : 0x638532),
        px,
        top * 0.894,
        pz
      )
      cap.scale.set(0.32 * r, top * 0.054, r * 0.39)
    }
  }
  function turbine(x, z, h) {
    mesh(
      staticGroup,
      new T.CylinderGeometry(0.43, 1, h + 3, 10),
      paint(white),
      x,
      h / 2 - 1.5,
      z
    )
    const rotor = new T.Group()
    rotor.position.set(x, h, z + 1.4)
    scene.add(rotor)
    rotors.push(rotor)
    box(rotor, white, 0, 0, 0, 1.9, 1.9, 2, 0.48)
    for (let i = 0; i < 3; i++) {
      const arm = new T.Group()
      rotor.add(arm)
      arm.rotation.z = (i * Math.PI * 2) / 3
      box(arm, white, 0, 7, 0, 1.13, 14, 0.31)
      box(arm, 0xff5016, 0, 15, 0, 1, 2, 0.32)
    }
  }
  if (family === 0) {
    for (let s = 0; s < finish + 230; s += 54) {
      const side = s < 400 || s % 108 ? -1 : 1
      const x = center(s) + side * (s < 170 ? 35 : s < 390 ? 53 : 63)
      island(x, -s, 18 + rand() * 6, 14 + rand() * 23)
      if (!tropical && s % 108 === 0) {
        if (s > 400) island(center(s) - side * 84, -s, 27, 17)
        turbine(center(s) - side * 84, -s, 43)
      }
    }
    if (shore) {
      island(1, -317, 10, 18)
      turbine(1, -317, 36)
      turbine(-43, -257, 44)
    }
  } else if (desert) {
    for (let s = 0; s < finish + 245; s += 32) {
      const k = s % 64 ? -1 : 1
      island(center(s) + k * 54, -s, 18, 12 + rand() * 36)
      island(center(s) - k * 86, -s, 29, 15 + rand() * 48)
    }
    if (!frozen)
      for (let s = 335; s < finish; s += 415) {
        for (const side of [-1, 1]) {
          const x = center(s) + side * 19
          const pillar = mesh(staticGroup, rock, basalt, x, 0, -s)
          pillar.scale.set(7, 41, 8)
        }
        const bridge = mesh(
          staticGroup,
          rock,
          basalt,
          center(s),
          height(s, 1) + 16,
          -s
        )
        bridge.scale.set(26, 6, 7)
      }
  } else {
    const windows = shader(
      time,
      `
    vec3 normal=abs(normalize(cross(dFdx(p),dFdy(p))));
    vec2 q=vec2(normal.x>.5?p.z:p.x,p.y)*vec2(.97,.66);
    float on=step(.42,hash(floor(q)));
    vec2 cell=abs(fract(q)-.5);
    float pane=(1.-step(.31,cell.x))*(1.-step(.24,cell.y));
    vec3 col=vec3(.045,.06,.16)+vec3(.02,.04,.1)*sin(p.y*.8)+on*pane*mix(vec3(.18,.66,.98),vec3(1.,.56,.4),hash(floor(q)*3.));
    col=mix(col,vec3(.08,.13,.32),smoothstep(30.,275.,distance(cameraPosition,p)));
   `
    )
    for (let s = 0; s < finish + 195; s += 19)
      for (const side of [-1, 1]) {
        const h = 9 + rand() * 56,
          w = 10 + rand() * 10
        const x = center(s) + side * (32 + rand() * 58)
        prop(windows, x, h / 2 - 3, -s, w, h + 6, 14)
        prop(flat(edgeColor(side)), x, h, -s, w, 0.32, 14.2)
        if (rand() > 0.55)
          prop(
            flat(edgeColor(side)),
            x - side * w * 0.5,
            h * 0.5,
            -s + 7.12,
            0.24,
            h,
            0.22
          )
      }
    for (
      let s = 90;
      s < finish;
      s += theme === 'sky' ? 60 : theme === 'tunnel' ? 12 : 20
    ) {
      const x = center(s),
        y = height(s, 1)
      const arc = mesh(
        staticGroup,
        new T.TorusGeometry(10, 0.18, 6, 48, Math.PI),
        flat(s % 80 < 40 ? accent : 0x28f5ff),
        x,
        y,
        -s
      )
      arc.rotation.y = -Math.atan((center(s + 1) - center(s - 1)) / 2)
      if (s % 100 === 10) {
        for (const k of [-1, 1])
          prop(black, x + k * 16, y * 0.5 + 3, -s, 1.3, y + 17, 4)
        prop(black, x, y + 11, -s, 35, 1, 5)
        prop(flat(0x785afe), x, y + 10.61, -s + 2.54, 35, 0.12, 0.09)
      }
    }
  }
  for (let s = shore ? 425 : 65; s < finish; s += 18) {
    const k = Math.sign(course.turn(s))
    if (Math.abs(course.turn(s)) < 0.0034) continue
    const x = center(s) - k * 8.5
    const base = height(s, 1)
    prop(black, x, base + 1.56, -s, 2.24, 1.4, 0.11)
    prop(black, x, base + 0.65, -s, 0.1, 1, 0.1)
    for (const side of [-1, 1])
      for (const offset of [-0.48, 0.38]) {
        prop(
          flat(0xffbd1f),
          x + offset,
          base + 1.56 + 0.26 * side,
          -s + 0.1,
          0.82,
          0.23,
          0.04
        ).rotation.z = -k * side * 0.81
      }
  }
  // Frequent near-field silhouettes and shadow bands carry speed through the straights.
  for (let s = 7; s < finish; s += 12)
    for (const side of [-1, 1]) {
      const x = lane(s, side) + side * 4.03,
        y = height(s, side)
      prop(black, x, y + 0.87, -s, 0.18, 0.66, 0.23)
      prop(flat(0xffeab7), x, y + 1.12, -s, 0.19, 0.14, 0.25)
      if (s % 60 === 7 && (s < 140 || s > 410)) {
        prop(black, x, y + 2.28, -s, 0.13, 4.56, 0.13)
        prop(
          side < 0 ? 0xff5824 : 0x089baf,
          x + side * 0.48,
          y + 3.2,
          -s,
          0.95,
          2.65,
          0.06
        )
        for (let j = 0; j < 3; j++)
          prop(
            flat(white),
            x + side * 0.48,
            y + 3.98 - j * 0.23,
            -s + 0.05,
            0.91,
            0.1,
            0.04
          ).rotation.z = side * 0.33
      }
    }
  for (const s of [58, 474, 874, 1246, 1480]) {
    if (course.pads.some(([at]) => Math.abs(s - at) < 55)) continue
    const x = center(s),
      base = height(s, 1)
    for (const side of [-1, 1]) {
      prop(black, x + side * 8.38, base + 3.63, -s, 0.7, 7.3, 0.86)
      prop(
        flat(0x45faff),
        x + side * 8.13,
        base + 3.4,
        -s + 0.46,
        0.2,
        5.7,
        0.025
      )
      prop(black, x + side * 7.24, base + 6.07, -s, 0.46, 3.6, 0.7).rotation.z =
        side * 0.77
    }
    prop(black, x, base + 7.34, -s, 17.6, 1.04, 0.89)
    for (let j = -6; j <= 6; j++)
      prop(
        flat(0x65ffe4),
        x + j * 1.18,
        base + 7.34,
        -s + 0.46,
        0.86,
        0.38,
        0.04
      )
  }
  if (tropical || frozen) {
    for (let s = 15; s < finish; s += 16) {
      const k = rand() > 0.5 ? 1 : -1,
        x = center(s) + k * (13 + rand() * 6),
        y = height(s, k)
      const h = 4 + rand() * 5
      prop(0x5f3824, x, y - 4, -s, 0.43, 8 + h * 2, 0.42)
      if (frozen) {
        for (let i = 0; i < 3; i++)
          mesh(
            staticGroup,
            new T.ConeGeometry(2.4 - i * 0.49, 4, 8),
            paint(i === 2 ? 0xe6f3ff : 0x18464c),
            x,
            y + h - 4 + i * 1.8,
            -s
          )
      } else {
        for (let i = 0; i < 8; i++) {
          const theta = (i * Math.PI) / 4
          const leaf = mesh(
            staticGroup,
            new T.SphereGeometry(1, 7, 4),
            paint(i % 2 ? 0x4f941e : 0x93bd2f),
            x + 2 * Math.sin(theta),
            y + h,
            -s + 2 * Math.cos(theta)
          )
          leaf.scale.set(0.63, 0.23, 2.54)
          leaf.rotation.order = 'YXZ'
          leaf.rotation.y = theta
          leaf.rotation.x = 0.34 * Math.sin(i * 7)
        }
      }
    }
  }
  if (theme === 'tunnel' || theme === 'neon') {
    for (let s = 30; s < finish; s += 10) {
      if (s % 530 > 217) continue
      const x = center(s),
        y = height(s, 1)
      prop(0x0b183f, x, y + 11.4, -s, 33, 0.75, 10.5)
      for (const k of [-1, 1]) {
        prop(0x101127, x + k * 13, y + 4, -s, 1.5, 15, 10.5)
        prop(flat(edgeColor(k)), x + k * 6, y + 10.91, -s, 7, 0.15, 0.48)
      }
    }
  }
  batch(staticGroup)
  // A curling cross-section runs along the shortcut. Move it inland at high tide.
  const wave = mesh(
    scene,
    new T.PlaneGeometry(1, 1, 40, 96),
    shader(
      time,
      `
 float h=st.x;
 vec2 q=vec2(p.z*1.45,h*13.);
 float f=fb(q+vec2(.2,-1.)*time)+.23*n(q*4.-time*2.);
 vec3 col=mix(vec3(.008,.18,.41),vec3(.03,1.,.93),h*.68+f*.47);
 col=mix(col,vec3(.90,.99,1.),smoothstep(.94,1.05,h+f*.33)+.68*smoothstep(.72,.97,f)+.6*smoothstep(.85,1.,1.-h+f*.16));
 `
    )
  )
  const foamGeometry = new T.BufferGeometry()
  const foamPositions = new T.BufferAttribute(new Float32Array(5400), 3)
  foamGeometry.setAttribute('position', foamPositions)
  const spray = new T.Points(
    foamGeometry,
    new T.PointsMaterial({
      size: 0.138,
      color: 0xf3ffff,
      transparent: true,
      opacity: 0.74,
      depthWrite: false
    })
  )
  spray.frustumCulled = false
  scene.add(spray)
  const pos = wave.geometry.attributes.position,
    uv = wave.geometry.attributes.uv
  wave.frustumCulled = false
  scene.traverse(obj => {
    if (obj.material?.uniforms?.horizon)
      obj.material.uniforms.horizon.value = skies[course.sky]
  })
  return (camera, t, raceTime) => {
    fill.position.copy(camera.position)
    fill.position.x += 3
    fill.position.z -= 5
    fill.position.y += 2
    fill.intensity = night ? 80 + 44 * Math.cos(camera.position.z * 0.314) : 12
    time.value = t
    weather?.(camera, t)
    sky.position.copy(camera.position)
    sea.position.z = camera.position.z
    rotors.forEach((obj, i) => {
      obj.visible = Math.abs(camera.position.z - obj.position.z) < 340
      obj.rotation.z = t * 0.65 + i
    })
    // In Tsunami Run the surf breaks across the red half of each gate.
    const breaker =
      theme === 'surf' &&
      course.pads.find(([at]) => at + 90 > -camera.position.z)
    const side = breaker ? -Math.sign(breaker[1]) : 1
    const peak = breaker ? breaker[0] : gate
    wave.visible = spray.visible =
      !!breaker || (shore && camera.position.z > -382)
    if (!wave.visible) return
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i),
        s = peak - 98 + uv.getY(i) * 182
      const envelope = Math.sin(Math.PI * uv.getY(i)) ** 0.74
      const crash =
        (breaker
          ? 0.65 + 0.14 * Math.sin(t * 4)
          : Math.min(1, Math.max(0, (raceTime - deadline + 0.35) * 1.65))) *
        Math.exp(-(((s - peak) / 17) ** 2))
      const x =
        lane(s, side) +
        side *
          (5 +
            Math.sin(u * 4) * 5.2 +
            (1 - envelope) ** 3 * 31 +
            Math.sin(s * 0.28 + t) * 0.52 -
            crash * 10)
      const y =
        -1.68 +
        envelope *
          (17 +
            Math.sin(s * 0.24 + t * 2) +
            Math.sin(s * 0.8 + t) * 0.78 +
            Math.sin(s * 1.84 - t) * 0.35) *
          Math.sin(u * 1.94) *
          (1 - 0.78 * crash)
      pos.setXYZ(i, x, y, -s)
    }
    for (let i = 0; i < foamPositions.count; i++) {
      const idx = (i % 96) * 41 + 40
      const phase = (t * 1.4 + i * 0.737) % 1
      foamPositions.setXYZ(
        i,
        pos.getX(idx) - side * phase * phase * 4,
        pos.getY(idx) + phase * (3 + Math.sin(i * 14) * 4) - phase * phase * 9,
        pos.getZ(idx) + Math.cos(i * 47) * 1.6
      )
    }
    foamPositions.needsUpdate = true
    pos.needsUpdate = true
  }
}

function atmosphere(scene, theme) {
  const color = {
    snow: 0xeafaff,
    dust: 0xffc46a,
    rain: 0xcedeef,
    lava: 0xff6a08,
    tunnel: 0x51fde4
  }[theme]
  if (!color) return
  const wet = theme === 'rain' || theme === 'tunnel'
  const p = new T.BufferAttribute(new Float32Array((wet ? 6 : 3) * 900), 3)
  const g = new T.BufferGeometry()
  g.setAttribute('position', p)
  const cloud = wet
    ? new T.LineSegments(
        g,
        new T.LineBasicMaterial({ color, transparent: true, opacity: 0.26 })
      )
    : new T.Points(
        g,
        new T.PointsMaterial({
          color,
          size: theme === 'dust' ? 0.12 : 0.063,
          opacity: 0.76,
          transparent: true
        })
      )
  cloud.frustumCulled = false
  scene.add(cloud)
  return (camera, t) => {
    cloud.position.copy(camera.position)
    for (let j = 0; j < 900; j++) {
      const i = wet ? j * 2 : j
      const x = ((j * 4.579 + t * (theme === 'dust' ? 18 : 2)) % 46) - 23
      const y =
        ((j * 8.36 + 100000 + t * (theme === 'lava' ? 4 : wet ? -26 : -3)) %
          21) -
        6
      const z = -((j * 12.731 + 100000 + camera.position.z) % 52) - 1
      p.setXYZ(i, x, y, z)
      if (wet) p.setXYZ(i + 1, x - 0.14, y + 0.72, z - 0.85)
    }
    p.needsUpdate = true
  }
}

// Keep only the selected track resident. Vehicle models and shared sky maps live across races.
export function disposeWorld(scene) {
  const geometries = new Set(),
    materials = new Set()
  scene.traverse(o => {
    if (o.geometry && o.geometry !== cube) geometries.add(o.geometry)
    if (o.material) materials.add(o.material)
  })
  for (const g of geometries) g.dispose()
  for (const m of materials) {
    m.uniforms?.roadMap?.value.dispose()
    m.dispose()
  }
  scene.clear()
}
