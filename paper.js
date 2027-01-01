// One repeatable sheet for the writing surface and the 3D view.
export const sheet = document.createElement('canvas');
sheet.width = sheet.height = 1024;
const pen = sheet.getContext('2d');
let seed = 617;
function random() {
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
pen.fillStyle = '#f8f3e6';
pen.fillRect(0,0,1024,1024);
const grain = document.createElement('canvas');
const brush = grain.getContext('2d');
for (const [scale, strength] of [[9,.045],[57,.05],[256,.05],[1024,.12]]) {
  grain.width = grain.height = scale;
  const pixels = brush.createImageData(scale,scale);
  for (let i=0;i<pixels.data.length;i+=4) {
    const n = Math.floor(random()*256);
    pixels.data.set([n,n,n,255],i);
  }
  brush.putImageData(pixels,0,0);
  pen.globalAlpha = strength;
  pen.drawImage(grain,0,0,1024,1024);
}
pen.globalAlpha = 1;
pen.fillStyle = '#fff9eb85';
pen.fillRect(0,0,1024,1024);
// Two interwoven fibre populations: long, flattened bast ribbons and shorter
// fine fillers. The microscopy reference shows crossing flat strips, not
// regularly spaced straight scratches. Draw once; do not alter grain.
pen.lineCap='round';
for(const [count,lo,hi,width,opacity] of [
  [7900,1.8,8.0,.35,.055],
  [4900,5.0,23,.75,.070],
  [900,12,36,1.05,.045]
]){
  for(let i=0;i<count;i++){
    const x=random()*1024,y=random()*1024,angle=random()*Math.PI;
    const len=lo+random()**1.8*(hi-lo),w=width*(.55+random()*.85);
    // Paired translucent rims convey a flattened ribbon rather than a wire.
    pen.save();pen.translate(x,y);pen.rotate(angle);
    const bend=(random()-.5)*Math.min(4,len*.25);
    pen.strokeStyle=i%4?'#fffcf2':'#967f58';
    pen.globalAlpha=opacity*(.45+random());
    pen.lineWidth=w;
    pen.beginPath();pen.moveTo(0,0);
    pen.bezierCurveTo(len*.23,bend,len*.72,-bend,len,0);pen.stroke();
    if(len>8){
      pen.strokeStyle=i%4?'#cbb99c':'#fffdf5';
      pen.globalAlpha=opacity*.28;pen.lineWidth=.32;
      pen.beginPath();pen.moveTo(0,w*.5);
      pen.bezierCurveTo(len*.23,bend+w*.5,len*.72,-bend+w*.5,len,w*.5);pen.stroke();
    }
    pen.restore();
  }
}
pen.globalAlpha=1;
export {grain};
