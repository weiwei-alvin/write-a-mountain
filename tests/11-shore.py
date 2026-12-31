"""Check the delivered video colours, including codec noise. Run from repo root."""
from pathlib import Path
import json, subprocess
import numpy as np
from scipy.ndimage import label, binary_erosion
from PIL import Image
out=Path('evidence/11')

def mask(a):
    return a[:,:,1].astype(int)-a[:,:,0]>25

def areas(a):
    labels,n=label(mask(a))
    return sorted([int(x) for x in np.bincount(labels.ravel())[1:] if x>=20],reverse=True)

def video(name):
    path=out/(name+'.mp4')
    stats=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',path]))['streams'][0]
    assert float(stats['duration'])==10 and int(stats['nb_frames'])==120
    proc=subprocess.Popen(['ffmpeg','-loglevel','error','-i',path,'-pix_fmt','rgb24','-f','rawvideo','-'],stdout=subprocess.PIPE)
    counts,changes,flips,motion=[],[],[],[]
    prev=older=None
    for i in range(120):
        a=np.frombuffer(proc.stdout.read(960*960*3),np.uint8).reshape(960,960,3)
        wet=mask(a)
        counts.append(int(wet.sum()))
        if prev is not None and name=='fixed':
            changes.append(int(np.count_nonzero(prev^wet)))
            if older is not None:
                flips.append(int(np.count_nonzero((prev^wet)&(prev^older))))
            interior=binary_erosion(prev&wet,iterations=3)
            motion.append(int(np.count_nonzero(np.abs(a[:,:,0].astype(int)-last[:,:,0])[interior]>12)))
        older,prev,last=prev,wet,a
    assert proc.wait()==0
    row=dict(seconds=float(stats['duration']),frames=len(counts),waterPixels=counts)
    if name=='fixed':
        row.update(maxMaskChange=max(changes),maxSingleFrameReversal=max(flips),medianInteriorChanges=float(np.median(motion)))
    return row

result={file:areas(np.array(Image.open(out/file).convert('RGB'))) for file in ['320.png','frame.png']}
for name in ['fixed','orbit']:
    result[name]=video(name)
print(json.dumps(result,indent=2))
