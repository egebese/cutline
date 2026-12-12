import * as T from 'three'

// Seeded world-space trajectories. A shot renders identically in preview, when scrubbing and offline.
export function precipitation(shared) {
  const g = new T.InstancedBufferGeometry()
  const quad = new T.PlaneGeometry(1, 1)
  g.index = quad.index
  g.attributes = quad.attributes
  const count = 38000
  let seed = 17311
  const numbers = Float32Array.from({ length: count * 4 }, () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  })
  g.setAttribute('randoms', new T.InstancedBufferAttribute(numbers, 4))
  const mat = new T.ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute vec4 randoms;
      uniform float uTime,wet,snow,night,flash,waterLevel,focus;
      uniform int place;
      varying vec2 q;
      varying vec4 light;
      varying float flake;
      void main(){
        q=position.xy*2.;
        vec4 r=randoms;
        bool icy=snow>0.;
        float d=1.+pow(r.z,1.34)*26.;
        float t=uTime+1.;
        float speed=icy?(.52+r.a*.83):(7.6+r.a*4.3);
        float height=max(5.,d*.6);
        float y=mod(r.y*height-speed*t,height);
        float drift=(icy?.24+.19*r.x:1.26+.24*r.y)*t+.24*sin(t*.9+.23*d);
        float flutter=icy?.25*sin(t*(1.2+r.a)+r.y*74.)+.075*sin(3.*t+d):0.;
        float span=1.82*d+2.;
        float x=mod(r.x*span+drift+flutter,span)-span*.5;
        vec3 pos=vec3(x,y,-d);
        float outOfFocus=clamp(abs(1./d-1./max(4.,focus))*2.,0.,1.);
        float size=icy?mix(.003,.019,r.w*r.w):.0011+.0018*r.a;
        float width=size+.0011*d+outOfFocus*(icy?.012:.005);
        float streak=speed*(.004+.007*r.x);
        pos.xy+=icy?position.xy*width*vec2(.71+.21*sin(4.3*t+r.z*70.),1.):vec2(position.x*width-position.y*streak*(.135+.042*sin(t*.9+d*.23)),position.y*streak);
        float edge=smoothstep(waterLevel,waterLevel+.065,y)*(1.-smoothstep(17.,27.,d));
        vec3 hue=mix(vec3(.85,.91,1.),vec3(.62,.76,1.),night);
        if(place==2) hue=mix(vec3(.48,.97,1.),vec3(1.,.5,.66),smoothstep(-2.,4.,x));
        float opacity=icy?.30+.63*r.x:.067+.24*r.y*r.y;
        opacity*=edge*(1.-.6*outOfFocus)*(.5+.5*max(snow,wet));
        light=vec4(hue*(.74+flash),opacity);
        flake=icy?1.:0.;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      varying vec2 q;
      varying vec4 light;
      varying float flake;
      void main(){
        float alpha=flake>.5?1.-smoothstep(.07,1.,dot(q,q)):
          (1.-smoothstep(.0,.95,abs(q.x)))*(1.-smoothstep(.2,1.,abs(q.y)));
        gl_FragColor=vec4(light.rgb,alpha*light.a);
      }`,
  })
  const mesh = new T.Mesh(g, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 10
  return mesh
}

// Short-lived sheets of atomised water trail each rear tyre on wet roads.
export function tyreSpray() {
  const g = new T.BufferGeometry()
  let seed = 33035
  const points = Float32Array.from({ length: 1400 * 3 }, () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  })
  g.setAttribute('position', new T.BufferAttribute(points, 3))
  const uniforms = { time: { value: 0 }, strength: { value: 0 }, pixels: { value: 720 } }
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    transparent: true,
    vertexShader: `
      uniform float time,strength,pixels;
      varying float a;
      void main(){
        float phase=fract(time*1.62+position.z);
        float side=position.x<.5?-1.:1.;
        float size=position.y*position.y;
        float x=side*(.81+(fract(position.x*2.)-.36)*(.24+phase));
        float life=phase*(1.-phase);
        vec3 v=vec3(x,.052+life*(.28+1.75*size),-1.13-phase*(.57+strength*2.9));
        vec4 pos=modelViewMatrix*vec4(v,1.);
        gl_Position=projectionMatrix*pos;
        gl_PointSize=clamp((.009+size*.085)*pixels/-pos.z,1.,34.);
        a=.17*strength*(1.-phase)*(1.-.68*size);
      }`,
    fragmentShader: `
      varying float a;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(.46,.52,.61,a*(1.-smoothstep(0.,1.,dot(p,p))));
      }`,
  })
  const mesh = new T.Points(g, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 7
  return mesh
}
