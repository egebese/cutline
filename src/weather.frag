varying vec2 st;
uniform sampler2D frame, distances, mirrorMap, volume, asphalt, turbulence;
uniform vec3 eye,detail,mistTint;
uniform vec4 grade;
uniform float aperture;
uniform int place;
uniform float focus,wet,haze,flood,lineY,centerX,fov,waterLevel;
float depthAt(vec2 p){
 return 10./(100.-99.9*texture2D(distances,p).r);
}
vec3 ray(vec2 p){return vec3((p-vec2(centerX,lineY))*vec2(1.77778,1.)*fov,-1.);}
vec3 sampleHDR(vec2 p){return max(texture2D(frame,p).rgb,0.);}

// View-space obscurance with a bounded physical radius, skipping distant background.
float ao(vec2 p,vec3 P,vec3 normal){
 float acc=0.;
 float rot=6.283*fs_hash12(gl_FragCoord.xy);
 for(int i=0;i<10;i++){
   float a=rot+float(i)*2.39996;
   vec2 dp=vec2(cos(a)*.5625,sin(a))*(.026+.029*float(i))/(-P.z*fov);
   vec2 uv=p+dp;
   vec3 v=ray(uv)*depthAt(uv)-P;
   float r=max(length(v),.001);
   acc+=max(0.,dot(v,normal)/r-.13)*(1.-smoothstep(.025,.34,r));
 }
 return 1.-min(.38,acc*.135);
}
float rings(vec2 xz,float seed){
 vec2 cell=floor(xz);
 vec2 q=fract(xz)-.5;
 vec3 n=fs_hash33(vec3(cell,seed));
 float t=fract(n.z+uTime*(1.37+n.x*.76));
 float r=length(q-(n.xy-.5)*.4);
 float wave=r-.29*t;
 return sin(wave*126.)*exp(-abs(wave)*45.)*(1.-t);
}
vec3 water(vec3 base,vec3 dir,float depth){
 float z=(eye.y-waterLevel)/max(.0001,-dir.y);
 if(dir.y>=-.001||z>depth+.095||z>26.)return base;
 vec3 hit=eye+dir*z;
 vec2 coord=hit.xz;
 float cracks=texture2D(asphalt,coord*.34).r;
 float pools=texture2D(turbulence,coord*.088).r*.68+texture2D(turbulence,coord*.26).r*.32;
 float cover=smoothstep(.69-.36*wet-.51*flood,.93-.38*wet-.65*flood,pools-.11*cracks);
 float facing=clamp(-normalize(dir).y,0.,1.);
 float fresnel=.021+.979*pow(1.-facing,5.);
 float depthFade=1.-smoothstep(16.,26.,z);
 vec2 slope=fs_rippleAt(st*uSize,clamp((z-3.)/-14.+1.,.05,1.));
 float ring=0.;
 if(wet>.0 && z<15.)ring=rings(coord*1.8,7.)+rings(coord*2.55+4.93,16.);
 float rough=.001+(.0012+.007*flood)*cover;
 vec2 ripple=vec2(.7,1.7)*rough*slope+vec2(cracks-.2,ring)*.008;
 vec2 m=vec2(st.x,2.*lineY-st.y)+ripple;
 // Geometry, people and lights are rendered from below the liquid plane.
 float blur=.0014+.012*(1.-cover)+.005*wet;
 vec3 refl=texture2D(mirrorMap,m).rgb*.34;
 refl+=texture2D(mirrorMap,m+vec2(0.,blur)).rgb*.24;
 refl+=texture2D(mirrorMap,m-vec2(0.,blur)).rgb*.24;
 refl+=texture2D(mirrorMap,m+vec2(.001,blur*2.4)).rgb*.09;
 refl+=texture2D(mirrorMap,m-vec2(.001,blur*2.4)).rgb*.09;
 vec3 waterBody=mix(base*.68,vec3(.014,.033,.042),flood*.74);
 float strength=mix(.065,.78,cover)*(.12+.88*fresnel)+.055*flood;
 vec3 layer=mix(waterBody,refl,strength);
 layer+=max(ring,0.)*.34*max(wet,flood)*(.22+cover)*(.3+refl);
 return mix(base,layer,depthFade*max(wet,clamp(flood*2.,0.,1.))*(1.-smoothstep(.035,.09,z-depth)));
}
vec3 sharpen(vec2 p,vec3 color,float radius){
 vec2 delta=vec2(1.15)/uSize;
 vec3 mean=(sampleHDR(p+vec2(delta.x,0.))+sampleHDR(p-vec2(delta.x,0.))+sampleHDR(p+vec2(0.,delta.y))+sampleHDR(p-vec2(0.,delta.y)))*.25;
 float strength=1.-smoothstep(.0003,.0025,abs(radius));
 return max(vec3(0.),color+clamp(sampleHDR(p)-mean,vec3(-.034),vec3(.049))*strength*detail.z*1.35);
}
void main(){
 vec2 p=st;
 float d=depthAt(p);
 vec3 dir=ray(p);
 vec3 pos=dir*d;
 vec3 normal=normalize(cross(dFdx(pos),dFdy(pos))+vec3(0.,0.,1.e-8));
 float radius=blurRadius(d,focus,aperture);
 vec3 c=sharpen(p,sampleHDR(p),radius);
 if(d<14.)c*=ao(p,pos,normal);
 if(wet>0.||flood>0.)c=water(c,dir,d);
 if(haze>0.){
   vec4 fog=texture2D(volume,p);
   c=c*fog.a+fog.rgb;
 }
 // Depth-dependent atmospheric perspective independent of precipitation.
 float air=grade.w*smoothstep(4.,46.,d)*.43;
 c=mix(c,mistTint,air);
 // Apply the lens after water, contact shadows and atmospheric scattering.
 gl_FragColor=vec4(c,radius);
}
