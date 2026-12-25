# Masonry, coping and recessed uplights
brick=[mat('Kesme taş '+str(i),(.19+i*.028,.155+i*.025,.127+i*.02),.49,noise=12) for i in range(5)]
for line in d['banks']:
    for p,u,n,L in segments(line):
        if (p-O).length>140:continue
        for row in range(5):
            count=ceil(L/1.15)
            for j in range(count):
                a=j*L/count;bnd=(j+1)*L/count
                if row%2:a=max(0,a-.46);bnd=L if j==count-1 else max(0,bnd-.46)
                if bnd-a<.035:continue
                box(random.choice(brick),p+u*((a+bnd)/2)-Z*(.49+.285*row),bnd-a-.015,.383,.27,u)
        if L>5:
            for j in range(ceil(L/7)):
                a=p+u*((j+.5)*L/ceil(L/7))
                if abs((a-O).dot(N))<8:continue
                box(iron,a-Z*.56,.41,.48,.27,u)
                box(warm,a-Z*.61,.26,.49,.085,u)
                if (a-O).length<78:
                    l=light('Rıhtım','POINT',a+n*.41-Z*.69,14,(1,.391,.113));l.data.shadow_soft_size=.18
flush('10 • Kesme taş')
for x in [-6,0,6]:
    for side in [-1,1]:
        deck(white,x,side*1.21,2.68,5.78,.025,.026)
        for j in range(12):
            deck(steel,x-2.75+j*.5,side*1.207,2.19,.012,.024,.85)
        for j in [-2.62,2.62]:
            deck(copper,x+j,side*1.235,1.57,.034,.038,1.86)
        deck(warm,x,side*1.223,.92,5.79,.024,.021)
flush('11 • Tram detay',.009)
for x in [-17,-12,-5,5,12,17]:
    deck(teal,x,9.15,-.33,.23,.23,1.06)
    deck(copper,x,9.15,.26,.31,.29,.12)
for j in range(-9,10):
    deck(steel,j*2,8.99,.735,.042,.042,.89)
flush('11 • Köprü donanımı',.009)
