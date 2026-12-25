"""Build local metric surfaces and footprints from the project's OSM snapshot."""
import json, shapely as s
from pathlib import Path
from shapely.geometry import LineString,Polygon,box,Point
from shapely.ops import unary_union
root=Path(__file__).resolve().parent
data=json.loads((root.parent/'public/eskisehir-osm.json').read_text(encoding='utf8'))
area=box(-1100,-900,950,1000)
def xy(p):return [(x,-z) for x,z in p]
def polygons(p):
    if p.geom_type=='Polygon':
        if p.area>.001:yield s.orient_polygons(p)
    elif hasattr(p,'geoms'):
        for g in p.geoms:yield from polygons(g)
def tri(p):
    return [list(t.exterior.coords)[:3] for g in polygons(p) for t in s.constrained_delaunay_triangles(g).geoms]
def lines(key):
    for r in data[key]:
        if len(r['points'])<2:continue
        l=LineString(xy(r['points']))
        for part in s.get_parts(l.intersection(area)):
            if part.length>.1:yield r,part
water=unary_union([l.buffer(10.8 if l.length>500 else 6.2,quad_segs=3) for r,l in lines('rivers')])
center=Point(-73,21)
bridge=LineString([(-79,-2),(-66.8,44)]).buffer(7,cap_style=2)
roads=[];paths=[];bridges=[]
for r,l in lines('roads'):
    patch=l.buffer(r['width']/2,quad_segs=2)
    if r['bridge'] and l.distance(center)>26:bridges.append(patch)
    (paths if r['width']<4 else roads).append(patch)
road=unary_union(roads).difference(water)
park=unary_union([Polygon(xy(p)).buffer(0) for p in data['parks'] if len(p)>2]).intersection(area).difference(water)
d=dict(land=tri(area.difference(water)),water=tri(water.intersection(area)),parks=tri(park),road=tri(road),path=tri(unary_union(paths).difference(road.union(water))),bridges=tri(unary_union(bridges)),rails=[],banks=[],buildings=[],trees=[])
for r,l in lines('trams'):
    d['rails'].append(list(l.coords))
for g in polygons(water):
    for ring in [g.exterior,*g.interiors]:d['banks'].append(list(ring.coords))
for b in data['buildings']:
    pts=xy(b['points'])
    if len(pts)<3 or not area.contains(Point(pts[0])):continue
    for p in polygons(Polygon(pts).buffer(0).difference(water)):
        if p.area<8:continue
        d['buildings'].append([list(p.exterior.coords),tri(p),b['height'],b['id']])
for x,y in xy(data['trees']):
    if area.contains(Point(x,y)) and not water.contains(Point(x,y)):d['trees'].append([x,y])
print({k:len(v) for k,v in d.items()})
(root/'district.json').write_text(json.dumps(d,separators=(',',':')))
