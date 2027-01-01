import * as T from './vendor/three-0.170.0/build/three.module.min.js';

// Dimensions in paper units. Local +z points out of the page toward the writer.
export function makeHands(parent) {
  const V=(...a)=>new T.Vector3(...a);
  const skin=0xd29973, palm=0xbb7959, nail=0xe9b896, sleeve=0x263638;
  const materials=new Map();
  const round=new T.SphereGeometry(1,12,8);
  const tubes=new Map();
  function form(group,geometry,color) {
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.84}));
    const obj=new T.Mesh(geometry,materials.get(color));
    group.add(obj);
    return obj;
  }
  function oval(g,p,scale,c=skin,angle=0) {
    const obj=form(g,round,c);
    obj.position.copy(p);
    obj.scale.set(...scale);
    obj.rotation.z=angle;
    return obj;
  }
  function link(g,a,b,r,s,c) {
    const key=s/r;
    if(!tubes.has(key))tubes.set(key,new T.CylinderGeometry(key,1,1,12));
    const obj=form(g,tubes.get(key),c);
    obj.scale.set(r,a.distanceTo(b),r);
    obj.position.lerpVectors(a,b,.5);
    obj.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize());
    return obj;
  }
  function finger(g,points,r,polish=false){
    let a;
    for(const [i,p] of points.entries()){
      const b=V(...p), radius=r*(1-i*.08);
      oval(g,b,[radius,radius,radius]);
      if(a)link(g,a,b,radius+.08*r,radius,skin);
      a=b;
    }
    if(polish)oval(g,a.clone().add(V(0,0,.76*r)),[r*.54,r*.65,r*.11],nail,-.6);
  }
  const left=new T.Group(),right=new T.Group(),brush=new T.Group();
  parent.add(left,right,brush);
  for(const [g,side] of [[left,-1],[right,1]]){
    const wrist=V(side*.11,-.21,-.03), cuff=V(side*.19,-.32,.02);
    link(g,wrist,cuff,.106,.124,palm);
    link(g,V(side*.24,-.378,.048),V(side*1.85,-2.67,.88),.192,.58,sleeve);
    link(g,cuff,V(side*.239,-.376,.047),.168,.19,0xe4d6b7);
    link(g,V(side*.239,-.376,.047),V(side*.25,-.389,.052),.19,.194,0x977047);
    oval(g,V(0,-.064,-.046),[.134,.225,.094],palm,side*.58);
  }
  // Four fingers support the back. The thumb crosses the deckle.
  for(let i=0;i<4;i++){
    const y=.10-.061*i;
    finger(left,[[0,y,-.09],[.12,y+.06,-.115],[.24-.02*i,y+.09,-.10]],.039);
  }
  finger(left,[[-.066,-.035,.025],[-.04,.075,.068],[.043,.141,.063],[.154,.192,.04]],.061,true);
  // Thumb, index and middle fingers meet the shaft at the grip.
  finger(right,[[.08,.076,-.063],[-.036,.148,-.05],[-.134,.11,.016],[-.142,.045,.054]],.045,true);
  finger(right,[[.04,.025,-.077],[-.064,.044,-.06],[-.192,-.01,-.014]],.042);
  finger(right,[[.05,-.03,-.055],[-.092,-.032,-.05],[-.126,-.098,-.008]],.039);
  finger(right,[[.04,-.088,-.047],[-.058,-.11,-.045],[-.071,-.167,.006]],.034);
  finger(right,[[.031,-.104,.014],[-.067,-.055,.059],[-.16,.018,.075]],.057,true);
  const rod=(a,b,r,s,c)=>link(brush,V(0,a,0),V(0,b,0),r,s,c);
  rod(0,.18,.002,.039,0x241f1b);
  rod(.18,.25,.039,.036,0x976e49);
  rod(.25,.42,.039,.039,0x2b221c);
  rod(.42,.452,.04,.04,0xd3a350);
  rod(.452,1.61,.037,.029,0x93572e);
  rod(1.61,1.72,.03,.03,0x2f2520);
  rod(1.72,1.736,.03,.026,0xc89a54);
  // Fingers and fittings move rigidly with their grip. Bake their local
  // transforms once so the renderer submits just three colored meshes.
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
  for(const group of [left,right,brush]){
    const position=[],normal=[],color=[],index=[];
    for(const part of group.children){
      part.updateMatrix();
      const geo=part.geometry.clone().applyMatrix4(part.matrix);
      const offset=position.length/3;
      position.push(...geo.attributes.position.array);
      normal.push(...geo.attributes.normal.array);
      for(const i of geo.index.array)index.push(i+offset);
      for(let i=0;i<geo.attributes.position.count;i++)color.push(...part.material.color.toArray());
    }
    group.clear();
    const geometry=new T.BufferGeometry();
    for(const [key,array] of Object.entries({position,normal,color}))
      geometry.setAttribute(key,new T.Float32BufferAttribute(array,3));
    geometry.setIndex(index);
    group.add(new T.Mesh(geometry,paint));
  }
  const held= new T.Quaternion().setFromUnitVectors(V(0,1,0),V(.42,.57,.71).normalize());
  const rest=new T.Quaternion().setFromUnitVectors(V(0,1,0),V(.17,.985,0).normalize());
  function pose(progress,release,tip,grip) {
    const retract=1-grip;
    left.visible=right.visible=grip>0;
    left.position.set(-1.34-retract*.91,-.69-retract*1.8,.01+.48*retract);
    brush.visible=!release||progress>0;
    brush.position.copy(tip);
    if(release)brush.position.add(V(2.2,-1.52,.93).multiplyScalar(retract));
    else brush.position.lerp(V(1.51,-.98,.05),1-progress);
    brush.quaternion.slerpQuaternions(rest,held,release?1:progress);
    right.position.copy(brush.position).add(V(0,.57,0).applyQuaternion(brush.quaternion))
      .add(V(.16+.8*retract,-.03-retract,.005));
  }
  return {pose};
}
