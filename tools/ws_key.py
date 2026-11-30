"""Key the white background off the generated building portraits -> transparent PNG sprites."""
import numpy as np, os
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
S='assets/maps/water-street/src'; O='assets/maps/water-street/buildings'; os.makedirs(O,exist_ok=True)
# blank out AI pseudo-lettering (signs/chalkboards) -> blank sign panels, in 1024px source coords
PATCH={'B3_shuckers':[((498,350,590,412),(236,232,222))],
       'T2_pie':[((458,494,500,556),(52,58,56))],
       'B5_leeside':[((394,560,434,626),(48,54,52))]}
for f in sorted(os.listdir(S)):
    n=f.rsplit('.',1)[0]; im=Image.open(f'{S}/{f}').convert('RGB')
    d=ImageDraw.Draw(im)
    for box,col in PATCH.get(n,[]): d.rectangle(box,fill=col,outline=(40,40,40),width=3)
    a=np.asarray(im).astype(int); r,g,b=a[...,0],a[...,1],a[...,2]
    mx=a.max(2); mn=a.min(2)
    white=(mn>228)&(mx-mn<22)
    lab,nl=ndimage.label(white)
    edge=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
    bg=np.isin(lab,list(edge))
    # also drop big interior white holes? keep (could be white walls)
    fg=~bg
    fg=ndimage.binary_opening(fg,iterations=1)
    lab2,n2=ndimage.label(fg); 
    if n2>1:
        sz=ndimage.sum(fg,lab2,range(1,n2+1)); keep=np.isin(lab2,[i+1 for i,s in enumerate(sz) if s>800]); fg=keep
    alpha=Image.fromarray((fg*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2))
    # soften near-white fringe
    al=np.asarray(alpha).astype(float)
    fr=(mn>215)&(al<255); al[fr]*=0.6
    out=im.copy(); out.putalpha(Image.fromarray(al.clip(0,255).astype('uint8')))
    bb=out.getbbox(); out=out.crop(bb)
    out.save(f'{O}/{n}.png',optimize=True); print(n,out.size)
