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
        float cloud = grain(q*.013)+.5*grain(q*.039);
        float dry = grain(q*vec2(.21,.085)+cloud*.004);
        float marks = .502-texture2D(brush,p.xz*vec2(1.,-1.)/${width.toFixed(6)}+.5).r;
        vec3 normal = normalize(n);
        float shade = dot(normal,normalize(vec3(.78,-.27,-.43)));
        // A wash mapped only to xz stretches into long hairs on steep faces.
        // Project broken rock patches vertically as well, then weight by slope.
        // This is pigment only: it never changes the surface or silhouette.
        float tiltWeight = smoothstep(.18,.78,length(cameraPosition.xz)/max(.001,length(cameraPosition)));
        float cliff = smoothstep(.12,.68,1.-max(0.,normal.y))*mix(.25,1.,tiltWeight);
        vec2 side = vec2(dot(p.xz,vec2(.84,.54))+.38*h,h*1.22+.10*p.z);
        float stone = grain(side*vec2(.025,.017))+.36*grain(side*.075+cloud*.003);
        float planes = smoothstep(-.17,.16,stone)-.5;
        float broken = smoothstep(.06,.14,stone)-smoothstep(.19,.30,stone);
        float facets = cliff*(.21*planes+.16*broken);
        float bleed = smoothstep(0.,.055,h*(1.+.65*cloud));
        float body = 1.-exp(-3.05*h);
        float folds = smoothstep(.025,.29,h);
        // Atmosphere is a mild change in pigment, not fog or a second landscape.
        float far = clamp(-dot(p.xz,cameraPosition.xz)/max(2.1,length(cameraPosition.xz))*0.29+.5,0.,1.);
        float ink = .13*bleed + body*(.76+.18*shade)
                  + bleed*(.21*cloud+.10*dry+.065*grain(q*.5))
                  + marks*(.35*bleed+.39*folds)+facets*bleed;
        ink -= .13*folds*smoothstep(.08,.34,-marks+.15*dry);
        ink *= 1.-.10*far;
        vec3 pigment = mix(vec3(.055,.061,.048),vec3(.006,.010,.009),smoothstep(.44,.87,ink));
        gl_FragColor = vec4(mix(pigment,fibre,pow(1.-clamp(ink,0.,1.),2.15)),1.);
        #include <colorspace_fragment>
      }`
  });
  material.paint = heights => {
    rub(canvas,heights);
    brush.needsUpdate=true;
  };
  return material;
}
