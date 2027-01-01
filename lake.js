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
    transparent:true, depthWrite:false,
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
        // Celadon pigment: genuine water depth decides the value and shoreline.
        vec2 q=point;
        float wash=texture2D(grain,q*.014).r-.5;
        float tooth=texture2D(grain,q*.22).r-.5;
        float body=smoothstep(.002,.057,depth+.004*wash);
        vec3 color=mix(vec3(.48,.64,.56),vec3(.050,.156,.158),body);
        color*=1.+.16*wash+.09*tooth;
        // Feathered warm wet pigment along the shallow edge; no extra wet pixels.
        float bank=1.-smoothstep(.002,.012,depth);
        color=mix(color,vec3(.19,.26,.20),bank*(.48+.22*tooth));
        float lip=1.-smoothstep(.001,.0045,abs(depth-.009+.002*wash));
        color=mix(color,vec3(.67,.73,.61),lip*(.15+.17*wash));
        // Broken elongated pale reflections, not bright parallel white lines.
        float t=seconds*.26;
        float phase=q.y*183.+sin(21.*q.x+t)*1.35+wash*3.5;
        float ripple=sin(phase+t*2.8)*.5+.5;
        float gaps=texture2D(grain,q*vec2(.022,.065)+vec2(t*.0007,0.)).r;
        float glint=pow(ripple,14.)*smoothstep(.58,.84,gaps);
        color=mix(color,vec3(.74,.80,.70),(.37*glint+.009*ripple)*(1.-bank));
        // Fade only INSIDE the existing wet mask to reveal the actual bank beneath.
        // The opaque inner lake and all water geometry/state remain unchanged.
        float coverage=mix(.32,1.,smoothstep(.002,.014,depth));
        gl_FragColor=vec4(color,coverage);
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
