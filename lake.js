import * as THREE from './vendor/three-0.170.0/build/three.module.min.js';

// Use the same triangles and interpolation as the land, including at the shore.
export function createLake(land, noise) {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(land.index);
  geometry.setAttribute('position', land.attributes.position);
  const depth = new THREE.BufferAttribute(new Float32Array(land.attributes.position.count), 1);
  depth.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('waterDepth', depth);
  const material = new THREE.ShaderMaterial({
    uniforms: {seconds: {value: 0}, grain: {value:noise}},
    vertexShader: `
      attribute float waterDepth;
      varying float depth;
      varying vec2 point;
      void main() {
        point = position.xz;
        depth = waterDepth;
        vec3 surface = position + vec3(0.,depth,0.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(surface,1.);
      }`,
    fragmentShader: `
      varying float depth;
      varying vec2 point;
      uniform float seconds;
      uniform sampler2D grain;
      void main() {
        if (depth < .002) discard;
        // Linear RGB celadon washes. Shore colour never moves the depth cutoff.
        vec2 q=point;
        float wash=texture2D(grain,q*.014).r-.5;
        float tooth=texture2D(grain,q*.29).r-.5;
        float body=smoothstep(.002,.057,depth+.006*wash);
        vec3 color=mix(vec3(.42,.60,.51),vec3(.043,.147,.153),body);
        color*=1.+.24*wash+.18*tooth;
        float bank=1.-smoothstep(.002,.008,depth);
        color=mix(color,vec3(.065,.123,.10),bank*(.72+.38*tooth));
        float lip=1.-smoothstep(.0,.003,abs(depth-.010+.002*wash));
        color=mix(color,vec3(.8,.82,.66),lip*(.24+.3*wash));
        // Wind breaks the glints into short strokes fixed to the water plane.
        float t=seconds*.32;
        float phase=q.y*216.+sin(23.*q.x+t)*1.65+wash*2.6;
        float ripple=sin(phase+t*3.)*.5+.5;
        float gaps=texture2D(grain,q*vec2(.017,.046)+vec2(t*.0009,0.)).r;
        float glint=pow(ripple,12.)*smoothstep(.44,.81,gaps);
        color=mix(color,vec3(.91,.92,.8),(.48*glint+.012*ripple)*(1.-bank));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(geometry,material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  function update(values, seconds) {
    mesh.visible = !!values;
    if (!values) return;
    depth.array.set(values);
    depth.needsUpdate = true;
    material.uniforms.seconds.value = seconds;
  }
  return {mesh,update};
}
