import { size } from './terrain.mjs';

// Colour limits are fixed across steps. Only the colour saturates, never the reading.
const layers = {
  height: {label:'Height', min:-.13, max:1.13, from:[247,241,221], to:[28,38,39]},
  depth: {label:'Water depth', min:0, max:.08, from:[244,245,236], to:[4,78,132]}
};

export function simulationView(world) {
  const get = id => document.getElementById(id);
  const panel = get('simulation'), toggle = get('toggle'), canvas = get('grid');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size,size);
  let layer = 'height', x = size/2, y = size/2;
  let previous, lastTick, ready = false;
  function values() {
    if (!ready) return null;
    return layer === 'height' ? world.heights : world.flow?.depth;
  }

  function read() {
    const value = values()?.[y*size+x];
    get('reading').textContent = value == null ? 'Model units' :
      'Cell ('+x+', '+y+') · '+layers[layer].label+' '+value.toFixed(6);
    get('pin').style.left = (x+.5)*100/size+'%';
    get('pin').style.top = (y+.5)*100/size+'%';
  }

  function refresh() {
    if (panel.hidden) return;
    const field = values(), tick = world.flow?.tick;
    get('step').textContent = tick == null ? '' : 'Step '+tick;
    if (field && field === previous && (layer === 'height' || lastTick === tick)) return;
    previous = field;
    lastTick = tick;
    get('mapBox').hidden = !field;
    get('waiting').hidden = !!field;
    if (!field) {
      get('waiting').textContent = layer === 'height' ? 'Raise the mountain to see height.' :
        'Water depth appears when rain starts.';
    } else {
      const {min,max,from,to} = layers[layer];
      for (let i=0; i<field.length; i++) {
        const t = Math.min(1,Math.max(0,(field[i]-min)/(max-min)));
        for (let c=0;c<3;c++) image.data[i*4+c] = from[c]+(to[c]-from[c])*t;
        image.data[i*4+3] = 255;
      }
      ctx.putImageData(image,0,0);
    }
    read();
  }

  function select(name) {
    layer = name;
    previous = null;
    const {min,max,from,to} = layers[name];
    for (const id of Object.keys(layers)) get(id).setAttribute('aria-pressed',id === name);
    get('low').textContent = (name === 'height' ? 'Low ' : 'Dry ')+min;
    get('high').textContent = (name === 'height' ? 'High ' : 'Deep ')+max+'+';
    get('scale').style.background = 'linear-gradient(to right,rgb('+from+'),rgb('+to+'))';
    refresh();
  }

  function close() {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded','false');
    toggle.textContent = 'See the simulation';
    previous = null;
  }
  toggle.onclick = () => {
    if (!panel.hidden) return close();
    panel.hidden = false;
    toggle.setAttribute('aria-expanded','true');
    toggle.textContent = 'Back to paper';
    select(layer);
  };
  for (const name of Object.keys(layers)) get(name).onclick = () => select(name);
  canvas.onpointerdown = canvas.onpointermove = e => {
    const rect = canvas.getBoundingClientRect();
    const cell = v => Math.min(size-1,Math.max(0,Math.floor(size*v)));
    x = cell((e.clientX-rect.left)/rect.width);
    y = cell((e.clientY-rect.top)/rect.height);
    read();
  };
  function invalidate() {
    ready = false;
    close();
    layer = 'height';
    x = y = size/2;
  }
  return {refresh, close, invalidate, raised() { ready = true; refresh(); }};

}
