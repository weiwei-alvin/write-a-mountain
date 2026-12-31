import * as THREE from './vendor/three-0.170.0/build/three.module.min.js';
import {sheet,grain} from './paper.js';

export function inkMaterial(scene) {
  const paper = new THREE.CanvasTexture(sheet);
  paper.colorSpace = THREE.SRGBColorSpace;
  scene.background = paper;
  const noise = new THREE.CanvasTexture(grain);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  return new THREE.ShaderMaterial({
    uniforms: {paper:{value:paper},noise:{value:noise}},
    vertexShader: `
      varying vec2 screen;
      varying vec3 p, n;
      void main() {
        p = position;
        n = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        screen = gl_Position.xy*.5+.5;
      }`,
    fragmentShader: `
      uniform sampler2D paper, noise;
      varying vec2 screen;
      varying vec3 p, n;
      float grain(vec2 q) { return texture2D(noise,q).r-.5; }
      void main() {
        // Remove the ground's downhill grade before measuring relief.
        float h = max(0.,p.y+.10*p.z);
        vec3 fibre = texture2D(paper,screen).rgb;
        vec2 q = p.xz + vec2(.14,-.38)*h;
        float cloud = grain(q*.009)+.5*grain(q*.031)+.25*grain(q*.12);
        float scratch = grain(q*vec2(.38,.045)+cloud*.003);
        float shade = dot(normalize(n),normalize(vec3(.8,-.35,-.45)));
        float bleed = smoothstep(0.,.065,h*(1.+.55*cloud));
        float body = 1.-exp(-3.8*h);
        float density = .16*bleed+body*(.81+.31*shade)+
            bleed*(.24*cloud+.16*scratch+.08*grain(q*.67));
        float ink = clamp(density,0.,.995);
        vec3 pigment = vec3(.006,.011,.013);
        gl_FragColor = vec4(mix(pigment,fibre,pow(1.-ink,2.15)),1.);
        #include <colorspace_fragment>
      }`
  });
}
