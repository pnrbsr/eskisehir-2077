import json,random
from shapely.geometry import Point,Polygon,LineString
from shapely import STRtree
from pathlib import Path
root=Path(__file__).parent
d=json.loads((root/'district.json').read_text())
random.seed(2077)
avoid=STRtree([Polygon(t) for k in ('water','road','bridges') for t in d[k]]+[Polygon(b[0]) for b in d['buildings']]+[LineString(l).buffer(2) for l in d['rails']])
trees=[]
for line in d['banks']:
    l=LineString(line)
    for j in range(0,int(l.length),7):
        p=l.interpolate(j)
        if p.distance(Point(-73,21))>400:continue
        for offset in (2,-2,4,-4,6,-6):
            a=l.interpolate(j+1);x=p.x+(a.y-p.y)*offset;y=p.y-(a.x-p.x)*offset
            q=Point(x,y)
            if q.distance(Point(-73,21))<19 or len(avoid.query(q.buffer(.8),predicate='intersects')):continue
            if all(q.distance(t)>5 for t in trees):trees.append(q)
            break
for j in range(3200):
    q=Point(random.uniform(-400,250),random.uniform(-280,350))
    if not len(avoid.query(q.buffer(2),predicate='intersects')) and all(t.distance(q)>8 for t in trees):trees.append(q)
print(len(trees))
(root/'trees.json').write_text(json.dumps([list(p.coords[0]) for p in trees]))
