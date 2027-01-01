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
    uniforms: {paper:{value:paper},noise:{value:noise},brush:{value:brush},originalInk:{value:null},inkBlend:{value:0}},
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
      uniform sampler2D paper, noise, brush, originalInk;
      uniform float inkBlend;
      varying vec2 screen;
      varying vec3 p, n;
      float grain(vec2 q) { return texture2D(noise,q).r-.5; }
      void main() {
        // Remove the ground's downhill grade before measuring relief.
        float h = max(0.,p.y+.10*p.z);
        vec3 fibre = texture2D(paper,screen).rgb;
        vec2 inkUV=p.xz*vec2(1.,-1.)/${width.toFixed(6)}+.5;
        // At the handoff, the direct ink texture is sufficient. Skip all
        // terrain shading while the original art is still fully visible.
        if(inkBlend>=.9999){
          vec4 drawn=texture2D(originalInk,inkUV);
          gl_FragColor=vec4(mix(fibre,drawn.rgb,drawn.a),1.);
          #include <colorspace_fragment>
          return;
        }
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
        vec3 landInk = mix(pigment,fibre,pow(1.-clamp(ink,0.,1.),2.25));
        // The very same transparent handwriting canvas is a temporary
        // terrain-space texture, not an idealized glyph or screen overlay.
        if(inkBlend>0.) {
          vec4 drawn=texture2D(originalInk,inkUV);
          landInk=mix(landInk,mix(fibre,drawn.rgb,drawn.a),inkBlend);
        }
        gl_FragColor = vec4(landInk,1.);
        #include <colorspace_fragment>
      }`
  });
  material.paint = heights => {
    rub(canvas,heights);
    brush.needsUpdate=true;
  };
  material.releaseOriginalInk = () => {
    material.uniforms.originalInk.value?.dispose();
    material.uniforms.originalInk.value=null;
    material.uniforms.inkBlend.value=0;
  };
  material.useOriginalInk = source => {
    material.releaseOriginalInk();
    if(!source)return;
    // One upload during the first render, not every frame. Cancel/rewrite
    // releases it before the player's canvas can be edited again.
    const texture=new THREE.CanvasTexture(source);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.minFilter=THREE.LinearFilter;
    texture.generateMipmaps=false;
    material.uniforms.originalInk.value=texture;
    material.uniforms.inkBlend.value=1;
  };
  return material;
}
