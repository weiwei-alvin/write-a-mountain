import * as T from './vendor/three-0.170.0/build/three.module.min.js';

// The bristle point is the local origin. The shaft rotates around that point,
// so changing tilt never offsets the mark from the player's ray.
export function writingBrush(page){
  const axis=new T.Vector3(0,1,0);
  const rest=new T.Quaternion().setFromUnitVectors(axis,new T.Vector3(-.22,.976,0).normalize());
  const writing=new T.Quaternion().setFromUnitVectors(axis,new T.Vector3(.56,.51,.65).normalize());
  const profile=[
    [0,.001,0x161313],[.085,.029,0x241b19],[.17,.040,0x38271f],
    [.21,.039,0x76513a],[.263,.034,0xc19970],[.264,.041,0x211b18],
    [.39,.042,0x342621],[.395,.042,0xcd9b53],[.418,.042,0xddb874],
    [.42,.04,0x2c211c],[.454,.039,0x36251d],[.46,.038,0x966135],
    [1.54,.03,0xb57e45],[1.545,.032,0x3a2517],[1.566,.032,0x201d19],
    [1.57,.032,0xcba864],[1.59,.032,0xcba864],[1.592,.032,0x28221c],
    [1.72,.031,0x211a15],[1.73,.026,0x221713],[1.731,0,0x37251b]
  ];
  const shape=new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),20);
  const colors=[];
  for(let i=0;i<shape.attributes.position.count;i++){
    const color=new T.Color(profile[i%profile.length][2]);
    colors.push(color.r,color.g,color.b);
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const brush=new T.Mesh(shape,new T.MeshStandardMaterial({vertexColors:true,roughness:.59}));
  page.add(brush);
  const start=new T.Vector3(1.86,-.99,.048);
  const withdraw=new T.Vector3(3.8,1.1,.35);
  return (progress,release,tip)=>{
    brush.visible=!release||progress>0;
    brush.position.copy(tip);
    if(release)brush.position.addScaledVector(withdraw,1-progress);
    else brush.position.lerp(start,1-progress);
    brush.quaternion.slerpQuaternions(rest,writing,release?1:progress);
  };
}
