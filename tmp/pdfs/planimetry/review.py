import pymupdf as m
from PIL import Image
from pathlib import Path
import re
d=m.open("output/pdf/posle-planimetry.pdf")
s=Path('tmp/pdfs/planimetry/book.html').read_text('utf8')
parts=s.split('<section')[1:]
assert len(d)==len(parts)==58
assert {l.get('page')+1 for p in (d[1],d[2]) for l in p.get_links()}==set(range(2,59))
assert all(any(l.get('page')==(1 if p.number+1<27 else 2) for l in p.get_links()) for p in d[3:])
assert not any(k in s for k in ['Начнём с углов','Если известна только одна середина','Тупой угол и его косинус','От половины угла к целому','формулы двойного угла'])
assert all('<mark>' in parts[i-1] for i in [44,50])
assert not any('$' in p.get_text() or '�' in p.get_text() for p in d)
for i,ns in enumerate([[2,3,21,25],[26,44,49,50]]):
 sheet=Image.new('RGB',(1016,1436),'#aaa')
 for j,n in enumerate(ns):
  p=d[n-1].get_pixmap(matrix=m.Matrix(1.2,1.2))
  sheet.paste(Image.frombytes('RGB',(p.width,p.height),p.samples),(508*(j%2),718*(j//2)))
 sheet.save('tmp/pdfs/planimetry/review'+str(i)+'.png')
print('OK')
