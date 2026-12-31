# White die-cut border around the cleaned signature, so it reads as an image you can place anywhere.
import sys; from PIL import Image, ImageFilter, ImageChops
d=sys.argv[1]; f=Image.open(d+'/firma.png').convert('RGBA'); f.thumbnail((1000,1000)); p=90
c=Image.new('RGBA',(f.width+2*p,f.height+2*p)); c.alpha_composite(f,(p,p)); a=c.getchannel('A').point(lambda v:255 if v>60 else 0)
for _ in range(4): a=a.filter(ImageFilter.MaxFilter(17))
for _ in range(5): a=a.filter(ImageFilter.MaxFilter(17))
for _ in range(5): a=a.filter(ImageFilter.MinFilter(17))
a=a.filter(ImageFilter.GaussianBlur(9)).point(lambda v:max(0,min(255,(v-110)*9)))
o=Image.new('RGBA',c.size,(255,255,255,0)); o.putalpha(a); w=Image.new('RGBA',c.size,(255,255,255,255)); w.putalpha(a); w.alpha_composite(c); w.save(d+'/calcomania.png'); print(w.size,f.size)
