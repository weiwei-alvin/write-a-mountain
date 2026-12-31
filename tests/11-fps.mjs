// Load once before writing water. Record view updates, not individual flow steps.
export function summarize(times, rainEnd) {
  const fps = Array(30).fill(0);
  for (const time of times) {
    if (time >= 0 && time < 30000) fps[Math.floor(time/1000)]++;
  }
  const windows = fps.map((frames, i) => ({second:i+1, fps:frames}));
  const rain = windows.filter(({second}) => (second-1)*1000 < rainEnd)
    .map(row => ({...row, wetMs:Math.min(1000,rainEnd-(row.second-1)*1000)}));
  return {windows,rain,passing:fps.filter(n => n>=30).length,rainEnd,times};
}

if (typeof window !== 'undefined') {
  const {WritingWorld} = await import('../world.mjs');
  const proto = WritingWorld.prototype;
  const original = proto.advanceFlow;
  let times = [], rainEnd, hidden = false;
  const hide = () => {hidden ||= document.hidden;};
  document.addEventListener('visibilitychange', hide);
  proto.advanceFlow = function(ms) {
    if (times.length && ms < times.at(-1)) {
      times = [];
      rainEnd = undefined;
      hidden = false;
    }
    original.call(this,ms);
    if (this.rain.done) rainEnd ??= ms;
    if (ms < 30000) {
      times.push(ms);
      return;
    }
    proto.advanceFlow = original;
    document.removeEventListener('visibilitychange',hide);
    const result = summarize(times,rainEnd);
    window.stage11Report = {...result,hidden,url:location.pathname,
      viewport:[innerWidth,innerHeight],browser:navigator.userAgent};
    console.table(result.windows);
    console.table(result.rain);
    console.log(hidden ? 'Invalid: tab hidden' : 'Windows >=30 FPS',result.passing);
  };
}
