import sys; from PIL import Image; import glob
o,w,c=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); f=[x for d in sys.argv[4:] for x in sorted(glob.glob(d+'/*.jpg'))]; I=[Image.open(x) for x in f]; h=I[0].height*w//I[0].width; s=Image.new('RGB',(c*(w+4),((len(I)+c-1)//c)*(h+4)))
for i,m in enumerate(I): s.paste(m.resize((w,h)),((i%c)*(w+4),i//c*(h+4)))
s.save(o)
