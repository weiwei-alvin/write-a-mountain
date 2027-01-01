from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import json,numpy as np,math
root=Path(__file__).resolve().parent;res=root/'results';renders=root/'renders'
r=json.loads((res/'experiment.json').read_text())
bg='#F3EFE5';paper='#FFFCF6';ink='#233B34';muted='#65746A';jade='#416F70';accent='#A44232';gray='#D9D6CC'
sans='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';serif='/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
def f(sz,b=False):return ImageFont.truetype(serif if b else sans,sz,index=3)
def txt(d,xy,s,sz=28,fill=ink,b=False,anchor=None):d.text(xy,s,font=f(sz,b),fill=fill,anchor=anchor)
def header(im,id,title,sub):
 d=ImageDraw.Draw(im);txt(d,(60,35),id,23,muted);txt(d,(60,77),title,50,ink,True);txt(d,(60,152),sub,25,muted);return d
def paste(im,p,xy,wh,crop=None):
 s=Image.open(p).convert('RGB')
 if crop:s=s.crop(crop)
 s=s.resize(wh,Image.Resampling.LANCZOS);im.paste(s,xy)
def data(name,t):return next(q for q in r['cases'][name]['records'] if q['tick']==t)
def glyph(d,xy,paths,side=120):
 x0,y0=xy
 for k,s in enumerate(paths):
  pts=[(x0+x*side,y0+y*side) for x,y,t in s];d.line(pts,fill=ink,width=5,joint='curve')
  if k==1 and len(s)==3:d.line(pts[-2:],fill=accent,width=5)
def bar(d,x,y,w,b):
 b0=0
 for label,c in [('remaining',jade),('outflow','#A7AAA1'),('absorbed','#B99067')]:
  b1=b0+b[label];d.rectangle((x+w*b0,y,x+w*b1,y+24),fill=c);b0=b1
# A – side-by-side, identical crop, glyph schematic marked as such.
im=Image.new('RGB',(1520,1180),bg);d=header(im,'A04 / OPTION A · RECOMMENDED','只差一筆，兩個世界','相同三豎、相同水字、相同雨量、相同鏡位；實際引擎固定 3600 步快照。')
for i,n in enumerate(['full','cut']):
 x=60+i*720;d.rounded_rectangle((x,225,x+680,1085),radius=17,fill=paper)
 txt(d,(x+26,247),'WITH THE STROKE' if n=='full' else 'WITHOUT THE STROKE',24,muted)
 txt(d,(x+26,290),'含底部橫筆' if n=='full' else '省略底部橫筆',36,ink,True)
 glyph(d,(x+530,235),r['mountain'][n],118)
 paste(im,renders/f'{n}-3600-landscape.png',(x+25,365),(630,420),(50,125,910,698))
 row=data(n,3600);txt(d,(x+27,805),f'{100*row["budget"]["remaining"]:.1f}%',70,jade if n=='full' else muted,True)
 txt(d,(x+28,906),'雨水留在地表',26,ink)
 bar(d,x+28,955,625,row['budget'])
 txt(d,(x+28,991),f'流出 {100*row["budget"]["outflow"]:.1f}% ｜ 吸收 {100*row["budget"]["absorbed"]:.1f}%',22,muted)
txt(d,(60,1112),'底橫筆標紅是示意，不是遊戲皮膚；山水圖為原版 WebGL 渲染，未新增內容。數字僅此固定案例。',21,muted)
im.save(root/'A04-option-A-scroll.jpg',quality=92,optimize=True)
# B – overhead time pairs.
im=Image.new('RGB',(1520,1500),bg);d=header(im,'A04 / OPTION B · SCIENTIFIC VIEWS','水不是瞬間消失','兩組一開始都有積水。只改山底橫筆，保持鏡位與顏色不變，觀察水何時流走。')
for i,n in enumerate(['full','cut']):
 x=225+i*660;txt(d,(x,215),'有橫筆 / WITH' if n=='full' else '無橫筆 / WITHOUT',26,ink,True)
