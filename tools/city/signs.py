"""Two small boards: the halal cart's menu and the slide at the open talk."""
from PIL import Image,ImageDraw,ImageFont
import glob,sys
F=[f for f in glob.glob('../fonts/*rchivo*.ttf')][0]
def font(s,w=800,d=100): f=ImageFont.truetype(F,s); f.set_variation_by_axes(sorted_axes(f,w,d)); return f
def sorted_axes(f,w,d): return [w if b'eight' in a['name'] else d for a in f.get_variation_axes()]
m=Image.new('RGB',(2000,360),(18,14,10)); d=ImageDraw.Draw(m)
for i,(a,b,p,c) in enumerate((('CHICKEN','OVER RICE','10',(196,52,20)),('LAMB','OVER RICE','11',(150,30,24)),('COMBO','OVER RICE','12',(24,96,52)),('FALAFEL','ON PITA','8',(206,132,18)),('COLD','DRINKS','2',(20,74,140)))):
    x=i*400; d.rectangle((x+8,8,x+391,351),fill=c); d.text((x+30,28),a,font=font(66,900,85),fill=(255,246,226)); d.text((x+30,104),b,font=font(50,700,85),fill=(255,226,170)); d.text((x+370,338),'$'+p,font=font(130,900,85),fill=(255,214,60),anchor='rs')
m.save('out/ads/menu-0001.jpg',quality=93)
s=Image.new('RGB',(1600,815),(238,232,218)); d=ImageDraw.Draw(s); ink=(24,22,28)
d.text((90,70),'SHOW WHAT',font=font(190,900,110),fill=ink); d.text((90,250),'YOU BUILT',font=font(190,900,110),fill=ink); d.rectangle((90,520,1510,532),fill=(236,70,36)); d.text((90,580),'Open talk, everyone welcome',font=font(84,600,100),fill=ink); d.text((90,686),'3 minutes each',font=font(84,600,100),fill=(236,70,36))
s.save('out/ads/talk-0001.jpg',quality=93)
