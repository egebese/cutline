uniform sampler2D original, surface, ids, asphalt, giField;
uniform float night, snow, flash, wet, reflecting, waterLevel, storm;
uniform int place;
uniform sampler2D boltMap;
uniform float bolt,tailPower,headPower,hasCar,skid,skidWeight;
uniform vec4 tyrePath;
uniform float tyreDistance;
float tracks(vec2 xz){
  float imprint=0.;
  if(abs(tyreDistance)>.001){
    vec2 q=xz-tyrePath.xy;
    float along=dot(q,tyrePath.zw);
    float across=abs(dot(q,tyrePath.wz*vec2(1.,-1.)));
    float lengthMask=1.-smoothstep(1.19,1.35,abs(along-.5*tyreDistance)-.5*abs(tyreDistance));
    imprint=(1.-smoothstep(.074,.149,abs(across-.8)))*lengthMask;
  }
  return imprint;
}
// Coordinates measured against the wheel centres and undertray of the GT.
float boxSoft(vec2 p,vec2 halfSize,float radius,float feather){
  vec2 q=abs(p)-halfSize+radius;
  float sdf=length(max(q,0.))+min(max(q.x,q.y),0.)-radius;
  return 1.-smoothstep(-feather,feather,sdf);
}
vec3 carShade(vec3 base,vec2 xz,float grit){
  vec2 axis=tyrePath.zw;
  mat2 local=mat2(axis.y,axis.x,-axis.x,axis.y);
  vec2 p=local*(xz-tyrePath.xy)-vec2(0.,tyreDistance);
  float wheelZ=min(abs(p.y+1.21),abs(p.y-1.38));
  vec2 contactUV=vec2(abs(p.x)-.798,wheelZ);
  float tire=boxSoft(contactUV,vec2(.15,.178),.063,.061);
  float contact=boxSoft(contactUV,vec2(.172,.248),.13,.20);
  float chassis=boxSoft(p,vec2(.87,2.02),.34,.39);
  float penumbra=boxSoft(p,vec2(.99,2.08),.41,.81);
  vec2 shadeDir=local*(place==2?vec2(-.73,.58):vec2(.95,.81));
  float projected=boxSoft(p-shadeDir*.71,vec2(.95,2.09),.46,.28);
  projected=max(projected,boxSoft(p-shadeDir*1.13,vec2(.81,1.13),.41,.39));
  float shade=max(.88*chassis,.53*penumbra);
  shade=max(shade,projected*(.52-.33*storm-.18*night));
  base*=(1.-shade)*(1.-.63*contact)*(1.-.8*tire);
  if(abs(skid)>.002){
    float trail=p.y+tyreDistance+1.21;
    float mark=boxSoft(vec2(contactUV.x,trail-skid*.5),vec2(.137,.5*abs(skid)),.04,.052);
    base*=1.-skidWeight*mark*(.47-.24*wet)*(.54+.46*sin(p.x*120.)*sin(p.x*120.))*clamp(1.46-grit*2.,.3,1.);
  }
  vec2 lamp=vec2(abs(p.x)-.45,p.y+2.46);
  float red=exp(-dot(lamp*vec2(2.18,.95),lamp*vec2(2.18,.95)))*smoothstep(1.93,2.4,-p.y);
  float range=max(0.,p.y-2.05);
  float side=(abs(p.x)-.64-.042*range)/(.29+.19*range);
  float beam=exp(-side*side)*smoothstep(.12,1.6,range)*exp(-range*.29);
  float bounce=.14+.25*night+.13*wet+.12*storm;
  base+=beam*headPower*vec3(1.,.829,.55)*bounce*(.62+grit);
  return base+red*tailPower*vec3(.18,.002,.0008)*(.53+wet+grit);
}
uniform sampler2D depthMap, front, middle;
uniform float relief;
uniform mat4 projectionMatrix;
varying vec3 projected;
varying vec3 world;
void main(){
  vec2 st=projected.xy/projected.z;
  // Local NB3 depth affects focus and atmosphere, never image coordinates.
  // Preserve the physical pavement and stop at its intersection with the ray.
  float z=textureLod(depthMap,st,2.).r;
  float invZ=mix(1./11.5,1./78.,smoothstep(.53,1.,z));
  invZ=mix(invZ,1./29.,textureLod(middle,st,2.).a*.54);
  invZ=mix(invZ,1./14.,textureLod(front,st,2.).a*.55);
  float detail=relief*smoothstep(.01,.64,world.y);
  float pavement=(1.3-world.y)/(1.3*projected.z);
  float depth=1./max(pavement,mix(1./projected.z,invZ,detail))+cameraPosition.z;
  gl_FragDepth=.5*(1.-projectionMatrix[2].z+projectionMatrix[3].z/depth);
  // A reflected camera sits below the road and must not see its underside.
  if(reflecting>0. && world.y < waterLevel+.01)discard;
  vec3 m=texture2D(ids,st).rgb;
  vec3 n=texture2D(surface,st).rgb*2.-1.;
  vec3 c=texture2D(original,st).rgb;
  float road=(1.-smoothstep(.02,.13,world.y))*smoothstep(.15,.9,m.r);
  float lum=dot(c,vec3(.299,.587,.114));
  float lights=smoothstep(.48,.96,lum)*(1.-m.b);
  vec3 moon=mix(vec3(lum),c,.3)*vec3(.15,.32,.57)+vec3(.022,.034,.075);
  moon+=m.g*vec3(1.,.64,.28)*(.34+lum)+max(0.,dot(n,normalize(vec3(-1.,.4,.3))))*.046;
  c=mix(c,moon,night*(1.-lights*.85));
  float overcast=storm*(1.-.75*night)*(place==0?1.:.47);
  c=mix(c,mix(c,vec3(lum),.66)*vec3(.71,.85,1.03),overcast*(1.-m.g));
  vec2 uv=world.xz;
  vec2 giUV=vec2(.5+world.x/24.,1.+world.z/32.);
  vec3 gi=texture2D(giField,giUV).rgb;
  gi=2.*gi*gi;
  float stone=texture2D(asphalt,uv*.34).r;
  float wear=texture2D(asphalt,uv*.069+vec2(.33,.74)).r;
  // Break up repeated paving, with smoother, worn wheel paths in the road.
  float track=abs(abs(world.x)-.83);
  float ruts=1.-smoothstep(.08,.265,track+.04*sin(world.z*1.2)+.12*(wear-.2));
  c*=1.+road*clamp((stone-.20)*.61+(wear-.20)*.31-.035*ruts,-.14,.29);
  c*=1.-wet*.23*road;
  vec3 linear=pow(max(c,0.),vec3(2.2));
  linear+=gi*road*(.018+wet*.021)*(1.-night*.76);
  if(snow>0.){
    float packed=road>.0 ? tracks(uv) : 0.;
    float accumulation=snow*(1.02-.46*ruts-.59*packed)+.58*(wear-.22)+.44*(stone-.2);
    float facing=smoothstep(.6,.98,n.y)*(1.-m.b);
    vec3 ice=mix(vec3(.42,.50,.56),vec3(.13,.192,.275),night);
    ice*=clamp(.41+.76*lum+.73*stone,.38,1.52);
    linear=mix(linear,ice,smoothstep(.15,.88,accumulation)*max(road,facing*.48));
  }
  if(flash>.001||bolt>.001){
    vec3 plasma=vec3(.64,.726,1.);
    float cloud=m.b*(.05+.28*lum);
    linear+=flash*plasma*(.025+.115*max(n.y,0.)+cloud);
    linear+=plasma*texture2D(boltMap,st).r*bolt*4.5*smoothstep(.27,.84,m.b);
  }
  if(hasCar>.5 && world.y<.03)linear=carShade(linear,uv,stone);
  // Keep highlights above display white until the final film curve.
  linear*=1.+lights*(place==2?1.35:.42);
  gl_FragColor=vec4(linear,1.);
}
