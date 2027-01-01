import { inkMaterial } from './wash.js';
import { createLake } from './lake.js';
import { createMist, mistSeconds, mistVisible } from './mist.mjs';
import * as THREE from './vendor/three-0.170.0/build/three.module.min.js';
import { fallTicks } from './rain.mjs';
import { size, width } from './terrain.mjs';

export function createView(canvas, {mistEnabled = new URLSearchParams(location.search).get("mist") === "1"} = {}) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true});
  renderer.setSize(960, 960, false);
  renderer.setClearColor(0xfffef9);
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,12);
  const scene = new THREE.Scene();
  const geometry = new THREE.PlaneGeometry(width, width, size-1, size-1);
  geometry.rotateX(-Math.PI/2);
  const mesh = new THREE.Mesh(geometry, inkMaterial(scene));
  scene.add(mesh);

  const lake = createLake(geometry);
  scene.add(lake.mesh);
  // Trial is explicitly opt-in (?mist=1); no extra resource or loop in normal play.
  const mist = mistEnabled ? createMist() : null;
  if (mist) scene.add(mist.mesh);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let mistActive = false, mountainIdle = false, mistStart = 0, mistFrame;
  let yaw, tilt, drag, frame;
  function canDrift() {
    return mountainIdle && !motion.matches && !document.hidden &&
      mistVisible(mistEnabled,mistActive,tilt);
  }
  function idleMist() {
    mistFrame = undefined;
    if (!canDrift()) return;
    draw();
    syncIdleMist();
  }
  function stopIdleMist() {
    cancelAnimationFrame(mistFrame);
    mistFrame = undefined;
  }
  function syncIdleMist() {
    if (!canDrift()) stopIdleMist();
    else if (mistFrame === undefined) mistFrame = requestAnimationFrame(idleMist);
  }
  if (mist) {
    motion.addEventListener('change',syncIdleMist);
    document.addEventListener('visibilitychange',syncIdleMist);
  }
  function draw() {
    // The first view matches the paper exactly. Fit the corners during orbit.
    const extent = width/2 * (Math.abs(Math.cos(yaw)) + Math.abs(Math.sin(yaw)));
    const half = Math.max(extent, extent*Math.cos(tilt) + Math.sin(tilt));
    camera.zoom = 1/half;
    camera.updateProjectionMatrix();
    camera.rotation.order = 'YXZ';
    camera.rotation.set(tilt-Math.PI/2, yaw, 0);
    camera.position.set(0,0,5).applyQuaternion(camera.quaternion);
    mist?.update(mistEnabled,mistActive,tilt,mistSeconds(performance.now(),mistStart,motion.matches));
    renderer.render(scene,camera);
  }

  canvas.onpointerdown = e => {
    if (drag || e.button !== 0) return;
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
    draw();
    syncIdleMist();
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (e.pointerId === drag?.id) drag = null;
  };

  let streaks;
  function clearRain() {
    if (!streaks) return;
    scene.remove(streaks);
    streaks.geometry.dispose();
    streaks.material.dispose();
    streaks = null;
  }

  function stop() {
    mistActive = mountainIdle = false;
    stopIdleMist();
    if (mist) mist.mesh.visible = false;
    clearRain();
    lake.mesh.visible = false;
    cancelAnimationFrame(frame);
    drag = null;
  }
  function setTerrain(field) {
    const position = geometry.attributes.position;
    field.forEach((height,i) => position.setY(i,height));
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }
  function show(field, onComplete) {
    stop();
    setTerrain(field);
    yaw = tilt = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const endTilt = THREE.MathUtils.degToRad(80);
    let start;
    function descend() {
      const elapsed = start === undefined ? 0 : performance.now() - start;
      const t = reduced.matches ? 1 : Math.min(1, elapsed / 3000);
      // Render fewer pixels while moving. Keep the final projection at full resolution.
      const pixels = t < 1 ? 480 : 960;
      if (canvas.width !== pixels) renderer.setSize(pixels, pixels, false);
      tilt = endTilt * t * t * (3 - 2 * t);
      mesh.scale.y = Math.max(.001, 1 - (1 - Math.min(1, 6*t)) ** 3);
      draw();
      start ??= performance.now();
      // Give the final mountain frame a paint before exposing the caption.
      frame = requestAnimationFrame(t < 1 ? descend : () => {
        mistActive = mountainIdle = true;
        mistStart = performance.now();
        if (mist) {
          draw();
          syncIdleMist();
        }
        onComplete();
      });
    }
    descend();
  }
  function overhead(onComplete) {
    stop();
    const start = performance.now();
    const initialTilt = tilt;
    const initialYaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    function ascend() {
      const t = reduced.matches ? 1 : Math.min(1, (performance.now()-start)/1000);
      const remaining = 1 - t*t*(3 - 2*t);
      yaw = initialYaw * remaining;
      tilt = initialTilt * remaining;
      draw();
      if (t < 1) frame = requestAnimationFrame(ascend);
      else onComplete();
    }
    ascend();
  }

  function reset() {
    stop();
    yaw = tilt = 0;
    mesh.scale.y = 1;
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) position.setY(i, 0);
    position.needsUpdate = true;
    renderer.clear();
  }
  function rainfall(rain, heights, advanceFlow, onComplete) {
    stop();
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
        mistActive = true;
        mistStart = performance.now();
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
      yaw = 0;
      tilt = THREE.MathUtils.degToRad(80);
    }
    draw();
    ctx.drawImage(canvas, 0, 0);
  }
  return {show, stop, overhead, reset, rainfall, capture};
}
