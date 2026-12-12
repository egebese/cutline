// Orthographic projection in bind space: features stay attached to the head
// during skinning and use the scene's normal maps, shadows and highlights.
export function portrait(shader, texture, person) {
  shader.uniforms.portraitMap = { value: texture }
  shader.vertexShader =
    'varying vec3 bindP;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbindP=position;')
  shader.fragmentShader =
    'uniform sampler2D portraitMap;varying vec3 bindP;\n' +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
   #include <map_fragment>
   vec2 uvHead=vec2(.5-bindP.z*5.,.5+(bindP.y-.407)*5.);
   float front=smoothstep(-.007,.034,bindP.x);
   float sides=1.-smoothstep(.032,.047,abs(bindP.z));
   float jaw=smoothstep(${person ? '.318,.344' : '.345,.369'},bindP.y);
   float face=front*sides*jaw*(1.-smoothstep(.46,.489,bindP.y));
   vec3 albedo=texture2D(portraitMap,uvHead,-.42).rgb;
   diffuseColor.rgb=mix(diffuseColor.rgb,albedo,face);
 `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
        #include <normal_fragment_maps>
        // Retain the geometry normal beneath the enhanced eyes and cheeks.
        normal=normalize(mix(normal,nonPerturbedNormal,face*.72));
        `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
   // Soft camera-side fill keeps facial detail in backlit close-ups.
   outgoingLight+=diffuseColor.rgb*face*(.105+.13*max(0.,dot(normal,normalize(vec3(-.4,.45,.86)))));
   #include <opaque_fragment>
 `,
      )
}
