"""Prepare a bank-clipped water mesh and two-way traffic on mapped streets."""
import json,random,math
from pathlib import Path
import shapely as sh
import numpy as np
from shapely.geometry import LineString,Polygon,Point,box
P=Path(__file__).resolve().parent
d=json.loads((P/'district.json').read_text())
roads=json.loads((P.parent/'public/eskisehir-osm.json').read_text(encoding='utf8'))['roads']
water=sh.union_all([Polygon(p) for p in d['water']])
region=box(-105,-36,-13,56)
x,y=np.meshgrid(np.arange(-105,-13,.5),np.arange(-36,56,.5))
cells=sh.box(x,y,x+.5,y+.5)
mask=sh.contains_xy(water,x+.25,y+.25)
vertices={}; faces=[]
def vid(v):
    key=tuple(round(a,5) for a in v)
    return vertices.setdefault(key,len(vertices))
def add(g):
    for poly in sh.get_parts(sh.constrained_delaunay_triangles(g)):
        pts=list(sh.orient_polygons(poly).exterior.coords)[:3]
        f=list(map(vid,pts))
        if len(set(f))==3:faces.append(f)
add(water.difference(region))
sh.prepare(water)
full=sh.contains(water,cells)
for a,b in zip(x[full],y[full]):
    faces.append([vid(v) for v in [(a,b),(a+.5,b),(a+.5,b+.5),(a,b+.5)]])
for g in sh.intersection(cells[~full & sh.intersects(water,cells)],water):add(g)
# Offset the two lanes to the right of the direction of travel.
random.seed(2077)
tracks=[];times=np.arange(240)/24
buildings=sh.STRtree([Polygon(b[0]) for b in d['buildings']])
for indices in [[6070,5755,5754],[588],[5686],[6681],[4240],[1538],[979],[1289],[7968],[6000],[6012],[4245]]:
    pts=[]
    for i in indices:
        r=roads[i];pts.extend([(a,-b) for a,b in r['points']])
    line=LineString(pts)
    for direction in [line,sh.reverse(line)]:
        lane=direction.offset_curve(-min(1.68,r['width']/4))
        if lane.geom_type!='LineString':continue
        speed=random.uniform(4.6,6.8)
        for start in np.arange(5,min(lane.length-10*speed-4,225),23):
            path=sh.line_interpolate_point(lane,start+times*speed)
            coords=sh.get_coordinates(path)
            if any(np.min(np.linalg.norm(coords-other['coords'],axis=1))<5.1 for other in tracks):continue
            swept=LineString(coords).buffer(1.05)
            if buildings.query(swept,predicate='intersects').size:continue
            if swept.intersection(water).difference(sh.union_all([Polygon(t) for t in d['bridges']])).area>.01:continue
            tracks.append(dict(coords=coords,name=r['name'],speed=speed))
for t in tracks:t['coords']=t['coords'][::3].round(4).tolist()+[t['coords'][-1].round(4).tolist()]
print('vehicles',len(tracks),'vertices',len(vertices),'wet cells',mask.sum())
(P/'motion.json').write_text(json.dumps(dict(vertices=list(vertices),faces=faces,mask=mask.astype(int).tolist(),tracks=tracks),separators=(',',':')))
