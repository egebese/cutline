varying vec2 st;
uniform sampler2D image, distances;
uniform vec4 grade;
uniform vec3 detail;
uniform float grain,exposure,showDepth,focus;
void main(){
 vec2 p=st;
 if(showDepth>.5){
   float d=10./(100.-99.9*texture2D(distances,p).r);
   float shade=1.-log(1.+d*.65)/log(53.);
   float inFocus=1.-smoothstep(.025,.095,abs(d-focus)/max(.3,focus));
   gl_FragColor=vec4(mix(vec3(shade),vec3(.64,.96,.26),inFocus*.83),1.);
   return;
 }
 vec4 center=texture2D(image,p);
 vec3 c=gatherLens(image,p,center,.935,fs_hash12(gl_FragCoord.xy)*6.283,24);
 // Broad halation of lamps and sun, in scene-linear space.
 vec3 glow=vec3(0.);
 for(int i=0;i<8;i++){
   float a=float(i)*2.39996;
   vec2 dp=vec2(.5625*cos(a),sin(a))*(.004+float(i)*.0022);
   glow+=max(texture2D(image,p+dp).rgb-.6,0.);
 }
 c+=glow*.025;
 c*=exposure*mix(.65,1.04,vignette(p-.5,1.04));
 // Analytic shoulder leaves the midtones of the photographic base intact.
 float luma=dot(c,vec3(.2126,.7152,.0722));
 c*=exp2(detail.x*1.6*(1.-smoothstep(.02,.32,luma))+detail.y*1.25*smoothstep(.16,.8,luma));
 c*=exp2(vec3(.48,.043,-.61)*grade.z);
 vec3 highs=max(c-.53,0.);
 c=min(c,.53)+.47*highs/(highs+.47);
 c=filmGrain(c,.018*grain,fs_hash12(gl_FragCoord.xy+floor(uTime*24.)*19.)*2.-1.);
 c=pow(max(c,0.),vec3(.454545));
 c=(c-.41)*(1.+grade.x*.59)+.41;
 c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.04*(1.+grade.y));
 gl_FragColor=vec4(c,1.);
}
