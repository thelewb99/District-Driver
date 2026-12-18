"""Rebuild the uploaded CR-Z and Laguna shells with their original UV atlases.
Run from the repo root with the directory containing the downloaded GLBs.
"""
import sys, json, io, runpy, copy
from pathlib import Path

import numpy as np
from PIL import Image

tool = runpy.run_path(str(Path(__file__).parents[1]/'prepare-shell.py'))

class Model:
    def __init__(self, path):
        self.doc, self.bin = tool['load'](Path(path).read_bytes())
        self.images = []
        for img in self.doc['images']:
            self.images.append(np.array(Image.open(io.BytesIO(self.getview(img['bufferView']))).convert('RGBA')))

    def getview(self, i):
        view = self.doc['bufferViews'][i]
        start = 8 + view.get('byteOffset', 0)
        return self.bin[start:start+view['byteLength']]

    def accessor(self, i):
        a = self.doc['accessors'][i]
        v = self.getview(a['bufferView'])
        n = {'SCALAR':1,'VEC3':3,'VEC2':2,'VEC4':4}[a['type']]
        dtype = {5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]
        return np.frombuffer(v,dtype,count=a['count']*n,offset=a.get('byteOffset',0)).reshape(-1,n)

    def extract(self, i):
        p = self.doc['meshes'][i]['primitives'][0]
        a = p['attributes']
        m = self.doc['materials'][p['material']]['pbrMetallicRoughness']
        pos,norm,uv = [self.accessor(a[k]) for k in ('POSITION','NORMAL','TEXCOORD_0')]
        faces = self.accessor(p['indices']).reshape(-1,3)
        return pos,norm,uv,faces,m.get('baseColorTexture',{}).get('index')

from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
import struct

def islands(pos, t):
    g = coo_matrix((np.ones(t.size),(t.ravel(),np.roll(t,1,axis=1).ravel())),shape=(len(pos),len(pos)))
    return connected_components(g,directed=False)[1][t[:,0]]

def split(car, i, obj):
    p,n,u,t,k = obj.extract(i)
    groups = islands(p,t)
    if car=='laguna':
        # SKF OBJ source uses Z-up, nose on the positive Y axis.
        p=np.column_stack((-.3236-p[:,0],p[:,2]-.102917,p[:,1]+.30712))
        n=np.column_stack((-n[:,0],n[:,2],n[:,1]))
        p=p*(2.69/.88371)+[0,.335,1.3215]
    else:
        p=(p-[0,29.84855,109.08382])*(2.425/242.88127)+[0,.307,1.1125]
    out=np.full(len(t),'original',dtype='<U20')
    uv=u[t].mean(axis=1)%1
    if k!=None:
        im=obj.images[k]
        cols=im[(uv[:,1]*len(im)).astype(int),(uv[:,0]*len(im)).astype(int),:3]
    if car=='crz':
        if i==4: out[:]='hood'
        if i==5: out[:]=np.where(p[t].mean(1)[:,2]>1.25,'lens','glass')
        if i==2: out[:]='bulb'
        if i==0:
            for a in np.unique(groups):
                f=groups==a
                x,y,z=p[t[f]].mean((0,1))
                if np.median(cols[f,0])<100:continue
                slot='body'
                if a in [63,64]:slot='mirror'
                elif a in [163,164]:slot='skirts'
                elif a in [150,151,152,177,175,176]:slot='front'
                elif a in [159,160,161,162,173,174] or (y<.4 and z< -1.71):slot='rear'
                elif y>1.24:slot='roof'
                out[f]=slot
            x,y,z=p[t].mean(1).T
            out[(out=='body')&(abs(x)>.71)&(y<.84)&((z>.72)|(z<-.99))]='fenders'
        if i==1:
            x,y,z=p[t].mean(1).T
            out[(z>1.32)&(y>.55)&(y<.76)&(np.abs(x)>.46)]='bulb'
            out[(z<-1.51)&(y>.68)&(cols[:,0]>cols[:,1]*1.6)]='tail'
    else:
        if i==0: out[:]='lens'
        if i==4: out[:]='glass'
        if i in [2,3]:
            xyz=p[t].mean(axis=1)
            for a in np.unique(groups):
                f=groups==a
                x,y,z=xyz[f].mean(axis=0)
                r,g,b=np.median(cols[f],axis=0)
                if i==2 and .4<abs(x)<.58 and y<.34 and z<-1.87:
                    out[f]='omit'
                elif i==3 and z< -1.89 and abs(x)>.23 and .78<y<.93 and g>=6 and r>g*1.55:
                    out[f]='tail'
                elif z>1.57 and .55<y<.82 and abs(x)>.38 and r>85 and g>70:
                    out[f]='bulb'
                elif r>13 and g<9 and b<8 and r>g*4:
                    slot='body'
                    if y>1.27:slot='roof'
                    elif abs(x)>.83 and y>.92 and z>.36:slot='mirror'
                    elif i==3 and a==76:slot='hood'
                    elif i==3 and a in [37,70,205,229]:slot='fenders'
                    elif z>1.68:slot='front'
                    elif z<-1.76 and y<.71:slot='rear'
                    elif abs(x)>.8 and y<.35:slot='skirts'
                    out[f]=slot
    return p,n,u,t,out,k

