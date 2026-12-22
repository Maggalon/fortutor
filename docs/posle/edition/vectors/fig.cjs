const figures=module.exports={}
const blue='#183bbc',ink='#18213d',sky='#b9d7f2',ice='#e3eef9',gold='#ffe968',paper='#faf9f5',slate='#61789c'
const path=(d,c=blue,w=1.8,f='none',attr='')=>'<path d="M'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="'+f+'" '+attr+'/>'
const face=(d,c=ice)=>path(d+'Z',blue,1.7,c)
const dash=d=>path(d,slate,1.45,'none','stroke-dasharray="5 4"')
const line=d=>path(d,ink,1.65)
const hi=d=>path(d,gold,7)+line(d)
const circle=(x,y,r,f='none',c=blue,w=1.8)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+c+'" stroke-width="'+w+'" fill="'+f+'"/>'
const dot=(x,y,c=ink,r=3.1)=>circle(x,y,r,c,'none')
const g=(x,y,d,angle=0)=>'<g transform="translate('+x+' '+y+') rotate('+angle+')">'+d+'</g>'
const pair=(a,b)=>a+g(238,0,b)
const arr=(x,y,X,Y,c=blue,w=2.7,h=12)=>{
 const d=Math.hypot(X-x,Y-y),a=Math.atan2(Y-y,X-x)*180/Math.PI
 const k=c===gold?ink:c
 return g(x,y,(c===gold?path('0 0H'+(d-4),gold,9):'')+path('0 0H'+(d-.6*h),k,w)+path(d+' 0l-'+h+' '+.393*h+' '+.2*h+' -'+.393*h+' -'+.2*h+' -'+.393*h+'Z',k,.8,k),a)
}
const res=(...p)=>arr(...p,gold)
const label=(x,y,t)=>{
 const v=t.startsWith('^'),a=(v?t.slice(1):t).replaceAll(', ', '; ')
 if(['−a','−b','2a','½a','−³⁄₂a','3b'].includes(a))return label(x-7,y,a.slice(0,-1))+label(x+(a.length>2?11:5),y,'^'+a.slice(-1))
 if(a==='b + c')return label(x-20,y,'^b')+label(x,y,'+')+label(x+20,y,'^c')
 return '<text x="'+x+'" y="'+(y+5)+'" class="'+(/^[+−=0-9]|[а-яё]{2}/i.test(a)?'num':'')+'">'+a+'</text>'+(v?arr(x-6,y-8,x+6,y-8,ink,1.1,4.2):'')
}
const tag=s=>s.split(';').map(v=>{const [x,y,...rest]=v.split(' ');return label(+x,+y,rest.join(' '))}).join('')
const arc=(x,y,r,from,to)=>{
 const angle=t=>[x+r*Math.cos(t*Math.PI/180),y-r*Math.sin(t*Math.PI/180)].join(' ')
 let d=angle(from)+'A'+r+' '+r+' 0 0 0 '+angle(to)
 return path(x+' '+y+'L'+d+'Z','none',0,'#bedbf8')+path(d,blue,1.6)
}
function grid(x,y,s,l,r,b,t,axes=false){
 let lines=''
 for(let i=-l;i<=r;i++)lines+=(lines?'M':'')+(x+i*s)+' '+(y+s*b)+'V'+(y-s*t)
 for(let j=-b;j<=t;j++)lines+='M'+(x-l*s)+' '+(y-s*j)+'H'+(x+r*s)
 return path(lines,'#bcd5ef',.94)+(axes?arr(x-l*s,y,x+r*s+9,y,ink,1.4,8)+arr(x,y+b*s,x,y-t*s-8,ink,1.4,8)+label(x+r*s+7,y-14,'x')+label(x+14,y-t*s-4,'y'):'')
}
const add=(key,d)=>figures[key]='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 468 212" stroke-linejoin="round" stroke-linecap="round" text-anchor="middle">'+d+'</svg>'
const coverGrid=grid(240,240,30,8,8,9,8).replace('#bcd5ef','#5272d2')
figures.cover='<svg viewBox="0 0 480 490" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" stroke-linejoin="round" stroke-linecap="round"><rect width="480" height="490" fill="'+blue+'"/>'+coverGrid+path('60 390L330 330 420 90 150 150Z','#bad9ff',2.4,'#a2d0ff44','stroke-dasharray="9 8"')+arr(60,390,330,330,'white',4,22)+arr(60,390,150,150,'white',4,22)+arr(60,390,420,90,gold,6,27).replaceAll(ink,gold)+dot(60,390,'white',6)+tag('39 412 O;354 340 A;131 132 B;435 68 C')+'</svg>'

