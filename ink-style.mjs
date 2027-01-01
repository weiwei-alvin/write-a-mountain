// Visual metadata never becomes a property of a world point. Dead point keys can be GC'd.
const appearance = new WeakMap();
export const inkSide = 1440;
const clamp = (x,lo=0,hi=1) => Math.max(lo,Math.min(hi,x));
export function noteInkPoint(point,pointerType,pressure,end=false,previous=null) {
  const pen = pointerType==='pen' && Number.isFinite(pressure) && pressure>=0 && pressure<=1;
  const travel=previous ? (inkMeta(previous)?.travel??0)+inkSide*Math.hypot(point.x-previous.x,point.y-previous.y) : 0;
  appearance.set(point,{...(pen ? {pressure} : {}),end:!!end,travel});
}
export const inkMeta = point => point && appearance.get(point);
export function snapshotInk(strokes) {
  return strokes.map(stroke=>stroke.map(point=>{
    const clone={x:point.x,y:point.y,t:point.t};
    const meta=inkMeta(point);
    if(meta)appearance.set(clone,{...meta});
    return clone;
  }));
}
// This is an art model, not a physical calibration or inferred mouse pressure.
export function brushProfile(a,b,previous=null) {
  const dx=(b.x-a.x)*inkSide,dy=(b.y-a.y)*inkSide;
  const distance=Math.hypot(dx,dy),dt=Math.max(1,b.t-a.t);
  const speed=distance/dt;
  let turn=0;
  if(previous && distance>.1){
    const px=(a.x-previous.x)*inkSide,py=(a.y-previous.y)*inkSide;
    const d=Math.hypot(px,py);
    if(d>.1)turn=(1-clamp((px*dx+py*dy)/(d*distance),-1,1))*.5;
  }
  const meta=inkMeta(b),pressure=meta?.pressure;
  const spread=pressure===undefined ? 1 : .52+.96*pressure;
  const dwell=a!==b && distance<2 ? clamp((dt-75)/650) : 0;
  // A turn slows and opens the tuft. Only the final moving sample tapers.
  const radius=clamp((a===b ? 17 : 8+17/(1+.7*speed)) * spread *
    (1+.34*turn) * (meta?.end && distance>=2 ? .62 : 1),4,34);
  const loadLoss=clamp(((meta?.travel??0)-400)/900)*clamp(speed/3)*.25;
  const dryness=clamp((speed-.85)/4.1+loadLoss+.13*(pressure===undefined ? 0 : .5-pressure)-.30*turn);
  return {radius,speed,dryness,turn,dwell,pressure};
}
