import * as T from 'three'
import { driveAt } from './drive'

// Positions in the original, unscaled mesh are X rearward, Y up, Z across.
export function vehicleLights(shader, shared) {
  shader.uniforms.tailPower = shared.tailPower
  shader.uniforms.headPower = shared.headPower
  shader.vertexShader =
    'varying vec3 chassis;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      'chassis=position*4.45+vec3(0.,.6637,0.);\n#include <project_vertex>',
    )
  shader.fragmentShader =
    'varying vec3 chassis;uniform float tailPower,headPower;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
   vec2 lensP=vec2(abs(chassis.z)-.454,chassis.y-.657);
   vec2 delta=abs(lensP)-vec2(.289,.027);
   float lensD=length(max(delta,0.))+min(max(delta.x,delta.y),0.)-.022;
   float lensMask=(1.-smoothstep(-.004,.003,lensD))*smoothstep(2.03,2.085,chassis.x);
   float center=1.-smoothstep(.003,.048,abs(lensP.y));
   float prism=.84+.16*cos(250.*lensP.x);
   float bars=.72+.28*smoothstep(.01,.018,abs(abs(lensP.x)-.1));
   outgoingLight+=tailPower*lensMask*prism*bars*vec3(1.55+2.2*center,.013+.046*center,.004+.01*center);
   // Four sealed beams. Radii and centres measured from the front orthographic view.
   float x=abs(chassis.z);
   vec2 lamp=vec2(min(abs(x-.547),abs(x-.726)),chassis.y-.628);
   float radius=length(lamp);
   float front=(1.-smoothstep(-2.058,-2.012,chassis.x))*(1.-smoothstep(.052,.068,radius));
   float emitter=.68+.1*cos(lamp.x*460.)+1.2*exp(-radius*radius*1200.);
   outgoingLight+=vec3(1.,.86,.58)*front*emitter*headPower*3.;
   #include <opaque_fragment>
 `,
    )
}

// Two banks of soft billboards are evaluated in the car's reference frame.
// Rewind vehicle travel at emission so a plume stays behind as the car departs.
export function carFX(root, noise) {
  const quad = new T.PlaneGeometry(1, 1)
  const count = 260
  const geo = new T.InstancedBufferGeometry()
  geo.index = quad.index
  geo.attributes = quad.attributes
  const puffs = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  const cloud = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  geo.setAttribute('puff', puffs)
  geo.setAttribute('cloud', cloud)
  let seed = 127
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const seeds = Array.from({ length: count }, () => [rng(), rng(), rng(), rng()])
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      noiseField: { value: noise },
      clock: { value: 0 },
      smokeTint: { value: new T.Color() },
      lamp: { value: 0 },
    },
    vertexShader: `
    attribute vec4 puff,cloud;
    varying vec2 st;
    varying vec4 mist;
    varying float altitude;
    void main(){
      st=position.xy*2.;
      mist=cloud;
      vec4 center=modelViewMatrix*vec4(puff.xyz,1.);
      center.xy+=puff.w*position.xy;
      altitude=puff.y+position.y*puff.w;
      gl_Position=projectionMatrix*center;
    }`,
    fragmentShader: `
    uniform sampler2D noiseField;
    uniform float clock,lamp;
    uniform vec3 smokeTint;
    varying vec2 st;
    varying vec4 mist;
    varying float altitude;
    void main(){
      vec2 uv=st*.34+mist.yz+vec2(clock*.035,-clock*.065);
      uv+=vec2(.11,.06)*(texture2D(noiseField,uv*2.+clock*.084).r-.5);
      float n=texture2D(noiseField,uv).r*.61+texture2D(noiseField,uv*2.81+.055*clock).r*.29+texture2D(noiseField,uv*6.1).r*.10;
      float alpha=(1.-smoothstep(.04,1.,dot(st,st)+1.06*(.48-n)))*smoothstep(.12,.72,n)*mist.x;
      vec3 tint=smokeTint*(.68+n*.55)+vec3(.31,.012,.003)*mist.w*lamp;
      gl_FragColor=vec4(tint,alpha*smoothstep(.0,.07,altitude));
    }`,
  })
  const fumes = new T.Mesh(geo, mat)
  fumes.frustumCulled = false
  fumes.renderOrder = 6
  root.add(fumes)
  const glowMat = new T.ShaderMaterial({
    uniforms: { power: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 uvGlow;void main(){
    uvGlow=position.xy*2.;
    vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
    p.xy+=position.xy*vec2(1.5,.64);
    gl_Position=projectionMatrix*p;
   }`,
    fragmentShader: `uniform float power;varying vec2 uvGlow;void main(){
    float d=dot(uvGlow,uvGlow);
    float falloff=exp(-5.5*d)*.17+exp(-10.*uvGlow.x*uvGlow.x-61.*uvGlow.y*uvGlow.y)*.26;
    gl_FragColor=vec4(1.,.011,.003,power*falloff);
   }`,
  })
  const headMat = glowMat.clone()
  headMat.vertexShader = headMat.vertexShader.replace('1.5,.64', '1.22,.89')
  headMat.fragmentShader = headMat.fragmentShader.replace('1.,.011,.003', '1.,.88,.65')
  for (const sign of [-1, 1]) {
    const beam = new T.Mesh(quad, headMat)
    beam.position.set(0.636 * sign, 0.628, 2.15)
    beam.renderOrder = 8
    root.add(beam)
    const glow = new T.Mesh(quad, glowMat)
    glow.position.set(0.455 * sign, 0.655, -2.17)
    glow.renderOrder = 8
    root.add(glow)
  }
  return (s, t, move, forward, params, idle = 0) => {
    const vehicle = s.cast[2]
    const power = params.tailPower
    glowMat.uniforms.power.value = power
    headMat.uniforms.power.value = params.headPower * (1.12 + params.haze)
    fumes.visible = vehicle.exhaust > 0 || (vehicle.drive > 0 && vehicle.burnout > 0)
    if (!fumes.visible) return
    mat.uniforms.clock.value = t + idle
    mat.uniforms.lamp.value = power
    mat.uniforms.smokeTint.value
      .setRGB(
        ...[
          [0.42, 0.39, 0.36],
          [0.33, 0.38, 0.46],
          [0.25, 0.31, 0.35],
        ][s.place],
      )
      .multiplyScalar((1 - params.night * 0.56) * (1 + 0.66 * params.flash))
    for (let j = 0; j < count; j++) {
      const tyre = j < 160
      const side = j % 2 ? 1 : -1
      const [a, b, c, d] = seeds[j]
      const lifetime = tyre ? 1.72 + 0.82 * a : 0.87 + 0.54 * a
      const age = (t + (tyre ? 0 : idle) + b * lifetime) % lifetime,
        life = age / lifetime
      const born = t - age
      const then = driveAt(vehicle, s.seconds, Math.max(0, born))
      const source = tyre
        ? then.slip * (1 - 0.64 * params.wet) * (1 - 0.86 * params.snow)
        : (vehicle.exhaust / 75) *
          (0.93 + 0.46 * then.slip + 0.24 * Math.min(1, then.speed)) *
          (0.79 + 0.21 * Math.sin(22 * (born + idle) + side))
      const alpha =
        tyre && born < 0 ? 0 : source * (tyre ? 0.139 : 0.164) * (1 - life) ** 1.45 * Math.min(1, age * 14)
      const x =
        side * (tyre ? 0.815 : 0.5) +
        (c - 0.5) * (0.052 + age * (tyre ? 0.95 : 0.46)) +
        age * (0.12 + 0.14 * Math.sin(born * 2.7))
      const y =
        (tyre ? 0.108 : 0.3) +
        age * (tyre ? 0.18 + 0.34 * c : 0.2 + 0.22 * c) +
        0.06 * Math.sin(age * 4 + d * 6) * age
      const z =
        (tyre ? -1.23 : -2.19) -
        age * (tyre ? 0.18 + 0.88 * d : 0.83 + 0.56 * d) +
        forward * (then.travel - move.travel)
      const size = tyre ? 0.27 + age * (0.77 + 0.54 * a) : 0.094 + age * (0.53 + 0.32 * a)
      puffs.setXYZW(j, x, y, z, size)
      cloud.setXYZW(j, alpha, c, d, Math.max(0, 1 - Math.abs(z + 2.19) * 1.5))
    }
    cloud.needsUpdate = puffs.needsUpdate = true
  }
}
