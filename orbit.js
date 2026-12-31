import * as THREE from './vendor/three-0.170.0/build/three.module.min.js';
import {size,width} from './terrain.mjs';

// The 256 grid samples have 255 intervals. Pad the far edges by repeating their
// samples so binary bisection can work on a power-of-two square.
const stride=size+1, last=size-1;
const index=(x,y)=>y*stride+x;
// At maximum orbit zoom, .0035 world units project to less than .65 px at 480².
const tolerance=.0035;
const cell=(x,y)=>Math.min(y,last)*size+Math.min(x,last);

// Both halves of every shared edge must agree on splitting its midpoint.
// Visit all triangles of each level together, propagating errors bottom up.
function surface(land,depth) {
  const heights=new Float32Array(stride*stride);
  const errors=new Float32Array(heights.length);
  for(let y=0;y<=size;y++) for(let x=0;x<=size;x++) {
    const i=cell(x,y);
    heights[index(x,y)]=land[i]+(depth[i]>=.002 ? depth[i] : 0);
  }
  for(let step=1;step<size;step*=2) {
    // Axis-aligned edges have two possible diagonal children on either side.
    for(let y=0;y<=size;y+=step) for(let x=(y/step%2?0:step);x<=size;x+=2*step) {
      const i=index(x,y);
      const offset=x%(2*step)?step:step*stride;
      let e=Math.abs(heights[i]-(heights[i-offset]+heights[i+offset])*.5);
      if(step>1) for(const dx of [-step/2,step/2]) for(const dy of [-step/2,step/2]) {
        const a=x+dx,b=y+dy;
        if(a>=0 && b>=0 && a<=size && b<=size) e=Math.max(e,errors[index(a,b)]);
      }
      errors[i]=e;
    }
    // The other edge orientation at this scale runs across a square.
    for(let y=step;y<size;y+=step*2) for(let x=step;x<size;x+=step*2) {
      const i=index(x,y),dy=step*stride;
      const offset=dy+step;
      errors[i]=Math.max(Math.abs(heights[i]-(heights[i-offset]+heights[i+offset])*.5),
        Math.abs(heights[i]-(heights[i-dy+step]+heights[i+dy-step])*.5),errors[i-step],errors[i+step],errors[i-dy],errors[i+dy]);
    }
  }
  const vertices=[],uv=[],faces=[];
  const used=new Int32Array(heights.length).fill(-1);
  function vertex(x,y) {
    const i=index(x,y);
    if(used[i]<0) {
      const u=Math.min(x,last)/last,v=Math.min(y,last)/last;
      used[i]=vertices.length/3;
      vertices.push((u-.5)*width,heights[i],(v-.5)*width);
      uv.push(u,1-v);
    }
    return used[i];
  }
  // Bare graded paper is already behind the canvas. Skip fully flat faces.
  const bare=(x,y)=>heights[index(x,y)]+.1*width*(Math.min(y,last)/last-.5)<1e-6;
  function emit(ax,ay,bx,by,cx,cy) {
    const x=(ax+bx)/2,y=(ay+by)/2;
    if(Number.isInteger(x) && Number.isInteger(y) && errors[index(x,y)]>tolerance) {
      emit(cx,cy,ax,ay,x,y);
      emit(bx,by,cx,cy,x,y);
      return;
    }
    if(bare(ax,ay) && bare(bx,by) && bare(cx,cy)) return;
    faces.push(vertex(ax,ay),vertex(bx,by),vertex(cx,cy));
  }
  emit(0,size,size,0,0,0);
  emit(size,0,0,size,size,size);
  const geo=new THREE.BufferGeometry();
  geo.setIndex(faces);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  return geo;
}

// Capture the already rendered overhead ink and water BEFORE the first tree.
// The texture is attached to the 3D surface, not a screen-space billboard.
export function createOrbit(scene) {
  let patch;
  function reset() {
    if (!patch) return;
    scene.remove(patch);
    patch.geometry.dispose();
    patch.material.uniforms.wash.value.dispose();
    patch.material.dispose();
    patch=null;
  }
  function prepare(renderer,heights,depth) {
    reset();
    const texture=new THREE.FramebufferTexture(renderer.domElement.width,renderer.domElement.height);
    texture.minFilter=texture.magFilter=THREE.LinearFilter;
    renderer.copyFramebufferToTexture(texture);
    const material=new THREE.ShaderMaterial({
      uniforms:{wash:{value:texture}},
      vertexShader:`varying vec2 coord;
        void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D wash;varying vec2 coord;
        void main(){gl_FragColor=texture2D(wash,coord);}`
    });
    patch=new THREE.Mesh(surface(heights,depth),material);
    patch.visible=false;
    scene.add(patch);
  }
  function display(active) {
    if (!patch) return false;
    patch.visible=active;
    return active;
  }
  return {prepare,display,reset};
}
