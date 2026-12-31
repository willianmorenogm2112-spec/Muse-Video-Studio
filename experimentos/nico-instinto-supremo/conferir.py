import json,cv2,subprocess,numpy as np
from pathlib import Path
p='Instinto-Supremo.mp4'
streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',p]))['streams']
assert len(streams)==2 and all(abs(float(s['duration'])-12)<.02 for s in streams)
assert streams[0]['r_frame_rate']=='60/1'
cap=cv2.VideoCapture(p)
prev=None
same=0
shots=[]
for t in range(720):
    ok,im=cap.read()
    assert ok and im.shape==(1280,720,3)
    if t in (47,125,288,354,412,464,490,517,550,591,645,699):
        shots.append(cv2.resize(im,(144,256),interpolation=cv2.INTER_AREA))
    gray=im[::6,::6,1]
    if prev is not None and np.array_equal(gray,prev):same+=1
    prev=gray.copy()
assert not cap.read()[0]
cv2.imwrite('planos.jpg',np.vstack([np.hstack(shots[i:i+4]) for i in range(0,12,4)]))
print('720 quadros verificados. Pares de amostras iguais',same)

