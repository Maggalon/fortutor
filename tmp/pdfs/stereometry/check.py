import pymupdf as m
from PIL import Image
from pathlib import Path
out=Path('tmp/pdfs/stereometry')
doc=m.open('output/pdf/posle-stereometry.pdf')
print('pages',len(doc),'bad symbols',[p.number+1 for p in doc if any(i in p.get_text() for i in ['$', '�','undefined'])])
print('missing toc',set(range(4,len(doc)+1))-{l.get('page',-1)+1 for p in (doc[1],doc[2]) for l in p.get_links()})
def image(n,z):
 p=doc[n-1].get_pixmap(matrix=m.Matrix(z,z))
 return Image.frombytes('RGB',(p.width,p.height),p.samples)
for g in range(5):
 sheet=Image.new('RGB',(4*317,3*449),'#ccc')
 for j in range(12):
  if g*12+j<len(doc):sheet.paste(image(g*12+j+1,.75),(317*(j%4),449*(j//4)))
 sheet.save(out/(str(g)+'.png'))
for g in range(5):
 sheet=Image.new('RGB',(2*526,6*256),'#bbb')
 for j in range(12):
  n=4+12*g+j
  if n>len(doc):break
  page=doc[n-1]
  paths=[a['rect'] for a in page.get_drawings() if 110<a['rect'].y0<355 and a['rect'].height>12]
  top=min(r.y0 for r in paths)-23
  p=page.get_pixmap(matrix=m.Matrix(1.25,1.25),clip=m.Rect(0,top,420,top+202))
  sheet.paste(Image.frombytes('RGB',(p.width,p.height),p.samples),(526*(j%2),256*(j//2)))
 sheet.save(out/('f'+str(g)+'.png'))

