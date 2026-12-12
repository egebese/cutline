import * as T from 'three'

// Periodic noise with independent octaves for moving mist, aggregate and wetness.
export function noiseMap() {
  const N = 256
  const values = new Float32Array(N * N)
  let seed = 1839
  for (let k = 4; k <= 128; k *= 2) {
    const grid = Float32Array.from({ length: k * k }, () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647 - 0.5
    })
    const at = (x, y) => grid[(x % k) + (y % k) * k]
    const ease = (x) => x * x * (3 - 2 * x)
    for (let i = 0; i < values.length; i++) {
      const x = ((i % N) * k) / N,
        y = (Math.floor(i / N) * k) / N
      const u = Math.floor(x),
        v = Math.floor(y),
        a = ease(x - u),
        b = ease(y - v)
      const height =
        (1 - b) * ((1 - a) * at(u, v) + a * at(u + 1, v)) +
        b * ((1 - a) * at(u, v + 1) + a * at(u + 1, v + 1))
      values[i] += height * Math.pow(4 / k, 0.83)
    }
  }
  const bytes = Uint8Array.from(values, (x) => Math.max(0, Math.min(255, 127 + 204 * x)))
  const texture = new T.DataTexture(bytes, N, N, T.RedFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

// Weathering the GLB surface before the standard direct lighting pass.
// The additional top coat uses a GGX distribution and a Schlick Fresnel term.
export function coat(shader, shared, vehicle = false) {
  Object.assign(shader.uniforms, shared)
  shader.vertexShader =
    'varying vec3 cutWorld;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\ncutWorld=(modelMatrix*vec4(transformed,1.)).xyz;',
    )
  shader.fragmentShader =
    `uniform float wet,snow;
 uniform sampler2D giField,asphalt;
 varying vec3 cutWorld;
 ` +
    shader.fragmentShader
      .replace(
        '#include <lights_physical_fragment>',
        `
 vec3 upN=inverseTransformDirection(normal,viewMatrix);
 float top=smoothstep(.38,.98,upN.y);
 float speck=texture2D(asphalt,cutWorld.xz*1.8+cutWorld.y*.32).r;
 float settled=smoothstep(.47,.89,upN.y+(speck-.22)*1.14);
 float coverage=settled*smoothstep(.06,.85,snow)*smoothstep(.08,.31,cutWorld.y);
 coverage*=${vehicle ? '1.' : '.32*smoothstep(.85,1.49,cutWorld.y)'};
 metalnessFactor*=1.-coverage;
 roughnessFactor=mix(roughnessFactor,.95,coverage);
 float damp=wet*(.47+.53*top);
 roughnessFactor=mix(roughnessFactor,.21+.2*speck,damp*.77);
 diffuseColor.rgb=mix(diffuseColor.rgb*(1.-damp*.16),vec3(.54,.64,.78),coverage*.97);
 #include <lights_physical_fragment>
 `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
 vec3 bounced=texture2D(giField,vec2(.5+cutWorld.x/24.,1.+cutWorld.z/32.)).rgb;
 outgoingLight+=2.*bounced*bounced*diffuseColor.rgb*(.22-.14*upN.y);
 vec3 V=normalize(cameraPosition-cutWorld);
 vec3 L=normalize(vec3(-.34,.79,-.42));
 float vh=clamp(dot(V,normalize(L+V)),0.,1.);
 float nh=max(0.,dot(upN,normalize(V+L)));
 float nv=max(.01,dot(upN,V)),nl=max(0.,dot(upN,L));
 float a2=.031;
 float denom=nh*nh*(a2-1.)+1.;
 float D=a2/(3.14159*denom*denom);
 float F=.021+.979*pow(1.-vh,5.);
 float vis=.25/((nv*.88+.12)*(nl*.88+.12));
 outgoingLight+=damp*D*F*vis*nl*vec3(.78,.88,1.);
 // Diffuse ice crystals mask the warm paint and its reflected sky.
 outgoingLight=mix(outgoingLight,vec3(.33,.413,.53)*(.36+.69*top+.65*speck),coverage*.66);
 #include <opaque_fragment>
 `,
      )
}
