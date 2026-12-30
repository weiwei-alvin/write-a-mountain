import * as THREE from './vendor/three-0.170.0/build/three.module.min.js';
import { size, width } from './terrain.mjs';

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true});
  renderer.setSize(960, 960, false);
  renderer.setClearColor(0xfffef9);
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,12);
  const scene = new THREE.Scene();
  const geometry = new THREE.PlaneGeometry(width, width, size-1, size-1);
  geometry.rotateX(-Math.PI/2);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({color:0xaaaaaa, roughness:1}));
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(-3, 4, 2);
  scene.add(mesh, sun, new THREE.AmbientLight(0xffffff, .65));

  let yaw, tilt, drag, frame;
  function draw() {
    // The first view matches the paper exactly. Fit the corners during orbit.
    const extent = width/2 * (Math.abs(Math.cos(yaw)) + Math.abs(Math.sin(yaw)));
    const half = Math.max(extent, extent*Math.cos(tilt) + Math.sin(tilt));
    camera.zoom = 1/half;
    camera.updateProjectionMatrix();
    camera.rotation.order = 'YXZ';
    camera.rotation.set(tilt-Math.PI/2, yaw, 0);
    camera.position.set(0,0,5).applyQuaternion(camera.quaternion);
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
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (e.pointerId === drag?.id) drag = null;
  };

  function stop() {
    cancelAnimationFrame(frame);
    drag = null;
  }
  function show(field, onComplete) {
    stop();
    const position = geometry.attributes.position;
    field.forEach((height,i) => position.setY(i,height));
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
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
      frame = requestAnimationFrame(t < 1 ? descend : onComplete);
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
  return {show, stop, overhead, reset};
}
