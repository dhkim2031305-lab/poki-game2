from PIL import Image, ImageDraw
import json
T=json.load(open('tops.json')); A='/home/user/poki-game2/src/assets/map3d/'
tiles=[]
for k,v in T.items():
    if k.startswith('_'): continue
    im=Image.open(A+k+('-statue' if k=='usa' else '-hall')+'.webp').convert('RGBA'); im.thumbnail((440,420)); w,h=im.size
    t=Image.new('RGBA',(460,450),(90,95,100,255)); t.alpha_composite(im,(10,10)); o=Image.new('RGBA',t.size,(0,0,0,0)); d=ImageDraw.Draw(o)
    Y=lambda fr:10+h-fr*h; X=lambda u:10+u*w
    d.polygon([(X(v['x'][0]),Y(v['front'])),(X(v['x'][1]),Y(v['front'])),(X(v['x'][1]),Y(v['back'])),(X(v['x'][0]),Y(v['back']))],fill=(80,200,255,90),outline=(80,200,255,255))
    for b in v['block']: d.rectangle([X(b[0]),Y(v['back'])-30,X(b[1]),Y(v['front'])],fill=(255,60,40,110))
    for u in v['ladder']: d.rectangle([X(u)-5,Y(v['front']),X(u)+5,10+h],fill=(255,210,60,220))
    t.alpha_composite(o); ImageDraw.Draw(t).text((10,432),k,fill=(255,255,255,255)); tiles.append(t)
O=Image.new('RGB',(460*5,450*3),(40,40,40))
for i,t in enumerate(tiles): O.paste(t,((i%5)*460,(i//5)*450))
O.save('/home/user/poki-game2/teams/2-디자인/preview/상징물-윗면-13.jpg',quality=85)