def convert(car,path):
    obj=Model(path)
    groups={}
    for i in range(7 if car=='crz' else 6):
        p,n,u,t,slots,k=split(car,i,obj)
        for role in np.unique(slots):
            if role=='omit':continue
            used,idx=np.unique(t[slots==role],return_inverse=True)
            texture=k if role in ('original','bulb','tail') else None
            groups.setdefault((role,texture),[]).append((p[used],n[used],u[used],idx.ravel()))
    raw=bytearray()
    out=dict(asset=copy.deepcopy(obj.doc['asset']),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0)],
             meshes=[dict(primitives=[])],images=[],textures=[],bufferViews=[],accessors=[],materials=[])
    out['asset']['extras']['modifications']='Aligned to game axles with a single scale. Separated paint, lamp and trim regions. Replaced wheel assemblies.'
    def view(data):
        at=len(raw)
        raw.extend(data)
        raw.extend(bytes(-len(raw)%4))
        out['bufferViews'].append(dict(buffer=0,byteOffset=at,byteLength=len(data)))
        return len(out['bufferViews'])-1
    def attr(a,typ):
        dat=np.asarray(a,dtype='<u2' if typ=='SCALAR' else '<f4')
        rec=dict(bufferView=view(dat.tobytes()),type=typ,count=len(dat),componentType=5123 if typ=='SCALAR' else 5126)
        if typ=='VEC3':
            rec.update(min=dat.min(0).tolist(),max=dat.max(0).tolist())
        out['accessors'].append(rec)
        return len(out['accessors'])-1
    tex={}
    for (role,k),chunks in groups.items():
        p,n,u=[np.vstack([a[j] for a in chunks]) for j in range(3)]
        indices=np.concatenate([a[3]+offset for a,offset in zip(chunks,np.cumsum([0]+[len(c[0]) for c in chunks]))])
        assert len(p)<65536
        attributes=dict(POSITION=attr(p,'VEC3'),NORMAL=attr(n,'VEC3'))
        m=len(out['materials'])
        mat=dict(name=f'district_{role}_{m}',doubleSided=True)
        if k is not None:
            if k not in tex:
                tex[k]=len(out['images'])
                src=obj.doc['images'][k]
                out['images'].append(dict(mimeType=src['mimeType'],bufferView=view(obj.getview(src['bufferView']))))
                out['textures'].append(dict(source=tex[k]))
            attributes['TEXCOORD_0']=attr(u,'VEC2')
            mat['pbrMetallicRoughness']=dict(baseColorTexture=dict(index=tex[k]),metallicFactor=.11,roughnessFactor=.42 if role=='original' else .2)
            if src_alpha(obj,k):
                mat.update(alphaMode='MASK',alphaCutoff=.4)
        out['materials'].append(mat)
        out['meshes'][0]['primitives'].append(dict(attributes=attributes,indices=attr(indices,'SCALAR'),material=m))
    out['buffers']=[dict(byteLength=len(raw))]
    return tool['encode'](out,struct.pack('<I4s',len(raw),b'BIN\0')+raw)

def src_alpha(obj,k):
    return obj.images[k][:,:,3].min()<128

if __name__=='__main__':
    for car,source in [('crz','2012_honda_cr-z_zf2.glb'),('laguna','2008_renault_laguna_coupe.glb')]:
        Path('models/'+car+'-source.glb').write_bytes(convert(car,Path(sys.argv[1])/source))
