import * as THREE from './vendor/three-0.170.0/build/three.module.min.js';

// Use the same triangles and interpolation as the land, including at the shore.
export function createLake(land) {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(land.index);
  geometry.setAttribute('position', land.attributes.position);
  const depth = new THREE.BufferAttribute(new Float32Array(land.attributes.position.count), 1);
  depth.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('waterDepth', depth);
  const material = new THREE.ShaderMaterial({
    uniforms: {seconds: {value: 0}},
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
      void main() {
        if (depth < .002) discard;
        float body = smoothstep(.002,.052,depth);
        vec3 color = mix(vec3(.26,.72,.69),vec3(.008,.185,.26),body);
        // Moving highlights change only colour, never the silhouette.
        float phase = point.y*123. + sin(point.x*18.+seconds)*1.8;
        float glint = pow(.5+.5*sin(phase+seconds*2.2),8.)
                    * pow(.5+.5*cos(point.x*30.-seconds*1.6+point.y*26.),3.);
        gl_FragColor = vec4(mix(color,vec3(.87,1.,1.),glint*.68),1.);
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
