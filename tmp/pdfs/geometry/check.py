import pymupdf as fitz
from PIL import Image
doc=fitz.open('output/pdf/posle-geometry-ege.pdf')
print(len(doc),[p.get_links()[0].get('page') if p.get_links() else '-' for p in doc],len(doc[1].get_links()))
print([l.get('page') for l in doc[1].get_links()])
print([p.number+1 for p in doc if '�' in p.get_text()])
def img(n,scale=1,clip=None):
 p=doc[n-1].get_pixmap(matrix=fitz.Matrix(scale,scale),clip=clip)
 return Image.frombytes('RGB',(p.width,p.height),p.samples)
def save(im,name):im.save('tmp/pdfs/geometry/'+str(name)+'.png')
for i in range(4):
 sheet=Image.new('RGB',(3*337,3*477),'#999999')
 for j in range(9):sheet.paste(img(1+i*9+j,.795),(j%3*337,j//3*477))
 save(sheet,i)
for i in range(2):
 sheet=Image.new('RGB',(2*526,8*254),'#999999')
 for j in range(16):
  n=3+i*16+j
  pg=doc[n-1]
  path=pg.get_drawings()
  ys=[a['rect'].y0 for a in path if a['rect'].y0>90 and a['rect'].y0<325 and a['rect'].width>25 and a['rect'].height>6]
  top=min(ys)-21 if ys else 100
  sheet.paste(img(n,1.25,fitz.Rect(0,top,420,top+202)),(j%2*526,j//2*254))
 save(sheet,4+i)
for n in [2,6,24,36]:save(img(n,1.6),'p'+str(n))
sheet=Image.new('RGB',(2*511,2*721),'#999999')
for j in range(4):sheet.paste(img(37+j,1.2),(j%2*511,j//2*721))
save(sheet,'last')
print([str(p.number+1) for p in doc if '$' in p.get_text()])
