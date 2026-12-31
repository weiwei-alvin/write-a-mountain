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
