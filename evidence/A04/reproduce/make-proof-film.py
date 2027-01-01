from pathlib import Path
import json,bisect,subprocess
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parent
m=json.loads((root/'record/manifest.json').read_text())
exp=json.loads((root/'results/experiment.json').read_text())
frames=m['frames'];ts=[x['t'] for x in frames];s=m['stages']
W,H,FPS=1280,720,24
bg='#F3EFE5';ink='#233B34';muted='#65766C';jade='#416F70';accent='#A44232';paper='#FFFDF4'
fonts='/usr/share/fonts/opentype/noto/'
def F(n,b=False):
 return ImageFont.truetype(fonts+('NotoSerifCJK-Bold.ttc' if b else 'NotoSansCJK-Regular.ttc'),n,index=3)
cache={}
def typ(d,xy,text,n=28,color=ink,b=False,anchor=None):
 key=(n,b);cache.setdefault(key,F(n,b));d.text(xy,text,font=cache[key],fill=color,anchor=anchor)
def shot(path,size,crop=None):
 im=Image.open(path).convert('RGB')
 if crop:im=im.crop(crop)
 return im.resize(size,Image.Resampling.LANCZOS)
# Maps actual CDP wall timestamps to editorial sections, no generated in-between frames.
segments=[
 (0,3.5,s['writeMountain'],s['mountainWritten']+.08,'山','WRITE A MOUNTAIN','The player draws the strokes.'),
 (3.5,8.5,s['raiseClicked'],s['mountainReady']+.25,'山','STROKES BECOME PEAKS','The terrain is their handwriting.'),
 (8.5,11.5,s['writeWater'],s['waterWritten']+.3,'水','WRITE THE RAIN','Every rain source follows a stroke.'),
 (11.5,16,s['waterWritten']+.3,ts[-1],'水','WATCH IT FALL','Same world; water follows the land.')
]
visuals={}
for n in ['full','cut']:
 for tick in [276,600,1800,3600]:
  visuals[(n,tick,'overhead')]=shot(root/'renders'/f'{n}-{tick}-overhead.png',(410,410))
 visuals[(n,3600,'landscape')]=shot(root/'renders'/f'{n}-3600-landscape.png',(542,361),(50,125,910,698))
def glyph(d,x,y,paths,sz=66):
 for k,line in enumerate(paths):
  pts=[(x+p[0]*sz,y+p[1]*sz) for p in line];d.line(pts,fill=ink,width=4)
  if k==1 and len(line)==3:d.line(pts[-2:],fill=accent,width=4)
def quant(n,t):return next(q for q in exp['cases'][n]['records'] if q['tick']==t)
game_cache={}
for frame in frames:
 game_cache[frame['name']]=shot(root/'record'/frame['name'],(617,680),(145,12,765,695))
def comp(t):
 im=Image.new('RGB',(W,H),bg);d=ImageDraw.Draw(im)
 if t<16:
  a,b,ta,tb,char,title,sub=next(q for q in segments if q[0]<=t<q[1]);speed=(tb-ta)/(b-a)
  source=ta+(t-a)*speed;index=max(0,min(len(ts)-1,bisect.bisect_right(ts,source)-1));im.paste(game_cache[frames[index]['name']],(620,20))
  typ(d,(55,45),'WRITE A MOUNTAIN  /  A04',20,muted)
  typ(d,(55,133),char,156,ink,True)
  for j,line in enumerate(title.split(' ',1) if len(title)>17 else [title]):typ(d,(55,328+j*43),line,34,ink,True)
  typ(d,(55,442),sub.split(';')[0],22,muted)
  if ';' in sub:typ(d,(55,475),sub.split(';')[1].strip(),22,muted)
  typ(d,(55,636),f'Actual gameplay · edited at {speed:.2f}×',20,muted)
  typ(d,(55,670),'Recorded on pinned A02 main',16,muted)
 elif t<24:
  idx=min(3,int((t-16)//2));tick=[276,600,1800,3600][idx]
  typ(d,(52,35),'SAME RAIN. ONE STROKE DIFFERENT.',34,ink,True)
  typ(d,(52,86),f'Fixed simulation snapshot  ·  {tick/60:g}s  ·  {tick} steps',22,muted)
  for i,n in enumerate(['full','cut']):
   x=74+i*605
   typ(d,(x,135),'WITH THE STROKE' if i==0 else 'WITHOUT THE STROKE',23,ink)
   glyph(d,x+441,108,exp['mountain'][n]);im.paste(visuals[(n,tick,'overhead')],(x,176))
   row=quant(n,tick);typ(d,(x+420,390),f'{100*row["budget"]["remaining"]:.0f}%',42,jade,True)
  typ(d,(52,625),'Time-lapse snapshots of actual computed water depth · not continuous footage',20,muted)
  typ(d,(52,660),'Percent = rain remaining on the surface in this controlled example.',19,muted)
 elif t<28:
  typ(d,(60,39),'ONE STROKE CHANGES WHERE THE WATER STAYS.',37,ink,True)
  for i,n in enumerate(['full','cut']):
   x=60+i*610
   typ(d,(x,115),'WITH THE STROKE' if i==0 else 'WITHOUT THE STROKE',22,ink)
   glyph(d,x+465,81,exp['mountain'][n]);im.paste(visuals[(n,3600,'landscape')],(x,163))
   row=quant(n,3600);typ(d,(x+5,535),f'{100*row["budget"]["remaining"]:.1f}%',58,jade if i==0 else muted,True)
   typ(d,(x+7,610),'rain retained on surface',21,muted)
  typ(d,(60,674),'60 model seconds · same inputs except the bottom stroke · 3600 real simulation steps',20,muted)
 else:
  typ(d,(W//2,120),'落筆成山',100,ink,True,anchor='ma')
  typ(d,(W//2,300),'Write a Mountain',50,ink,True,anchor='ma')
  typ(d,(W//2,390),'Your handwriting shapes a world.',26,muted,anchor='ma')
  typ(d,(W//2,492),'weiwei-alvin.github.io/write-a-mountain',26,jade,anchor='ma')
  typ(d,(W//2,612),'Evidence draft · pinned A02 main · re-record after final candidate selection',18,muted,anchor='ma')
 return im
# 24 fps output repeats actual captured frames; no motion synthesis or music.
out=root/'A04-proof-film-draft.mp4'
ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{W}x{H}','-framerate',str(FPS),'-i','-','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart','-an',str(out)],stdin=subprocess.PIPE)
for k in range(FPS*30):
 im=comp(k/FPS);ff.stdin.write(im.tobytes())
ff.stdin.close();assert ff.wait()==0
# source time mapping and actual frame timestamps retained in metadata.
(root/'film-edit.json').write_text(json.dumps({'durationSeconds':30,'fps':FPS,'resolution':[W,H],'sourceRecording':m,'gameplaySegments':[{'start':a,'end':b,'sourceStart':ta,'sourceEnd':tb,'speed':(tb-ta)/(b-a),'caption':title} for a,b,ta,tb,_,title,_ in segments],'snapshots':[{'start':16+2*i,'tick':v} for i,v in enumerate([276,600,1800,3600])],'finalSnapshot':{'start':24,'tick':3600},'endcardStart':28,'audio':'silent','source':'pinned current main; distinct recorded gameplay and controlled fixed snapshots; repeated source frames only'},indent=2))
print(out)
