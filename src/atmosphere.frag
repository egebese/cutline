// Half-resolution single scattering. Ray length ends at the first opaque surface.
// RGB holds pre-integrated in-scattering, A holds transmittance.
uniform sampler2D distances, turbulence;
uniform vec3 eye, mistTint;
uniform float uTime, haze, night, flash, fov, lineY, centerX;
uniform int place;
varying vec2 st;
float lightFalloff(vec3 delta,float radius){
  return 1./(1.+dot(delta,delta)*radius);
}
void main(){
  float z=texture2D(distances,st).r;
  vec3 ray=vec3((st-vec2(centerX,lineY))*fov*vec2(1.77778,1.),-1.);
  float lengthZ=min(58.,10./(100.-99.9*z));
  float dt=lengthZ/12.;
  vec3 sun=normalize(vec3(-.38,.14,-1.));
  float phase=pow(max(dot(normalize(ray),sun),0.),28.);
  float trans=1.;
  vec3 result=vec3(0.);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  for(int i=0;i<12;i++){
    float depth=(float(i)+jitter)*dt;
    vec3 p=eye+ray*depth;
    vec2 uv=p.xz+vec2(.43,.09)*uTime;
    float noise=texture2D(turbulence,uv*.017+p.y*.012).r;
    float curls=texture2D(turbulence,uv*.042+p.y*.031-uTime*.006).r;
    float density=.21+.79*exp(-max(.0,p.y)*.29);
    density*=.48+.76*noise+.35*curls;
    density*=.09+.91*smoothstep(1.5,10.,depth);
    float extinction=exp(-density*dt*haze*.045);
    vec3 tint=mistTint;
    if(place==2){
      tint+=vec3(.09,.49,.46)*lightFalloff(p-vec3(-5.,3.6,-14.),.088);
      tint+=vec3(.63,.085,.135)*lightFalloff(p-vec3(8.,3.2,-15.),.085);
    }else if(place==1){
      tint+=vec3(.84,.49,.23)*lightFalloff(p-vec3(6.,6.,-16.),.063);
    }else{
      tint+=mix(vec3(.61,.27,.08),vec3(.087,.12,.18),night)*phase;
    }
    result+=trans*(1.-extinction)*(tint+flash*vec3(.22,.28,.42));
    trans*=extinction;
  }
  gl_FragColor=vec4(result,trans);
}
