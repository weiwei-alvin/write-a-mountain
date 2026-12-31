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
for (let i=0;i<6800;i++) {
  const x=random()*1024, y=random()*1024, a=random()*Math.PI*2, len=2+random()*15;
  pen.strokeStyle = i%3 ? '#fffdf564' : '#846e4516';
  pen.lineWidth = .3+random()*.9;
  pen.beginPath();
  pen.moveTo(x,y);
  pen.quadraticCurveTo(x+Math.cos(a)*len*.5+2,y+Math.sin(a)*len*.5,x+Math.cos(a)*len,y+Math.sin(a)*len);
  pen.stroke();
}
export {grain};

// Pale bast fibres and a few longer strands held in the paper mould.
pen.lineCap='round';
for(let i=0;i<5100;i++) {
  const x=random()*1024,y=random()*1024;
  const angle=random()*Math.PI;
  const length=4+random()**3*43;
  pen.save();
  pen.translate(x,y);
  pen.rotate(angle);
  pen.strokeStyle=i%4?'#fffdf6':'#8d754d';
  pen.lineWidth=.42+random()*.94;
  pen.globalAlpha=.043+random()*.17;
  pen.beginPath();
  pen.moveTo(0,0);
  pen.bezierCurveTo(length*.21,random()*5-2.5,length*.7,random()*6-3,length,0);
  pen.stroke();
  pen.restore();
}