// Directed segments and translations
add('first',pair(line('24 155L200 55')+dot(24,155)+dot(200,55),res(24,155,200,55)+dot(24,155)+tag('106 87 ^a'))+tag('18 174 A;207 38 B;256 174 A;445 38 B'))
add('move',grid(60,180,25,1,15,1,7)+dash('60 105L285 155M160 55L385 105')+arr(60,105,160,55)+res(285,155,385,105)+dot(60,105)+dot(285,155)+tag('45 112 A;171 43 B;273 171 C;399 100 D'))
const base=arr(15,100,119,48)+dot(15,100)+label(60,57,'^a')
add('parallel',base+arr(40,159,118,120)+dot(40,159)+label(94,163,'^b')+g(157,0,base+arr(118,120,40,159)+dot(118,120)+label(94,163,'^c'))+g(314,0,base+arr(29,36,99,176)+dot(29,36)+label(102,143,'^d')))
add('reverse',arr(54,52,257,52)+dot(54,52)+arr(257,157,54,157)+dot(257,157)+dash('54 71V138M257 71V138')+circle(380,105,27,ice,'none')+dot(380,105,blue,4)+tag('38 52 A;273 52 B;38 157 A;273 157 B;151 31 ^a;151 184 −a;380 147 A;380 64 ^0'))
add('tri',pair(arr(20,66,156,102)+arr(142,180,192,42)+dot(20,66)+dot(142,180)+tag('85 64 ^a;191 125 ^b'),face('20 141L156 177 206 39')+arr(20,141,156,177)+arr(156,177,206,39)+res(20,141,206,39)+dot(20,141)+tag('10 155 A;160 194 B;211 23 C;81 175 ^a;201 114 ^b')))
const route=arr(24,160,68,35)+arr(68,35,193,65)+arr(193,65,161,182)+dot(24,160)+tag('12 174 A;64 18 B;207 58 C;167 199 D')
add('route',pair(route+res(24,160,161,182),route+res(161,182,24,160)))
const sides=arr(22,169,160,169)+arr(22,169,72,41)+dot(22,169)+tag('12 184 A;166 185 B;215 24 C;68 23 D;94 188 ^a;27 96 ^b')
add('parsum',pair(dash('72 41H210L160 169')+sides,face('22 169H160L210 41H72')+sides+arr(160,169,210,41)+res(22,169,210,41)))
add('diff',pair(arr(84,182,211,97)+arr(84,182,24,97)+res(24,97,211,97)+dot(84,182)+tag('84 199 O;219 82 A;16 81 B;159 153 ^a;35 152 ^b'),dash('24 97L84 182 211 97')+arr(24,97,151,12)+arr(151,12,211,97)+res(24,97,211,97)+dot(24,97)+tag('16 81 B;220 83 A;84 36 ^a;201 45 −b;84 199 O')))
add('scale',grid(220,166,22,7,9,1,7)+dash('220 16V196')+arr(220,34,308,34)+arr(220,78,396,78)+arr(220,122,264,122)+res(220,166,88,166)+[34,78,122,166].map(y=>dot(220,y)).join('')+tag('39 34 ^a;39 78 2a;39 122 ½a;39 166 −³⁄₂a'))
const graph=grid(36,144,31,1,6,2,4)
add('combo',pair(graph+arr(36,144,98,113)+arr(36,144,36,51)+dot(36,144)+tag('82 146 ^a;55 94 ^b'),graph+arr(36,144,98,113)+arr(98,113,160,82)+arr(160,82,160,175)+res(36,144,160,175)+dot(36,144)+tag('59 110 ^a;119 79 ^a;184 127 −b')))
// Cartesian grids. The same scale is used for both views of each construction.
add('axes',grid(236,120,31,6,6,2,3,true)+dash('236 58H329V120M112 120V151H236')+dot(329,58)+dot(112,151)+dot(329,120)+tag('222 106 O;345 46 A;97 163 B;342 106 C;329 138 3;221 58 2;112 105 −4;219 165 −1;267 138 1;222 89 1'))
add('coords',pair(grid(112,112,26,4,4,3,3,true)+dash('34 60H164V138')+res(34,60,164,138)+dot(34,60)+tag('22 45 A;179 151 B;101 129 O;79 45 +5;181 89 −3'),grid(42,65,26,1,6,5,2,true)+dash('172 65V143')+res(42,65,172,143)+dot(42,65)+tag('28 81 O;188 154 P;106 48 +5;190 102 −3')))
const endGrid=grid(79,152,30,2,4,1,4,true)+tag('37 49 A;184 109 B;64 169 O;110 169 1;65 122 1')
add('end',pair(endGrid+dash('49 62H169V122')+res(49,62,169,122)+dot(49,62)+tag('114 46 +4;189 76 −2'),endGrid+dash('169 122H49V62')+res(169,122,49,62)+dot(169,122)+tag('108 106 −4;32 97 +2')))
const lenTri=line('37 45H189V159M177 45V57H189')+res(37,45,189,159)+dot(37,45)+tag('24 31 A;202 172 B;113 28 4;207 100 3')
add('length',pair(grid(37,45,38,0,5,4,1)+lenTri,face('37 45H189V159')+lenTri+tag('96 121 5')))
const opGrid=grid(40,143,31,1,5,2,4)+arr(40,143,133,112)+dot(40,143)
add('ops',pair(opGrid+label(88,151,'^a')+arr(133,112,164,50)+res(40,143,164,50)+tag('171 92 ^b;148 29 (4, 3)'),opGrid+label(80,104,'^a')+arr(133,112,102,174)+res(40,143,102,174)+tag('150 147 −b;139 193 (2, −1)')))
const diag=grid(55,172,34,1,4,1,5)+dash('89 70L157 36 123 138')+arr(55,172,123,138)+arr(55,172,89,70)+dot(55,172)+tag('143 158 ^a;54 114 ^b')
add('diag',pair(diag+res(55,172,157,36)+tag('176 21 (3, 4)'),diag+res(89,70,123,138)+tag('169 102 (1, −2)')))
// Angles and dot products
add('angle',pair(dash('62 161L12 74.4H157')+arr(62,161,207,161)+arr(207,161,157,74.4)+dot(62,161)+tag('126 182 ^a;205 104 ^b'),arc(76,161,35,0,120)+arr(76,161,221,161)+arr(76,161,26,74.4)+dot(76,161)+tag('69 179 O;168 182 ^a;32 136 ^b;107 107 120°')))
const anglePic=(ang,x,y)=>{
 let rad=ang*Math.PI/180
 return g(x,y,(ang===90?line('0 -14H14V0'):arc(0,0,25,0,ang))+arr(0,0,100,0)+arr(0,0,75*Math.cos(rad),-75*Math.sin(rad))+dot(0,0)+label(45,-104,ang+'°')+label(45,34,ang===90?'= 0':ang<90?'> 0':'< 0'))
}
add('sign',anglePic(60,12,134)+anglePic(90,171,134)+anglePic(120,352,134))
const oa=arr(31,177,193,142)+arr(31,177,85,34)+dot(31,177)+tag('21 191 O;208 150 A;81 18 B;115 181 ^a;36 99 ^b')
add('dot',pair(face('31 177L193 142 85 34')+arc(31,177,34,12.19,69.31)+oa+label(75,139,'φ'),oa+dash('193 142V34H85')+res(193,142,85,34)+tag('146 18 Δx;211 85 Δy')))
add('cos',grid(112,173,63,1,5,0,2,true)+dash('301 173V110H112M175 173V47H112')+arc(112,173,48,18.435,63.435)+arr(112,173,301,110)+arr(112,173,175,47)+dot(112,173)+tag('97 190 O;175 191 1;301 191 3;96 47 2;96 110 1;195 43 ^b;321 100 ^a;192 122 φ'))
const rightAngle=g(99,165,line('0 -13H13V0'),-33.69)
const perp=rightAngle+arr(99,165,204,95)+arr(99,165,29,60)+dot(99,165)
add('perp',pair(grid(99,165,35,2,3,1,4,true)+perp+tag('113 184 O;186 131 ^a;78 93 ^b'),face('99 165L204 95 29 60')+perp+tag('99 185 O;212 79 A;24 43 B')))
const projection=(x,s)=>arr(10,163,221,163,ink,1.4,8)+dash((x+120*s)+' 163V48')+line((x+120*s)+' 151h'+(-s*12)+'v12')+arc(x,163,30,0,s===1?43.78:136.22)+hi(x+' 163h'+(s*120))+arr(x,163,x+120*s,48)+dot(x,163)+tag(x+' 181 O;'+(x+120*s)+' 181 H;'+(x+120*s)+' 31 A;'+(x+60*s)+' 187 '+(s===1?'p > 0':'p < 0'))+label(x+(s===1?45:17),s===1?146:118,'φ')
add('proj',pair(projection(30,1),projection(162,-1)))
function scaleExample(k){
 const x=42+k*32,y=143-k*32
 return grid(42,143,32,1,5,1,4,true)+line(x+' 139v8M38 '+y+'h8')+dash('170 143V79H42')+res(42,143,170,79)+dot(42,143)+label(x,161,'1')+label(27,y,'1')+tag('28 159 O;182 67 A')
}
add('step',pair(scaleExample(1),scaleExample(2)))
