import * as T from './vendor/three-0.170.0/build/three.module.min.js';
import {width} from './terrain.mjs';

// The orthographic working plane always spans exactly the input canvas.
// During descent the DOM raster stays above it, never painted into this group.
export function props(scene, camera, renderer, sheet) {
  const group = new T.Group();
  scene.add(group);
  function plane(side, map) {
    const object = new T.Mesh(new T.PlaneGeometry(side,side),
      new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    object.rotation.x=-Math.PI/2;
    group.add(object);
    return object;
  }
  const mask=document.createElement('canvas');
  mask.width=mask.height=512;
  const ctx=mask.getContext('2d');
  ctx.filter='blur(7px)';
  ctx.fillStyle='#43281280';
  ctx.fillRect(32,32,448,448);
  const shadow=plane(width*512/448,new T.CanvasTexture(mask));
  const paper=plane(width,sheet);
  paper.renderOrder=1;

  const brush=new T.Group();
  brush.position.set(1.61,.064,.29);
  brush.rotation.y=-.24;
  group.add(brush);
  // Axial sections of the lacquer, ferrule and tapered wet hair.
  function part(z,length,a,b,color) {
    const mesh=new T.Mesh(new T.CylinderGeometry(b,a,length,16),
      new T.MeshPhongMaterial({color,shininess:42}));
    mesh.rotation.x=Math.PI/2;
    mesh.position.z=z+length/2;
    brush.add(mesh);
  }
  part(-1,.14,.04,.04,0x2d2019);
  part(-.86,1.21,.04,.052,0x985229);
  part(.35,.04,.055,.055,0xe0ad59);
  part(.39,.25,.056,.058,0x291d17);
  part(.64,.15,.054,.062,0xb99063);
  part(.79,.29,.062,.001,0x241e1c);
  const light=new T.DirectionalLight(0xfff4de,2.2);
  light.position.set(-3,5,2);
  group.add(light,new T.AmbientLight(0xfff4de,1.1));
  const penShadow=plane(1,shadow.material.map);
  penShadow.material.opacity=.45;
  penShadow.scale.set(.13,2.39,1);
  penShadow.rotation.order='YXZ';
  penShadow.rotation.y=brush.rotation.y;
  penShadow.position.set(1.635,0,.31);

  function render(lift, lowering=false) {
    const distance=lowering?0:1-lift;
    camera.zoom=(1-.34*distance)/(width/2);
    camera.rotation.set(distance*.96-Math.PI/2,distance*.12,0,'YXZ');
    camera.position.set(0,0,5).applyQuaternion(camera.quaternion);
    camera.updateProjectionMatrix();
    paper.position.y=.005+.31*lift;
    shadow.position.set(.024+.12*lift,0,.045+.12*lift);
    shadow.material.opacity=lowering?lift:1-.55*lift;
    brush.visible=penShadow.visible=!lowering;
    renderer.render(scene, camera);
  }
  function dispose() {
    scene.remove(group);
    shadow.material.map.dispose();
    group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  }
  return {render,dispose};
}
