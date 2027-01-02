import {props} from './genesis.js';
import {createOrbit} from './orbit.js';
import {createForest} from './forest.js';
import { inkMaterial } from './wash.js';
import { createLake } from './lake.js';
import * as THREE from './vendor/three-0.170.0/build/three.module.min.js';
import { fallTicks } from './rain.mjs';
import { size, width } from './terrain.mjs';
import {prepareCinematic,cinematicPose,frameFor,END_MS,burstPose,BURST_MS} from './cinematic.mjs';

export function createView(canvas,resumePaper=null) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
  renderer.setSize(960, 960, false);
  renderer.setClearColor(0xfffef9);
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,12);
  const scene = new THREE.Scene();
  const geometry = new THREE.PlaneGeometry(width, width, size-1, size-1);
  geometry.rotateX(-Math.PI/2);
  // Moving preview uses only real vertices at every other grid coordinate.
  // Physics and all full-resolution normals/height samples are untouched.
  // Restore the identical full index at the final frame or any cancellation.
  const fullIndex=geometry.index;
  const coarseIndices=[];
  const last=size-1;
  for(let row=0;row<last;row+=2)for(let col=0;col<last;col+=2){
    const r=Math.min(last,row+2),c=Math.min(last,col+2);
    const a=row*size+col,b=r*size+col,d=row*size+c,e=r*size+c;
    coarseIndices.push(a,b,d,b,e,d);
  }
  const motionIndex=new THREE.Uint16BufferAttribute(coarseIndices,1);
  function detail(moving){const index=moving?motionIndex:fullIndex;if(geometry.index!==index)geometry.setIndex(index);}

  const mesh = new THREE.Mesh(geometry, inkMaterial(scene));
  scene.add(mesh);

  const lake = createLake(geometry, mesh.material.uniforms.noise.value);
  scene.add(lake.mesh);
  const forest=createForest(scene);
  const orbit=createOrbit(scene);
  const paper=scene.background;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let yaw, tilt, drag, frame;
  let focusPlan=null,focusBlend=0,revealFinish=null;
  const right=new THREE.Vector3(),up=new THREE.Vector3();
  let forestMode=false, growingUntil=0, pendingDrag=0;
  // The detailed meshes stay intact for the final frame and saved pictures.
  function moving(active) {
    if (!forestMode) return;
    const preview=orbit.display(active);
    mesh.visible=lake.mesh.visible=!preview;
    // The section already displays the same sheet as the WebGL background.
    scene.background=preview ? null : paper;
    renderer.setClearAlpha(preview ? 0 : 1);
    forest.moving(preview);
    const side=active ? 480 : 960;
    if (canvas.width!==side) renderer.setSize(side,side,false);
  }
  function plant(world) {
    forestMode=true;
    cancelAnimationFrame(frame);
    const start=performance.now();
    forest.plant(world,start/1000);
    growingUntil=reducedMotion.matches?0:start+2800;
    function grow() {
      draw();
      if (!reducedMotion.matches && performance.now()-start<2800) frame=requestAnimationFrame(grow);
    }
    grow();
  }
  function finishGrowth() {
    if (performance.now()<growingUntil) {
      frame=requestAnimationFrame(()=>{draw();finishGrowth();});
    }
  }
  function look() {
    cancelAnimationFrame(frame);
    const start=performance.now();
    function lower() {
      const t=reducedMotion.matches?1:Math.min(1,(performance.now()-start)/1500);
      moving(t<1);
      tilt=THREE.MathUtils.degToRad(70)*t*t*(3-2*t);
      draw();
      if(t<1) frame=requestAnimationFrame(lower);
      else finishGrowth();
    }
    lower();
  }
  let firstPerson=false, currentPose, returning=0;
  function draw() {
    if(firstPerson){
      stage.terrain(currentPose,focusPlan,tilt,yaw,returning);
      return;
    }
    const fitted=frameFor(focusPlan,{yaw,tilt,scale:mesh.scale.y,focus:focusBlend});
    camera.zoom = 1/fitted.half;
    camera.updateProjectionMatrix();
    camera.rotation.order = 'YXZ';
    camera.rotation.set(tilt-Math.PI/2, yaw, 0);
    camera.position.set(0,0,5).applyQuaternion(camera.quaternion);
    if(focusBlend){
      right.set(1,0,0).applyQuaternion(camera.quaternion);
      up.set(0,1,0).applyQuaternion(camera.quaternion);
      camera.position.addScaledVector(right,fitted.targetX).addScaledVector(up,fitted.targetY);
    }
    forest.update(performance.now()/1000+(reducedMotion.matches?3:0),canvas.width*camera.zoom/2);
    renderer.render(scene,camera);
  }

  canvas.onpointerdown = e => {
    if (drag || e.button !== 0) return;
    if(resumePaper?.(e))return;
    // The model is only the pointer target after the paper correction grace.
    // A drag then settles at exactly the terminal frame before taking control.
    if(revealFinish)finishReveal();
    if (forestMode) {cancelAnimationFrame(frame);finishGrowth();}
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, yaw, tilt};
  };
  canvas.onpointermove = e => {
    if (e.pointerId !== drag?.id) return;
    const dx = (e.clientX-drag.x)/canvas.clientWidth;
    const dy = (e.clientY-drag.y)/canvas.clientHeight;
    yaw = drag.yaw - dx * Math.PI * 2;
    // A first horizontal drag should reveal relief even from directly above.
    const pitch = drag.tilt === 0 ? Math.max(Math.abs(dy), Math.abs(dx)) : dy;
    tilt = THREE.MathUtils.clamp(drag.tilt + pitch*Math.PI, 0, Math.PI*.46);
    if (!forestMode) return draw();
    if (!pendingDrag) pendingDrag=requestAnimationFrame(()=>{
      pendingDrag=0;
      moving(true);
      draw();
    });
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (e.pointerId !== drag?.id) return;
    drag=null;
    if (forestMode) {
      cancelAnimationFrame(pendingDrag);
      pendingDrag=0;
      moving(false);
      draw();
    }
  };

  let streaks;
  function clearRain() {
    if (!streaks) return;
    scene.remove(streaks);
    streaks.geometry.dispose();
    streaks.material.dispose();
    streaks = null;
  }

  let stage;
  function present(t,release=false,source) {
    stage ??= props(scene,renderer,paper,source,mesh);
    firstPerson=false;
    mesh.visible=false;
    stage.present(t,release);
  }
  function resize(){
    if(firstPerson)draw();
    else if(stage&&!mesh.visible)stage.refresh();
  }
  function dismiss(){
    if(!stage)return;
    firstPerson=false;
    returning=0;
    stage.hide();
    mesh.visible=true;
  }
  function releaseDrag(){
    if(drag && canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
    drag=null;
  }
  function stop() {
    dismiss();
    releaseDrag();
    cancelAnimationFrame(pendingDrag);
    pendingDrag=0;
    clearRain();
    lake.mesh.visible = false;
    cancelAnimationFrame(frame);
    revealFinish=null;
    mesh.material.releaseOriginalInk();
    detail(false);
    mesh.scale.y=1;
    drag = null;
  }
  function setTerrain(field) {
    mesh.material.paint(field);
    const position = geometry.attributes.position;
    field.forEach((height,i) => position.setY(i,height));
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }
  function show(field,onComplete,originalInk=null,instant=false) {
    stop();
    firstPerson=!!stage;
    setTerrain(field);
    focusPlan=prepareCinematic(field);
    focusBlend=0;
    mesh.material.useOriginalInk(originalInk);
    let start;
    const reduced=reducedMotion;
    const poseAt=firstPerson?burstPose:cinematicPose;
    const duration=firstPerson?BURST_MS:END_MS;
    function apply(elapsed,forceFinal=false){
      const pose=poseAt(focusPlan,elapsed,forceFinal||reduced.matches);
      currentPose=pose;
      yaw=pose.yaw;tilt=pose.tilt;focusBlend=pose.focus;mesh.scale.y=pose.scale;
      // Keep the same displaced vertices through the perspective handoff.
      detail(!firstPerson && !pose.done);
      mesh.material.uniforms.inkBlend.value=originalInk?pose.ink:0;
      // The matched opening is sharp; reduced moving render target; final 960.
      const pixels=pose.done||elapsed===0?960:480;
      if(!firstPerson&&canvas.width!==pixels)renderer.setSize(pixels,pixels,false);
      draw();
      return pose;
    }
    function finish(){
      if(revealFinish!==finish)return false;
      cancelAnimationFrame(frame);
      revealFinish=null;
      apply(duration,true);
      mesh.material.releaseOriginalInk();
      onComplete?.();
      return true;
    }
    revealFinish=finish;
    function descend(){
      if(revealFinish!==finish)return;
      const elapsed=start===undefined?0:performance.now()-start;
      if(instant||reduced.matches||elapsed>=duration){finish();return;}
      apply(elapsed);
      start??=performance.now();
      frame=requestAnimationFrame(descend);
    }
    descend();
  }
  function finishReveal(){return revealFinish?.()??false;}
  function overhead(onComplete, woodWorld) {
    moving(false);
    const fromEye=firstPerson;
    const keepLake = lake.mesh.visible;
    stop();
    firstPerson=fromEye;
    lake.mesh.visible = keepLake;
    const start = performance.now();
    const initialTilt = tilt;
    const initialYaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const initialFocus=focusBlend;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    function ascend() {
      const t = reduced.matches ? 1 : Math.min(1, (performance.now()-start)/1000);
      const remaining = 1 - t*t*(3 - 2*t);
      moving(t<1);
      yaw = initialYaw * remaining;
      if(fromEye){
        returning=1-remaining;
        if(t===1){
          dismiss();
          renderer.setSize(960,960,false);
          canvas.classList.remove('immersive');
        }
      }
      tilt = initialTilt * (fromEye && t<1?1:remaining);
      focusBlend = initialFocus * remaining;
      draw();
      if (t < 1) frame = requestAnimationFrame(ascend);
      else {
        focusBlend=0;focusPlan=null;
        if (woodWorld) orbit.prepare(renderer,woodWorld.heights,woodWorld.flow.depth);
        onComplete();
        finishGrowth();
      }
    }
    ascend();
  }

  function reset() {
    moving(false);
    forestMode=false;
    growingUntil=0;
    forest.reset();
    orbit.reset();
    stop();
    yaw = tilt = 0;
    focusPlan=null;focusBlend=0;
    mesh.scale.y = 1;
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) position.setY(i, 0);
    position.needsUpdate = true;
    renderer.clear();
  }
  function rainfall(rain, heights, advanceFlow, onComplete) {
    stop();
    focusPlan=null;focusBlend=0;
    renderer.setSize(480, 480, false);
    const lines = new THREE.BufferGeometry();
    const points = new THREE.BufferAttribute(new Float32Array(rain.drops.length*6),3);
    points.setUsage(THREE.DynamicDrawUsage);
    lines.setAttribute('position',points);
    streaks = new THREE.LineSegments(lines,new THREE.LineBasicMaterial({color:0x11699a}));
    streaks.frustumCulled = false;
    scene.add(streaks);
    const start = performance.now();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function updateWater(elapsed) {
      lake.update(advanceFlow(elapsed), reduced ? 0 : elapsed/1000);
    }
    function afterRain() {
      updateWater(performance.now()-start);
      draw();
      frame = requestAnimationFrame(afterRain);
    }
    function renderRain() {
      const elapsed = performance.now()-start;
      const t = reduced ? 1 : Math.min(1,elapsed/600);
      // End at 20 degrees above the horizon to see over the lower stroke.
      tilt = THREE.MathUtils.degToRad(70) * t*t*(3-2*t);
      updateWater(elapsed);
      if (rain.done) {
        frame = requestAnimationFrame(afterRain);
        clearRain();
        renderer.setSize(960, 960, false);
        draw();
        onComplete();
        return;
      }
      let n = 0;
      for (let i=rain.arrived; i<rain.drops.length; i++) {
        const drop = rain.drops[i];
        if (drop.start>rain.tick) break;
        const age = (rain.tick-drop.start)/fallTicks;
        const x = (drop.cell%size/(size-1)-.5)*width;
        const z = (Math.floor(drop.cell/size)/(size-1)-.5)*width;
        const y = heights[drop.cell]+.8*(1-age*age);
        points.setXYZ(n++,x,y,z);
        points.setXYZ(n++,x,y+.025+.065*age,z);
      }
      points.needsUpdate = true;
      lines.setDrawRange(0,n);
      draw();
      frame = requestAnimationFrame(renderRain);
    }
    renderRain();
  }
  // Read the frame in the same task as draw, before WebGL clears its buffer.
  function capture(ctx, field) {
    if (field) {
      setTerrain(field);
      focusPlan=null;focusBlend=0;
      yaw = 0;
      tilt = THREE.MathUtils.degToRad(80);
    }
    moving(false);
    draw();
    const side=Math.max(canvas.width,canvas.height);
    const factor=ctx.canvas.width/side;
    if(canvas.width!==canvas.height)ctx.drawImage(paper.image,0,0,ctx.canvas.width,ctx.canvas.height);
    ctx.drawImage(canvas,(side-canvas.width)*factor/2,(side-canvas.height)*factor/2,
      canvas.width*factor,canvas.height*factor);
  }
  return {present,resize,project:(x,y)=>stage.project(x,y),hit:(x,y)=>stage.hit(x,y),point:(x,y,d)=>stage.point(x,y,d),
    invalidate:()=>stage?.invalidate(), releaseDrag, show, stop, overhead, reset, rainfall, capture, plant, look, finishReveal};
}
