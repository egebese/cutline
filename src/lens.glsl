// Signed circle of confusion, as a fraction of the frame height. Keep the
// point of focus fixed while spreading the far field across the full map.
// A logarithmic response preserves separation at 10, 25 and 50 metres.
float blurRadius(float distanceM, float focusM, float aperture){
  float offset=distanceM-focusM;
  float gap=max(abs(offset)-.04-.035*focusM,0.);
  float scale=offset<0.?1.2+1.18*distanceM:10.+.6*focusM;
  float falloff=log(1.+gap/scale);
  // Keep the middle distance legible even at high aperture settings.
  if(offset>0.)falloff*=mix(1.,.55+.29*falloff,smoothstep(0.,.65,falloff));
  return sign(offset)*.0195*aperture*(.56+aperture)*falloff;
}

const mat2 spiral=mat2(-.73736888,.67549029,-.67549029,-.73736888);

// A defocused foreground object must soften past its own outline. Spread its
// negative radius just outside the silhouette, without spreading sharp edges.
float nearCoverage(sampler2D source,vec2 uv,float center,float focusM,float aperture){
  float reach=-blurRadius(1.6,focusM,aperture);
  if(reach<.0006 || -center>.8*reach)return center;
  float front=0., coverage=0.;
  vec2 axis=vec2(1.,0.);
  for(int i=0;i<20;i++){
    float d=(float(i)+.5)*.05*reach;
    float nearRadius=-texture2D(source,uv+axis*vec2(uSize.y/uSize.x,1.)*d).a;
    float w=smoothstep(.75*d,1.25*d,nearRadius);
    front=max(front,nearRadius*w);
    coverage+=w;
    axis=spiral*axis;
  }
  float influence=smoothstep(.25,7.5,coverage);
  return front>abs(center)?-mix(abs(center),front,influence):center;
}

// Foreground discs cover what is behind them. A nearer tap can only
// contribute to the far field if its own disc reaches this pixel.
vec3 gatherLens(sampler2D source,vec2 uv,vec4 center,float spread,float rotation,int taps){
  float radius=abs(center.a)*spread;
  if(radius<.00024)return center.rgb;
  vec3 sum=center.rgb;
  float total=1.;
  vec2 axis=vec2(cos(rotation),sin(rotation));
  for(int i=0;i<taps;i++){
    float r=sqrt((float(i)+.75)/float(taps));
    vec2 q=uv+axis*vec2(uSize.y/uSize.x,1.)*(r*radius);
    vec4 pixel=texture2D(source,q);
    float w=1.;
    if(center.a>0.){
      float ratio=pixel.a/center.a;
      w=smoothstep(.1,.48,ratio)*smoothstep(.68*r,1.02*r,ratio);
    }
    sum+=pixel.rgb*w;
    total+=w;
    axis=spiral*axis;
  }
  return mix(center.rgb,sum/total,smoothstep(.00024,.0009,radius));
}
