import * as THREE from './vendor/three-0.170.0/build/three.module.min.js';
import {size,width} from './terrain.mjs';
import {treeRandom,treeStyle} from './forest-style.mjs';

// A pair of batches for the entire grove. Positions are rooted in the original
// height field, so nearer ridges can occlude individual branches and ink dots.
export function createForest(scene) {
  const born = new Map();
  const time = {value:0}, pixels = {value:1};
  const group = new THREE.Group();
  scene.add(group);
  function clear() {
    for (const part of group.children) {
      part.geometry.dispose();
      part.material.dispose();
    }
    group.clear();
  }
  function batch(data,leaf,fast=false) {
    const buffer=new THREE.InterleavedBuffer(new Float32Array(data),11);
    const geo=new THREE.BufferGeometry();
    for (const [key,count,start] of [['position',3,0],['root',3,3],['tint',3,6],['birth',1,9],['radius',1,10]]) {
      geo.setAttribute(key,new THREE.InterleavedBufferAttribute(buffer,count,start));
    }
    const mat=new THREE.ShaderMaterial({
      uniforms:{time,pixels}, side:THREE.DoubleSide,
      defines:leaf?{FOLIAGE:1}:{},
      vertexShader:`
        attribute vec3 root,tint;
        attribute float birth,radius;
        uniform float time,pixels;
        varying vec3 tone;
        void main(){
          float growth=.18+.82*smoothstep(0.,2.35,time-birth);
          vec3 p=mix(root,position,growth);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          tone=tint;
          #ifdef FOLIAGE
          gl_PointSize=max(1.,pixels*radius*growth);
          #endif
        }`,
      fragmentShader:`
        varying vec3 tone;
        void main(){
          vec3 ink=tone;
          #ifdef FOLIAGE
          vec2 q=gl_PointCoord*2.-1.;
          q.y=(q.y+.25*q.x)*1.48;
          float r=dot(q,q);
          float edge=1.+.12*sin(6.*q.x+4.*q.y)*sin(5.*q.y-2.*q.x);
          if(r>edge)discard;
          ink*=.81+.40*r;
          #endif
          gl_FragColor=vec4(ink,1.);
          #include <colorspace_fragment>
        }`
    });
    const part=leaf ? new THREE.Points(geo,mat)
      : fast ? new THREE.LineSegments(geo,mat) : new THREE.Mesh(geo,mat);
    part.userData.fast=fast;
    part.visible=!fast;
    part.frustumCulled=false;
    group.add(part);
  }
  function plant(world,now) {
    clear();
    const wood=[],leaves=[],lines=[],dots=[];
    for (const i of world.seedlings) {
      const x=i%size,z=Math.floor(i/size);
      const base=[(x/(size-1)-.5)*width,world.heights[i],(z/(size-1)-.5)*width];
      const style=treeStyle(i,base[1],world.flow);
      const {height:h,lean,bend,tone,spread,angle,count,wet,form,delay}=style;
      const rnd=treeRandom(i^0x5a31);
      if (!born.has(i)) born.set(i,now+delay);
      const birth=born.get(i);
      const trunk=t=>[base[0]+h*t*(lean+.049*Math.sin(7*t)),base[1]+h*t,base[2]+h*t*bend];
      function branch(a,b,r) {
        // Dragging uses the centreline of the same branch.
        for (const p of [a,b]) lines.push(...p,...base,.026,.029,.019,birth,0);
        // Two crossed tapered ribbons keep twigs visible from either side.
        for(const axis of [0,2]) {
          for(const k of [0,1,2,2,1,3]) {
            const p=(k<2?a:b).slice();
            p[axis]+=(k%2?1:-1)*r*(k<2?1:.48);
            wood.push(...p,...base,.026,.029,.019,birth,0);
          }
        }
      }
      for(let j=0;j<count;j++) {
        branch(trunk(j/count),trunk((j+1)/count),.0029*(1-.7*j/count));
        const t=j/count, a=angle+j*2.4;
        const crown=form===0 ? 1-.72*t : form===1 ? .58+.55*Math.sin(Math.PI*t) : .65+.45*Math.sin(Math.PI*t*.8);
        const reach=h*spread*crown*(.65+.60*rnd());
        const ax=reach*Math.cos(a),az=reach*Math.sin(a);
        const start=trunk((form===1?.34:.20)+(form===1?.57:.72)*t);
        const elbow=[start[0]+ax*.54,start[1]+h*.069,start[2]+az*.54];
        const tip=[start[0]+ax,start[1]+h*(.11+.08*rnd()),start[2]+az];
        branch(start,elbow,.00155);
        branch(elbow,tip,.00112);
        const n=8+Math.floor(wet*6);
        for(let k=0;k<n;k++) {
          const dx=rnd()-.5,dz=rnd()-.5;
          const py=(rnd()-.39)*.14;
          const light=tone*(.48+1.12*rnd())*(.78+.48*t+py);
          leaves.push(tip[0]+dx*h*(.22+.13*wet),tip[1]+py*h,tip[2]+dz*h*(.22+.13*wet),
            ...base,.080*light,.130*light,.064*light,birth,h*(.041+.101*rnd()));
        }
      }
    }
    if(wood.length) {
      batch(wood,false);
      batch(leaves,true);
      // Use a third of the ink dots at a wider radius. Each cluster has at least eight.
      for(let i=0;i<leaves.length;i+=33) {
        for(let k=0;k<10;k++) dots.push(leaves[i+k]);
        dots.push(leaves[i+10]*1.52);
      }
      batch(lines,false,true);
      batch(dots,true,true);
    }
  }
  return {
    plant,
    moving(active) {
      for(const part of group.children) part.visible=part.userData.fast===active;
    },
    reset(){clear();born.clear();},
    update(now,scale){time.value=now;pixels.value=scale;}
  };
}
