import * as T from './vendor/three-0.170.0/build/three.module.min.js';
import {width} from './terrain.mjs';
import {writingBrush} from './writing-brush.js';

const V=(...v)=>new T.Vector3(...v);
const ease=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b);
const mix=T.MathUtils.lerp;
// The held sheet is 72.8 cm across. A common uniform scale lets the
// landscape expand about its ground origin without putting the observer
// under the ground or scaling the height array independently.
const metres=.28, eye=5.8, distance=5.5;
const down=Math.atan2(eye,distance);
const flat=new T.Quaternion().setFromAxisAngle(V(1,0,0),-Math.PI/2);

// A single reusable rig per renderer. The ground has no depth writes, so the
// real drainage grade and the shore remain visible below the datum.
export function props(scene,renderer,sheet,source,mesh){
  const fixedCamera=new URLSearchParams(location.search).has('fixedCamera');
  const wide=fixedCamera||new URLSearchParams(location.search).has('wide');
  const ivory=new T.Color(0xf8f4e9);
  const camera=new T.PerspectiveCamera(68,1,.015,400);
  const ground=new T.Mesh(new T.PlaneGeometry(500,500),new T.ShaderMaterial({
    depthWrite:false,uniforms:{paper:{value:sheet},contact:{value:1},pen:{value:1},unit:{value:metres},merge:{value:0},growth:{value:0}},
    vertexShader:`varying vec2 pos;
      void main(){pos=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D paper;
      uniform float contact,merge,pen,unit,growth;
      varying vec2 pos;
      // Irregular dry clay cells anchored to the same ground as the ink.
      vec2 seedPoint(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.xx+q.yz)*q.zy);
      }
      float clay(vec2 p){
        vec2 cell=floor(p),f=fract(p);
        float a=9.,b=9.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          vec2 g=vec2(float(i),float(j));
          vec2 v=g+.08+.84*seedPoint(cell+g)-f;
          float d=dot(v,v);
          b=min(b,max(a,d));a=min(a,d);
        }
        return sqrt(b)-sqrt(a);
      }
      void main(){
        float d=length(cameraPosition.xz/unit-pos);
        float farLight=smoothstep(1.,42.,d);
        vec3 fibre=texture2D(paper,fract(pos*vec2(.21,-.21))).rgb;
        vec3 c=mix(vec3(.747,.634,.508),vec3(.948,.864,.744),farLight);
        c+=(fibre-vec3(.85,.80,.70))*.55*(1.-farLight);
        // The landing footprint bleeds outwards, leaving the surrounding
        // cracked ground legible until uplift carries the wash past it.
        float radius=length(pos)+.09*sin(pos.x*5.)*sin(pos.y*7.);
        float distanceMix=1.-smoothstep(1.15+growth*7.,2.9+growth*19.,radius);
        float local=merge*(distanceMix+(1.-distanceMix)*growth);
        c=mix(c,fibre,abs(merge<0.?merge:local)*(1.-smoothstep(1.1,5.,length(pos))));
        float separation=1.-contact;
        vec2 q=abs(pos-vec2(.028,.044)-separation*vec2(.12,.13))-1.3;
        float shadow=1.-smoothstep(-.018-.32*separation,.085+.58*separation,max(q.x,q.y));
        float brush=1.-smoothstep(.02,.12,length(pos-vec2(1.89,1.02)-vec2(-.22,-.976)*clamp(dot(pos-vec2(1.89,1.02),vec2(-.22,-.976)),0.,1.74)));
        c*=1.-contact*(shadow*.32+pen*brush*.22);
        if(merge>=0. && local<1. && d<68.){
          vec2 q=pos*.86;
          q+=.086*sin(q.yx*3.1)+.032*sin(q.yx*9.7)+.008*sin(q.yx*36.);
          float gap=clay(q);
          float w=max(.008,fwidth(gap));
          float crack=1.-smoothstep(.002,.018+w,gap);
          float broken=.52+.24*sin(pos.x*2.+sin(pos.y))+.20*sin(pos.y*5.2+pos.x);
          float dry=(1.-local)*(1.-smoothstep(10.,52.,d));
          c*=1.-dry*(.14+.39*crack*broken+.085*gap+.05*sin(q.x*.56+sin(q.y*.9)));
        }
        vec3 earth=vec3(.938686,.904661,.814847)+(fibre-vec3(.87,.82,.74))*.16*(1.-smoothstep(2.,13.,d));
        c=mix(c,earth,smoothstep(0.,1.,local));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  ground.rotation.x=-Math.PI/2;
  ground.renderOrder=-5;
  const rig=new T.Group(), page=new T.Group();
  scene.add(rig);
  rig.add(page,ground);
  const light=new T.DirectionalLight(0xffedd6,2);
  light.position.set(-3,6,2);
  rig.add(light,new T.HemisphereLight(0xfffaf0,0xffdfbd,1.57));
  const geometry=new T.PlaneGeometry(width,width);
  const paper=new T.Mesh(geometry,new T.MeshBasicMaterial({map:sheet,transparent:true}));
  const art=new T.CanvasTexture(source);
  art.colorSpace=T.SRGBColorSpace;
  art.generateMipmaps=false;
  art.minFilter=T.LinearFilter;
  const marks=new T.Mesh(geometry,new T.MeshBasicMaterial({map:art,transparent:true,depthWrite:false}));
  marks.position.z=.0004;
  marks.renderOrder=2;
  // A narrow irregular fibre fringe outside the writable square. The
  // four UV corners and every ink sample stay on the original plane.
  const rim=[],triangles=[];
  for(let side=0;side<4;side++){
    const c=Math.cos(side*Math.PI/2),s=Math.sin(side*Math.PI/2);
    for(let i=0;i<=144;i++){
      const k=rim.length/3;
      const u=width*(i/144-.5);
      const deckle=.006+.004*Math.sin(42*i+side)+.004*Math.sin(i*.53);
      for(const v of [1.298,1.306+deckle])rim.push(c*u-s*v,s*u+c*v,-.0005);
      if(i)triangles.push(k-2,k,k-1,k,k+1,k-1);
    }
  }
  const border=new T.BufferGeometry();
  border.setAttribute('position',new T.Float32BufferAttribute(rim,3));
  border.setIndex(triangles);
  const edge=new T.Mesh(border,new T.MeshBasicMaterial({color:0xe1ccb0,transparent:true}));
  page.add(edge,paper,marks);
  const brush=writingBrush(page);
  const tip=V(1.02,-.49,.065);
  const sky=new T.Color(0xf9efe1);
  let last=()=>{},pending=0,dirty=false;
  function projection(fov,budget){
    const w=innerWidth,h=innerHeight,s=Math.min(1,budget/Math.max(w,h));
    const x=Math.round(w*s),y=Math.round(h*s);
    if(renderer.domElement.width!==x||renderer.domElement.height!==y)renderer.setSize(x,y,false);
    camera.far=400;
    camera.aspect=w/h;
    camera.fov=fov;
    camera.updateProjectionMatrix();
    rig.visible=true;
    scene.background=sky;
  }
  function present(t,release=false){
    mesh.material.uniforms.landscape.value=0;
    cancelAnimationFrame(pending);
    pending=0;
    last=()=>present(t,release);
    page.visible=true;
    const lift=release?1-ease(t,.06,.79):ease(t,0,1);
    const lean=release?ease(t,.04,.82):0;
    const pitch=release?mix(.215,down,lean):mix(.115,.215,lift);
    projection(mix(70,62,lift),t===0||t===1?1120:820);
    rig.scale.setScalar(metres);
    camera.position.set(0,eye,distance).multiplyScalar(metres);
    ground.material.uniforms.unit.value=metres;
    ground.material.uniforms.pen.value=release?0:1;
    camera.rotation.set(-pitch,0,0,'YXZ');
    camera.updateMatrixWorld();
    const reach=2.78/Math.min(1,camera.aspect*1.03);
    const heldY=eye-Math.sin(.215)*reach;
    const heldZ=distance-Math.cos(.215)*reach;
    page.position.set(0,mix(.005,heldY,lift),mix(0,heldZ,lift));
    if(!release){
      page.position.set(0,heldY-4.1*(1.-lift),heldZ);
      page.visible=t>0;
    }
    if(release){
      page.position.z-=.39*Math.sin(Math.PI*lift);
      page.position.x=.10*Math.sin(Math.PI*lift);
    }
    const rotation=new T.Quaternion().setFromEuler(new T.Euler(-.37,-.07,-.033,'YXZ'));
    page.quaternion.slerpQuaternions(flat,rotation,release?lift:.74+.26*lift);
    const fade=release?ease(t,.79,1):0;
    paper.material.opacity=1-fade;
    paper.material.color.setRGB(1,.935+.03*lift,.835+.055*lift);
    edge.material.opacity=1-fade;
    ground.material.uniforms.contact.value=release?(1-ease(lift,0,.38))*(1-fade):0;
    ground.material.uniforms.growth.value=0;
    ground.material.uniforms.merge.value=fade;
    if(fade>0)scene.background=sky.clone().lerp(ivory,fade);
    brush(release?1-ease(t,0,.29):ease(t,.33,.75),release,tip);
    if(dirty){art.needsUpdate=true;dirty=false;}
    renderer.render(scene,camera);
  }
  function project(x,y){
    const v=V((x-.5)*width,(.5-y)*width,0).applyMatrix4(page.matrixWorld).project(camera);
    return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2];
  }
  function hit(clientX,clientY){
    const ray=new T.Raycaster();
    ray.setFromCamera({x:2*clientX/innerWidth-1,y:1-2*clientY/innerHeight},camera);
    const local=ray.ray.applyMatrix4(page.matrixWorld.clone().invert());
    const p=local.intersectPlane(new T.Plane(V(0,0,1),0),V());
    return p?{x:p.x/width+.5,y:.5-p.y/width}:null;
  }
  function point(x,y,draw){
    tip.set((T.MathUtils.clamp(x,0,1)-.5)*width,(.5-T.MathUtils.clamp(y,0,1))*width,draw ? .002 : .068);
    dirty ||= draw;
    if(!pending)pending=requestAnimationFrame(()=>{pending=0;last();});
  }
  function terrain(pose,plan,tilt,yaw,returning=0){
    page.visible=false;
    if(mesh.parent!==rig)rig.add(mesh);
    ground.material.uniforms.contact.value=0;
    const landscape=!returning;
    // Negative keeps the original paper blend on return to writing.
    ground.material.uniforms.merge.value=landscape?1:-1;
    ground.material.uniforms.growth.value=landscape?ease(pose.scale,.001,.99):0;
    const uniforms=mesh.material.uniforms;
    uniforms.landscape.value=landscape?(wide?1:2):0;
    uniforms.summit.value=plan.peaks.reduce((a,b)=>b.y>a.y?b:a,{x:0,y:0}).x;
    const turn=T.MathUtils.clamp(pose.tilt/plan.tilt,0,1);
    const aspect=innerWidth/innerHeight;
    // Express eye height and distance in terrain units as the world grows
    // around the writer. Aim progressively above the base, never change heights.
    const approach=Math.min(turn/.78,1);
    const rise=ease(turn,.78,1);
    // Frame actual summits even on a narrow display. Keep the whole flat
    // stroke envelope in view until the first A03 height change.
    const flatDistance=wide?Math.max(3.04,1.56+3.34/aspect):Math.max(1.83,.75+1.69/aspect);
    let end=1.18;
    if(wide){
      end=fixedCamera?1.98:Math.max(3.16,1.05+3.45/aspect);
      for(const p of plan.peaks){
        const lateral=Math.abs(p.x*Math.cos(plan.yaw)-p.z*Math.sin(plan.yaw));
        const depth=p.z*Math.cos(plan.yaw)+p.x*Math.sin(plan.yaw);
        end=Math.max(end,depth+lateral/(.27*aspect),depth+(p.y-.29)/.242);
      }
    }else{
      // Stand beyond the foremost ink, including the displaced bank.
      for(const [x0,,,x1,,z1] of plan.blocks){
        const depth=Math.max(x0*Math.sin(plan.yaw),x1*Math.sin(plan.yaw))+z1*Math.cos(plan.yaw);
        end=Math.max(end,depth+.105);
      }
    }
    const growth=wide?rise:ease(pose.scale,.001,1);
    let z=mix(distance,flatDistance,approach)+growth*(end-flatDistance);
    if(wide&&!fixedCamera)yaw+=.12*rise*(1-returning);
    const rest=wide?(fixedCamera ? .14 : .265):.042;
    const level=wide ? .62 : .39;
    const height=mix(eye,level,approach)-(level-rest)*growth;
    let y=height;
    const target=.29*rise;
    let fov=wide?mix(70,49,approach)-13*rise:mix(70,51,approach)-5*pose.focus;
    let pitch=Math.atan2(y-target,z);
    if(!wide){
      // Lift the gaze as the peak passes eye level. Pitch is independent
      // of the player's height; looking up never orbits below the ground.
      const up=T.MathUtils.degToRad(23);
      pitch=mix(Math.atan2(mix(eye,level,approach),mix(distance,flatDistance,approach)),-up,
        .7*growth+.3*pose.focus);
      if(pose.done)pitch=T.MathUtils.clamp(pitch+plan.tilt-tilt,-1.1,1.25);
    }else if(pose.done){
      pitch=T.MathUtils.clamp(pitch+plan.tilt-tilt,-.13,Math.PI/2);
      const radius=Math.hypot(z,y-target);
      z=radius*Math.cos(pitch);
      y=target+radius*Math.sin(pitch);
    }
    if(returning){
      const side=Math.min(.88*innerWidth,.86*innerHeight,innerHeight-108);
      const span=Math.hypot(z,y-target)*Math.tan(fov*Math.PI/360);
      pitch=mix(pitch,Math.PI/2,returning);
      fov=mix(fov,1,returning);
      const r=mix(span,width*.5*innerHeight/side,returning)/Math.tan(fov*Math.PI/360);
      z=r*Math.cos(pitch);
      y=r*Math.sin(pitch)+target*(1-returning);
    }
    projection(fov,pose.done?1120:760);
    if(landscape)scene.background=ivory;
    // 1.624 m at rest. During the film, scale distance and landscape
    // together. Once orbit takes over, preserve its own altitude.
    const unit=metres*eye/height;
    rig.scale.setScalar(unit);
    ground.material.uniforms.unit.value=unit;
    const bearing=wide?yaw:pose.yaw*(1-returning);
    camera.position.set(Math.sin(bearing)*z,y,Math.cos(bearing)*z).multiplyScalar(unit);
    camera.far=400*unit;
    camera.updateProjectionMatrix();
    camera.rotation.set(-pitch,yaw,0,'YXZ');
    renderer.render(scene,camera);
  }
  function hide(){
    mesh.material.uniforms.landscape.value=0;
    cancelAnimationFrame(pending);
    pending=0;
    if(mesh.parent===rig)scene.add(mesh);
    rig.visible=false;
    scene.background=sheet;
  }
  return {present,project,hit,point,hide,terrain,refresh:()=>last(),invalidate:()=>{dirty=true;}};
}