for j,t in enumerate([276,600,1800,3600]):
 y=270+j*280
 txt(d,(60,y+45),f'{t/60:g} 秒',26,ink,True);txt(d,(60,y+95),f'{t} steps',17,muted)
 for i,n in enumerate(['full','cut']):
  x=225+i*660
  paste(im,renders/f'{n}-{t}-overhead.png',(x,y),(264,264))
  row=data(n,t);txt(d,(x+285,y+62),f'{row["budget"]["remaining"]*100:.1f}%',50,jade,True)
  txt(d,(x+287,y+131),'地表剩餘雨水',22,muted)
  txt(d,(x+287,y+172),f'可見水格 {row["visibleCells"]:,}',19,ink)
txt(d,(60,1430),'固定步數、原版渲染快照，不是即時錄影。0.002 模型深度為實際湖面材質 cutoff。',20,muted)
im.save(root/'A04-option-B-time.jpg',quality=92,optimize=True)
# C – actual depth map using identical production simulation.js fixed colors.
im=Image.new('RGB',(1520,1400),bg);d=header(im,'A04 / OPTION C · TECHNICAL EVIDENCE','水深、剖面與水量守恆','同一深度色階、同一剖面位置。數字全部由 WritingWorld 實際步進輸出。')
for i,n in enumerate(['full','cut']):
 x=60+i*730;txt(d,(x,223),'有橫筆' if n=='full' else '無橫筆',34,ink,True)
 dep=np.fromfile(res/f'{n}-3600-depth.f64',dtype='<f8').reshape((256,256));h=np.fromfile(res/f'{n}-height.f32',dtype='<f4').reshape((256,256))
 frac=np.clip(dep/.08,0,1)[:,:,None];lo=np.array([244,245,236]);hi=np.array([4,78,132]);arr=np.rint(lo+(hi-lo)*frac).astype('uint8')
 heat=Image.fromarray(arr).resize((450,450),Image.Resampling.NEAREST);im.paste(heat,(x,280))
 # Exact common cross-section at x=91 (left valley), north to south; same vertical scale.
 xx=91;d.line((x+xx*450/255,280,x+xx*450/255,730),fill=accent,width=2)
 row=data(n,3600);txt(d,(x+466,307),f'{row["lakeCells"]:,}',41,jade,True);txt(d,(x+466,365),'湖格 ≥ 0.01',20,muted)
 txt(d,(x+466,426),f'{row["visibleCells"]:,}',41,jade,True);txt(d,(x+466,485),'可見水格',20,muted)
 txt(d,(x+466,545),f'{100*row["budget"]["outflow"]:.1f}%',39,ink,True);txt(d,(x+466,604),'流出邊界',20,muted)
 # cross section using real sampled terrain and depth, same coordinates/ranges.
 px=x;py=796;ww=655;hh=260;ymin=-.14;ymax=.40
 def yplot(y):return py+hh-(np.clip(y,ymin,ymax)-ymin)/(ymax-ymin)*hh
 d.rectangle((px,py,px+ww,py+hh),fill=paper)
 xs=np.linspace(px,px+ww,256);bottom=py+hh
 hp=[(float(a),float(yplot(v))) for a,v in zip(xs,h[:,xx])]
 dp=[(float(a),float(yplot(v))) for a,v in zip(xs,h[:,xx]+dep[:,xx])]
 d.polygon([(px,bottom),*hp,(px+ww,bottom)],fill='#C2BEB2')
 d.polygon([*hp,*reversed(dp)],fill=jade)
 d.line(hp,fill=ink,width=2)
 d.line((px+ww*.78,py,px+ww*.78,py+hh),fill=accent,width=2)
 txt(d,(px,py-40),'南北剖面 · x=91 / 同一比例',22,muted)
 txt(d,(px,py+hh+8),'北 / uphill',17,muted);txt(d,(px+ww,py+hh+8),'南 / downhill',17,muted,anchor='ra')
 bar(d,x,1162,655,row['budget']);txt(d,(x,1196),f'滯留 {row["budget"]["remaining"]*100:.1f}%  流出 {row["budget"]["outflow"]*100:.1f}%  吸收 {row["budget"]["absorbed"]*100:.1f}%',20,muted)
txt(d,(60,1260),'深度色階：0（灰白）→ 0.08+（深藍）。紅線為剖面位置及底橫筆 y≈0.78。',25,ink)
txt(d,(60,1310),'實際網格資料產製示意剖面；不是現有遊戲畫面。水深是模型單位，不是公尺。',20,muted)
im.save(root/'A04-option-C-data.jpg',quality=92,optimize=True)
