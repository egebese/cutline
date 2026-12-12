uniform float horizon,relief;
uniform int place;
varying vec3 world;
varying vec3 projected;

// A plane's inverse camera depth is affine in image coordinates. Keep whole
// façades on a plane, including their poles, wires, signs and roof lines.
// The break points sit in open space between façades, never inside the canopy.
float structure(float x){
  if(place==0){
    // Boulevard. Both sidewalks converge on the road's vanishing point.
    return max(1./69.,max((.5-x)*.211,(x-.5)*.207));
  }
  if(place==1){
    // Port. The bridge and its towers share the distant plane.
    return 1./62.+max(0.,max((.18-x)*.214,(x-.61)*.147));
  }
  // The forecourt and restaurant flank a gap in the distant hills.
  float canopy=mix(1./21.,1./24.,x);
  float diner=1./37.+(x-.7)*.097;
  return mix(canopy,diner,smoothstep(.55,.63,x));
}
void main(){
  vec2 ray=(uv-vec2(.5,horizon))*vec2(1.528889,.86);
  // Even at minimum relief, keep the road transition below the pole bases.
  float facade=mix(place==0?1./16.:1./22.,structure(uv.x),relief);
  float pavement=-ray.y/1.3;
  float dist=1./max(facade,pavement);
  world=vec3(ray.x*dist,1.3+ray.y*dist,-dist);
  // Project from the reference camera in the fragment to avoid triangle shear.
  projected=vec3(uv,1.)*dist;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
