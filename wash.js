import {width} from './terrain.mjs';
import {rub} from './brush.js';
import * as THREE from './vendor/three-0.170.0/build/three.module.min.js';
import {sheet,grain} from './paper.js';

export function inkMaterial(scene) {
  const paper = new THREE.CanvasTexture(sheet);
  paper.colorSpace = THREE.SRGBColorSpace;
  scene.background = paper;
  const noise = new THREE.CanvasTexture(grain);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const brush=new THREE.CanvasTexture(canvas);
  const material = new THREE.ShaderMaterial({
    uniforms: {paper:{value:paper},noise:{value:noise},brush:{value:brush}},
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
      uniform sampler2D paper, noise, brush;
      varying vec2 screen;
      varying vec3 p, n;
      float grain(vec2 q) { return texture2D(noise,q).r-.5; }
      void main() {
        // Remove the ground's downhill grade before measuring relief.
        float h = max(0.,p.y+.10*p.z);
        vec3 fibre = texture2D(paper,screen).rgb;
        vec2 q = p.xz + vec2(.14,-.38)*h;
        float cloud = grain(q*.009)+.5*grain(q*.031)+.25*grain(q*.12);
        float dry = grain(q*vec2(.34,.052)+cloud*.004);
        float marks = .502-texture2D(brush,p.xz*vec2(1.,-1.)/${width.toFixed(6)}+.5).r;
        float shade = dot(normalize(n),normalize(vec3(.8,-.35,-.45)));
        float bleed = smoothstep(0.,.055,h*(1.+.82*cloud));
        float body = 1.-exp(-3.3*h);
        float folds = smoothstep(.02,.36,h);
        float ink = .125*bleed + body*(.77+.24*shade)
                  + bleed*(.34*cloud+.19*dry+.095*grain(q*.67))
                  + marks*(.23*bleed+.32*folds);
        // Leave broken threads of paper between the darkest ridges.
        ink -= .09*folds*smoothstep(.14,.38,-marks+.25*dry);
        vec3 pigment = mix(vec3(.042,.052,.046),vec3(.004,.009,.011),smoothstep(.48,.98,ink));
        gl_FragColor = vec4(mix(pigment,fibre,pow(1.-clamp(ink,0.,1.),2.25)),1.);
        #include <colorspace_fragment>
      }`
  });
  material.paint = heights => {
    rub(canvas,heights);
    brush.needsUpdate=true;
  };
  return material;
}
