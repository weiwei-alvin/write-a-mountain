import * as THREE from './vendor/three-0.170.0/build/three.module.min.js';
import {width} from './terrain.mjs';

// Only the landscape view, never the paper or the top-down writing guide.
export const mistVisible = (enabled, active, tilt) => enabled && active && tilt > .55;
export const mistSeconds = (now, start, reduced) => reduced ? 0 : Math.max(0, (now-start)/1000);
export const mistOpacity = tilt => .18*Math.min(1, Math.max(0, (tilt-.55)/.45));

export function createMist() {
  // One low plane follows the ground grade. The relief and water depth-test
  // against it naturally; no changes to the terrain data or simulation.
  const geometry = new THREE.PlaneGeometry(width,width);
  geometry.rotateX(-Math.PI/2);
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,.155-.10*p.getZ(i));
  p.needsUpdate=true;
  geometry.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    uniforms:{seconds:{value:0},strength:{value:0},paperTone:{value:new THREE.Color(0xf3efe5)}},
    transparent:true,depthTest:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 pt;
      void main(){pt=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 pt;
      uniform float seconds,strength;
      uniform vec3 paperTone;
      void main(){
        // Long, irregular wisps in the middle distance, with feathered ends.
        float x=pt.x-seconds*.025;
        float curve=.12*sin(3.2*x)+.045*sin(8.1*x+1.6);
        float a=1.-smoothstep(.015,.19,abs(pt.y+.27-curve));
        float b=1.-smoothstep(.01,.14,abs(pt.y-.17+.10*sin(3.8*x-1.3)));
        float feather=(1.-smoothstep(.75,1.27,abs(pt.x)))*
                      (1.-smoothstep(.66,1.24,abs(pt.y)));
        float texture=.50+.50*sin(5.1*x+pt.y*5.8+.65*sin(9.2*x));
        float alpha=max(a,b*.64)*feather*(.45+.55*texture)*strength;
        gl_FragColor=vec4(paperTone,alpha);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.visible=false;
  function update(enabled,active,tilt,seconds) {
    mesh.visible=mistVisible(enabled,active,tilt);
    if(mesh.visible){
      material.uniforms.seconds.value=seconds;
      material.uniforms.strength.value=mistOpacity(tilt);
    }
  }
  return {mesh,update};
}
