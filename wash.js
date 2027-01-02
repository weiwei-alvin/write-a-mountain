import {width,size} from './terrain.mjs';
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
  // Mip levels integrate neighbouring relief into a wider capillary wash.
  const relief=new THREE.DataTexture(new Uint8Array(size*size),size,size,THREE.RedFormat);
  relief.generateMipmaps=true;
  relief.minFilter=THREE.LinearMipMapLinearFilter;
  relief.magFilter=THREE.LinearFilter;
  const material = new THREE.ShaderMaterial({
    uniforms: {relief:{value:relief},landscape:{value:0},summit:{value:0},paper:{value:paper},noise:{value:noise},brush:{value:brush},originalInk:{value:null},inkBlend:{value:0}},
    vertexShader: `
      uniform float landscape,summit;
      uniform float inkBlend;
      uniform sampler2D noise;
      varying vec2 screen;
      varying vec3 p, n;
      void main() {
        p = position;
        n = normal;
        vec3 surface=position;
        if(landscape>.5){
          // Remove the drainage plane only in the dry perspective view.
          float r=max(0.,position.y+.1*position.z);
          vec2 uv=position.xz;
          float wash=texture2D(noise,uv*.006).r-.5;
          float chips=texture2D(noise,uv*.027).r-.5;
          float bank=smoothstep(.055,.255,r+.065*wash+.032*chips);
          surface.y=r*(.23+.77*bank+wash*.21+chips*.088);
          // Emphasize tall ridges without raising the foreground bank.
          if(landscape>1.5){
            float flank=smoothstep(.22,.56,abs(position.x-summit));
            surface.y*=1.+mix(.72,.38,flank)*smoothstep(.115,.36,r);
          }
          // Keep the flat stroke registered to the original sheet.
          vec2 offset=vec2(wash,chips)*.063*bank;
          if(inkBlend>0.)offset*=1.-inkBlend;
          surface.xz+=offset;
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(surface,1.);
        screen = gl_Position.xy*.5+.5;
      }`,
    fragmentShader: `
      uniform float landscape,summit;
      uniform sampler2D relief;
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
        if(landscape>.5){
          vec2 rock=p.xz+vec2(.19,-.32)*h;
          // Include elevation so near-vertical cliffs keep fine granulation.
          vec2 slopeUV=vec2(p.x+.37*p.z,h+.41*p.z);
          float pool=grain(rock*.005)+.5*grain(slopeUV*.019);
          float strand=grain(rock*vec2(.063,.011)+pool*.004);
          float grit=grain(slopeUV*.37);
          float flake=grain(slopeUV*.093)+grit*.62;
          if(landscape>1.5){
            vec2 dryUV=vec2(p.x+.48*p.z+.23*h,h-.37*p.z);
            flake+=.61*grain(dryUV*vec2(1.15,.36))+.37*grain(p.xz*1.97);
          }
          float mark=.502-texture2D(brush,inkUV).r;
          float edge=1.-smoothstep(1.16,1.30,max(abs(p.x),abs(p.z))+.04*pool);
          float foot=smoothstep(.001,.139,h*(1.+.7*pool+.21*strand+.14*flake))*edge;
          vec2 wet=p.xz/${width.toFixed(6)}+.5+vec2(pool,strand)*.032;
          float spread=textureLod(relief,wet,5.35).r;
          float stain=edge*spread*(.39+.29*pool+.13*flake)*(1.-smoothstep(.03,.19,h));
          vec4 written=vec4(0.);
          if(inkBlend>0.)written=texture2D(originalInk,inkUV);
          if(foot+stain<.002 && written.a*inkBlend<.001)discard;
          float center=1.-smoothstep(.08,.57,abs(p.x-summit));
          vec3 slope=normalize(n);
          float sun=smoothstep(-.45,.78,dot(slope,normalize(vec3(-.9,.22,.42))));
          float ridge=smoothstep(.09,.44,h);
          float valley=(1.-smoothstep(.09,.225,h))*(1.-sun);
          float load=(.13+.35*ridge+.31*center)*(.95-.4*sun)+.24*valley;
          float strokes=mark*.61+pool*.28+strand*.14+flake*.28+grit*.13;
          float broken=smoothstep(.11,.42,-mark+.24*strand+.52*flake);
          float density=stain+foot*clamp(load+strokes-.49*broken*(.3+.7*sun),.025,.98);
          density=min(.98,density*(1.-.24*smoothstep(.0,.68,p.z)));
          vec3 stock=vec3(.938686,.904661,.814847);
          vec3 pigment=mix(vec3(.051,.087,.085),vec3(.004,.012,.015),ridge);
          gl_FragColor=vec4(mix(stock,pigment,1.-pow(1.-density,2.15)),1.);
          if(inkBlend>0.){
            vec3 stroke=mix(stock,written.rgb,written.a);
            gl_FragColor.rgb=mix(gl_FragColor.rgb,stroke,inkBlend);
          }
          #include <colorspace_fragment>
          return;
        }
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
    heights.forEach((v,i)=>{
      const h=v+.1*width*(Math.floor(i/size)/(size-1)-.5);
      relief.image.data[i]=Math.round(255*THREE.MathUtils.clamp(h*2.2,0,1));
    });
    relief.needsUpdate=true;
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
