"""still.py <picture.jpg> <cars.png> <out.webp>: a still for the page. The street on top, and below it a strip that says which pixels are flying cars."""
import sys; from PIL import Image
a=Image.open(sys.argv[1]).convert('RGB'); m=Image.open(sys.argv[2]).convert('L').crop((0,148,1920,452)).resize((1920,152),Image.BOX); o=Image.new('RGB',(1920,1248)); o.paste(a,(0,0)); o.paste(m.convert('RGB'),(0,1088)); o.save(sys.argv[3],quality=86,method=6)
