import pymupdf as m
from PIL import Image
doc=m.open('output/pdf/posle-planimetry.pdf')
print(len(doc),[p.number+1 for p in doc if any(i in p.get_text() for i in ['$', '�','Аркад','гусь'])])
print([l.get('page',-1)+1 for p in (doc[1],doc[2]) for l in p.get_links()])
def save(img,n):img.save('tmp/pdfs/planimetry/'+str(n)+'.png')
def image(n,z):
 p=doc[n-1].get_pixmap(matrix=m.Matrix(z,z))
 return Image.frombytes('RGB',(p.width,p.height),p.samples)
for n in [3,4,9,30,54]:save(image(n,1.3),'p'+str(n))
for g in range(5):
 sheet=Image.new('RGB',(4*317,3*449),'#ccc')
 for j in range(12):sheet.paste(image(g*12+j+1,.75),(317*(j%4),449*(j//4)))
 save(sheet,g)
