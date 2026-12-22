// SVG coordinates use the same projected vertices for an edge and its section.
const figures=module.exports={}
const blue='#183bbc',ink='#18213d',sky='#b9d7f2',ice='#e3eef9',deep='#c7dcf3',gold='#ffe968',paper='#faf9f5',slate='#61789c'
const path=(d,c=blue,w=1.85,f='none',attr='')=>'<path d="M'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="'+f+'" '+attr+'/>'
const face=(d,c=ice)=>path(d+'Z',blue,1.75,c)
const cut=d=>path(d+'Z',blue,2,'#83baef', 'fill-opacity=".56"')
const dash=d=>path(d,slate,1.45,'none','stroke-dasharray="5 4"')
const line=d=>path(d,ink,1.6)
const hi=d=>path(d,gold,7)+line(d)
const ellipse=(x,y,r,h=r,f='none',c=blue,w=1.8)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+h+'" stroke="'+c+'" stroke-width="'+w+'" fill="'+f+'"/>'
const tag=s=>s?s.split(';').map(v=>{
 const [x,y,...rest]=v.split(' '),t=rest.join(' ')
 return '<text x="'+x+'" y="'+(+y+5)+'" class="'+(t.startsWith('~')?'hand':/^[0-9]|[а-яё]{2}/i.test(t)?'num':'')+'">'+t.replace('~','')+'</text>'
}).join(''):''
const dots=s=>s?s.split(';').map(v=>ellipse(...v.split(' '),3,3,ink,'none')).join(''):''
const g=(x,y,d,k=1)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+d+'</g>'
const pair=(a,b)=>a+g(236,0,b)
function add(key,d,labels='',points=''){
 figures[key]='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 468 212" stroke-linejoin="round" stroke-linecap="round" text-anchor="middle">'+d+dots(points)+tag(labels)+'</svg>'
}
const rect=(x,y,w,h,c=ice)=>face(x+' '+y+'h'+w+'v'+h+'h-'+w,c)
const right=(x,y,s=11,dir=-1)=>line(x+' '+(y-s)+'h'+dir*s+'v'+s)
function box(x=28,y=179,w=116,h=116,u=60,v=38,hidden=true){
 const a=x+w,b=y-h
 return rect(x,b,w,h,'#f1f5fa')+face(x+' '+b+'l'+u+' -'+v+'h'+w+'l-'+u+' '+v,ice)+face(a+' '+y+'l'+u+' -'+v+'v-'+h+'l-'+u+' '+v,deep)+(hidden?dash(x+' '+y+'l'+u+' -'+v+'h'+w+'m-'+w+' 0v-'+h):'')
}
const cube=()=>box()
const baseNames='16 189 A;148 193 B;216 147 C;76 132 D'
const arrow=(x,y)=>g(x,y,path('0 0H24M17 -6L24 0 17 6',slate,1.6))
const square=(x,y,w)=>rect(x,y,w,w)
const plane=face('9 181L70 111H226L165 181')
const swing=plane+cut('50 151L165 151 165 27')+right(165,151)+dots('50 151;165 151;165 27')+tag('38 155 A;179 162 H;165 14 P')
const triangle=face('34 166H196V33')+right(196,166,14)+tag('20 174 A;207 177 H;196 19 P')
let grid=''
for(let i=0;i<18;i++)grid+=path(i*30+' 0V510M0 '+i*30+'H480','#5272d2',.7)
figures.cover='<svg viewBox="0 0 480 490" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" stroke-linejoin="round" stroke-linecap="round"><rect width="480" height="490" fill="'+blue+'"/>'+grid+path('66 407V163L170 79H414V323L310 407Z','white',2.4,'#ffffff0d')+path('66 163H310V407M310 163L414 79','white',2.4)+path('66 407L170 323V79M170 323H414','#bbd9ff',2,'none','stroke-dasharray="8 8"')+path('66 407L414 323V79L66 163Z','#fff',2.3,'#a2d0ff55')+path('66 407L414 79',gold,7)+path('66 407H310L414 323','white',2.5)+[[66,407],[414,323],[414,79],[66,163]].map(([x,y])=>ellipse(x,y,5,5,'white','none')).join('')+[[39,430,'A'],[428,334,'C'],[415,58,'C₁'],[35,158,'A₁']].map(([x,y,t])=>'<text style="font:italic 24px Georgia;stroke:none;fill:white" x="'+x+'" y="'+y+'">'+t+'</text>').join('')+'</svg>'
add('read',pair(box(28,179,116,116,60,38,false),cube()),'16 189 A;148 193 B;252 189 A;384 193 B;313 131 D','324 141')
add('lines',g(108,-4,cube()+hi('28 179H144')+line('144 179L204 141V25')+dash('88 141H204')+tag(baseNames+';211 13 C₁')+dots('28 179;144 179;204 141;88 141'),1.07))
add('lineangle',pair(cube()+hi('28 179H144M204 141L88 25')+line('88 141H204')+tag(baseNames+';79 13 D₁'),square(48,40,130)+hi('48 40L178 170')+line('145 170A33 33 0 0 1 154.67 146.67')+tag('36 180 D;190 178 C;35 31 D₁;192 31 C₁;122 151 45°')))
const plate=face('5 148L43 79H149L111 148')
add('planes',plate+hi('27 132L123 94')+g(155,0,plate+dash('77 114V148')+line('77 148V180')+hi('77 114V22')+dots('77 114'))+g(310,0,plate+hi('27 64L123 26')+dash('27 132L123 94M27 64V132M123 26V94')),'77 168 лежит;247 102 P;388 173 параллельна')
add('projection',pair(swing+hi('50 151H165'),triangle+hi('34 166H196'))+arrow(226,86))
add('incline',pair(swing+hi('77 151A27 27 0 0 0 68.36 131.2')+tag('93 133 α'),triangle+hi('69 166A35 35 0 0 0 61 143.8')+tag('94 145 α;124 81 AP;117 183 AH;213 98 PH')))
add('dihedral',pair(face('23 144L114 79 219 112 128 177')+face('23 144L114 79 143 9 52 74',deep)+hi('68.5 111.5L173.5 144.5M68.5 111.5L97.5 41.5')+dots('68.5 111.5;173.5 144.5;97.5 41.5')+tag('54 102 M;187 144 A;108 32 B'),face('53 157L86 29 202 157','none').replace('stroke="'+blue+'"','stroke="none"')+hi('86 29L53 157H202')+path('93 157A40 40 0 0 0 63 118')+tag('41 167 M;210 172 A;88 15 B;103 118 φ;126 194 ~вид вдоль ребра'))+arrow(224,90))
add('distance',pair(plane+hi('103 30V151')+right(103,151,12,1)+tag('103 16 P;89 155 H'),plane+dash('86 29V153H179')+hi('86 29L179 153')+line('158 178L214 112')+right(86,153,12,1)+tag('85 15 P;72 155 H;190 162 K;220 99 a')))
add('parts',g(108,-5,cube()+cut('28 179H144V63H28')+hi('28 179H144')+ellipse(144,179,5,5,ink,'none')+tag('15 188 A;149 194 B;215 145 C;13 57 A₁;132 50 B₁'),1.07))
add('net',g(4,17,box(28,179,116,116,60,38,false)+cut('28 63L88 25H204L144 63'),.94)+arrow(208,103)+g(248,25,rect(0,53,212,53,'#f1f5fa')+square(53,0,53)+square(53,106,53)+dash('53 53V106M106 53V106M159 53V106M53 53H106M53 106H106')+tag('77 33 a;130 127 a')))
function layers(rows){
 let d=box(19,166,136,34*rows,66,54,false)
 for(let j=1;j<4;j++)d+=path((19+34*j)+' 166v-'+34*rows+'l66 -54',slate,1.25)
 for(let j=1;j<3;j++)d+=path((19+j*22)+' '+(166-rows*34-j*18)+'h136v'+34*rows,slate,1.25)
 if(rows===2)d+=hi('19 132H155L221 78')
 return d+tag('85 185 4;202 153 3;9 '+(166-17*rows)+' '+rows)
}
add('layers',pair(layers(1),layers(2)))
const section=(a,b,done)=>cube()+dots('28 '+a+';144 '+b+';204 '+(b-38)+(done?';88 '+(a-38):''))+tag('14 '+a+' K;132 '+(b+15)+' L;217 '+(b-38)+' M'+(done?';75 '+(a-42)+' N':''))+(done?cut('28 '+a+'L144 '+b+' 204 '+(b-38)+' 88 '+(a-38)):'')+hi('28 '+a+'L144 '+b+' 204 '+(b-38))
add('cut',pair(section(124,124,true),square(49,39,132)+hi('49 171H181V39')+tag('35 181 K;194 182 L;194 32 M;35 31 N'))+arrow(221,100))
add('construct',pair(section(101,154,false),section(101,154,true)+hi('204 116L88 63'))+arrow(221,76))
const trip=(k=0)=>face('29 179L140 179 '+(140+k)+' 76 '+(29+k)+' 76','#eef4fb')+face('140 179L202 124 '+(202+k)+' 21 '+(140+k)+' 76',deep)+face((29+k)+' 76L'+(202+k)+' 21 '+(140+k)+' 76')+dash('29 179L202 124H202L'+(202+k)+' 21')
add('prism',g(104,-5,trip()+hi('29 179H140')+tag('15 184 A;146 192 B;215 129 C;14 70 A₁;127 61 B₁;214 14 C₁'),1.1))
add('lean',pair(trip()+hi('29 76V179')+right(29,179,11,1)+tag('16 75 A₁;16 183 A;45 120 h'),g(0,9,trip(42)+hi('71 76V179')+right(71,179,11,1)+tag('17 183 A;72 195 H;56 66 A₁;35 119 l;87 119 h;57 162 α'),.92)))
add('strip',g(-3,12,trip()+tag('86 194 a;185 162 b;97 138 c;13 128 h'),.95)+arrow(205,105)+g(240,48,rect(0,0,219,113)+dash('63 0V113M116 0V113')+hi('0 113H219')+tag('32 131 a;89 131 b;169 131 c;16 55 h')))
add('skew',face('69 177H276L323 79H116','#f1f5fa')+face('116 79L191 28H398L323 79')+face('276 177L351 126 398 28 323 79',deep)+dash('69 177L144 126H351M144 126L191 28')+hi('69 177L398 28')+line('276 177L191 28'),'55 186 A;284 191 B;367 132 C;130 118 D;182 15 D₁;411 21 C₁;250 109 O','233.5 102.5')
const block=box(14,166,141,96,63,45)+tag('10 182 A;219 137 C;217 12 C₁;83 182 a;199 162 b;228 75 c')
add('block',pair(block+hi('14 166L218 25')+line('14 166L218 121'),face('24 165H194V63')+hi('24 165L194 63')+right(194,165)+tag('15 178 A;204 177 C;196 49 C₁;116 181 AC;207 113 c;94 99 d')))
add('cube',pair(cube()+hi('28 179L204 141')+tag('15 187 A;216 147 C;88 196 a;183 175 a'),cube()+hi('28 179L204 25')+line('28 179L204 141')+tag('15 187 A;215 149 C;210 13 C₁;218 89 a')))
add('diagonal',pair(box(14,166,141,96,63,45)+cut('14 166L218 121V25L14 70')+hi('14 166L218 25')+tag('12 184 A;219 137 C;217 12 C₁;14 56 A₁'),rect(27,53,174,104,deep)+hi('27 157L201 53')+right(201,157)+path('62 157A35 35 0 0 0 57 139')+tag('14 168 A;213 167 C;213 42 C₁;17 40 A₁;114 174 q;214 108 h;84 141 α')))
add('corner',pair(cube()+cut('28 63L204 25 144 179')+hi('28 63L144 179')+tag('12 60 A;213 16 B;145 195 C;133 79 O')+dots('28 63;204 25;144 179;144 63'),face('29 176L115 27 201 176',deep)+hi('29 176H201')+tag('15 183 A;115 14 B;215 183 C;115 194 a√2;72 151 60°')+path('60 176A31 31 0 0 0 44.5 149.15'))+arrow(222,99))


// A(14,183) B(158,183) C(218,123) D(74,123), O(116,153), M(86,183).
const pyr=(s=116)=>face('14 183L'+s+' 18 158 183','#eff5fc')+face('158 183L'+s+' 18 218 123',deep)+dash('14 183L74 123H218M74 123L'+s+' 18')
const pn='9 196 A;165 194 B;224 116 C;64 114 D;116 8 S'
const ph=pyr()+dash('116 18V153')+dots('116 153')+tag('116 8 S;129 156 O')
const topSquare=square(42,34,144)+dash('42 34L186 178M42 178L186 34')+hi('114 106V178')+right(114,178)+tag('30 189 A;198 188 B;197 25 C;30 25 D;128 104 O;114 194 M')+dots('114 106')
add('pyr',g(103,2,pyr(137)+cut('14 183L137 18 158 183')+hi('137 18V156')+right(137,156)+dots('137 156')+tag('9 196 A;165 194 B;224 116 C;47 121 D;137 9 S;123 167 H'),1.02))
add('regular',pair(ph+hi('116 18L86 183')+line('86 183L116 153')+tag('9 196 A;165 194 B;86 197 M;224 115 C;65 116 D'),topSquare))
const pyrTwo=ph+hi('116 18L86 183')+line('116 153L86 183M116 153L14 183')+tag('10 196 A;86 197 M;165 194 B')
const smallTri=(x,y,w,h,t,s)=>g(x,y,face('0 '+h+'H'+w+'V0')+right(w,h,9)+hi('0 '+h+'L'+w+' 0')+tag('0 '+(h+14)+' '+t+';'+w+' '+(h+14)+' O;'+w+' -12 S;'+(w+14)+' '+(h/2)+' h;'+(w/2-13)+' '+(h/2)+' '+s))
add('pyrtri',pyrTwo+smallTri(249,56,65,112,'M','l')+smallTri(353,56,92,112,'A','e')+tag('281 156 r;398 156 R'))
add('pyrangles',pair(ph+cut('14 183L116 18V153')+hi('14 183L116 18M14 183L116 153')+path('49 173A37 37 0 0 0 33 152')+tag('10 196 A;165 194 B;56 151 α'),ph+cut('86 183L116 18V153')+hi('86 183L116 18M86 183L116 153')+path('102 167Q97 160 90 161')+tag('9 195 A;165 194 B;86 197 M;99 149 β')))
add('pyrnet',g(1,9,pyr()+hi('116 18L86 183')+tag('62 192 a;86 102 l'),.95)+arrow(213,105)+g(352,106,square(-33,-33,66)+['-33 -33L0 -98 33 -33','33 -33L98 0 33 33','-33 33L0 98 33 33','-33 -33L-98 0 -33 33'].map(d=>face(d,'#f1f5fa')).join('')+hi('0 -98V-33')+right(0,-33,9,1)+tag('14 -63 l;0 -18 a')))
add('pyrvolume',pair(box(14,183,144,135,60,37)+cut('14 115.5H158L218 78.5H74')+tag('90 160 B;6 87 h'),ph+cut('65 100.5H137L167 70.5H95')+tag('95 173 B;128 119 h')))
add('tetra',pair(face('19 142L126 18 213 126 146 182')+path('126 18L146 182')+dash('19 142L213 126M126 18V150L19 142')+tag('10 151 A;154 195 B;222 120 C;126 9 S;113 140 O;111 87 h'),face('28 130L106 24 211 130 106 174')+path('106 24V174')+dash('28 130H211')+line('97 169v-10l9 5')+tag('16 132 A;221 132 B;107 12 C;106 190 O;55 163 a;165 162 b;118 95 c')))
add('pyrcut',pair(ph+cut('65 100.5H137L167 70.5H95')+hi('116 18V85.5')+tag('105 62 x;9 195 A;165 195 B;224 116 C'),face('17 177L112 23 207 177')+cut('64.5 100L112 23 159.5 100')+line('112 23V177')+hi('112 23V100')+right(112,177)+tag('112 11 S;112 191 O;10 189 A;219 186 C;95 70 x;124 136 h;54 92 K;171 92 L')))
add('pyrfr',pair(face('14 183L65 100.5H137L158 183')+face('158 183L137 100.5 167 70.5 218 123',deep)+face('65 100.5H137L167 70.5H95')+dash('14 183L74 123H218M74 123L95 70.5M65 100.5L116 18 137 100.5M95 70.5L116 18 167 70.5')+hi('116 85.5V153')+tag('116 9 S;128 120 h;99 166 B₁;138 86 B₂'),face('30 178L74 100H161L205 178')+dash('74 100L117.5 23 161 100')+hi('74 100V178')+right(74,178,10,1)+tag('118 13 S;87 137 l;117 87 a;117 193 b;127 150 ~грань')))
// Circular outlines are ellipses in the oblique views. Draw the back half dashed.
const rim=(x,z,r,h)=>dash((x-r)+' '+z+'a'+r+' '+h+' 0 0 1 '+r*2+' 0')+path((x-r)+' '+z+'a'+r+' '+h+' 0 0 0 '+r*2+' 0')
const cyl=(x=115,t=43,b=166,r=76,h=23)=>path((x-r)+' '+t+'V'+b+'a'+r+' '+h+' 0 0 0 '+2*r+' 0V'+t,'none',0,'#eaf3fb')+rim(x,b,r,h)+path((x-r)+' '+t+'V'+b+'M'+(x+r)+' '+t+'V'+b)+ellipse(x,t,r,h,ice)
const con=(x=115,t=22,b=166,r=84,h=24)=>path((x-r)+' '+b+'L'+x+' '+t+' '+(x+r)+' '+b+'a'+r+' '+h+' 0 0 1 -'+2*r+' 0Z',blue,1.8,'#eaf3fb')+dash((x-r)+' '+b+'a'+r+' '+h+' 0 0 1 '+r*2+' 0')
const cAxis=dash('115 43V166')+dots('115 43;115 166')
add('cyl',pair(cyl()+cAxis+cut('115 43H191V166H115')+hi('191 43V166')+tag('101 34 O₁;101 154 O;207 43 A₁;206 170 A;155 153 R;176 100 h'),rect(35,42,158,124)+dash('114 42V166')+hi('193 42V166')+tag('114 26 O₁;114 181 O;205 30 A₁;206 181 A;76 154 R;212 107 h;154 154 R')))
add('cylnet',g(7,5,cyl(110,45,165,60,21)+ellipse(110,45,60,21,'none',gold,7)+ellipse(110,45,60,21,'none',ink,1.5)+line('110 45H170')+tag('140 35 R;185 123 h'))+arrow(194,82)+rect(237,45,216,120)+hi('237 45H453')+tag('345 27 2πR;443 105 h'))
add('cylvol',pair(cyl()+hi('39 43V166M115 43H191')+cAxis+tag('23 105 h;102 31 O;155 30 R'),ellipse(115,106,76,76,ice)+hi('39 106H191')+dots('115 106')+tag('115 122 O;78 91 R;153 91 R;115 201 d')+line('39 187V202M191 187V202M39 195H99M131 195H191')))
add('cylcut',pair(cyl()+cut('54.2 56.8H175.8V179.8H54.2')+hi('54.2 179.8H175.8')+dash('115 166V179.8')+tag('39 185 A;191 185 B;115 201 M;114 154 O;27 110 h'),ellipse(116,102,83,83,'#f0f5fb')+hi('49.6 151.8H182.4')+line('116 102V151.8H182.4Z')+right(116,151.8,11,1)+dots('116 102')+tag('38 164 A;194 164 B;116 169 M;107 90 O;101 126 d;161 115 R')))
add('cone',pair(con()+cut('115 22V166H199')+hi('115 22L199 166')+tag('115 10 S;104 156 O;211 170 A;172 90 l;151 180 R;100 95 h'),face('69 22V166H153')+hi('69 22L153 166')+right(69,166,12,1)+tag('69 10 S;57 179 O;164 178 A;127 95 l;111 181 R;54 94 h')))
add('coneaxis',pair(con()+cut('31 166L115 22 199 166')+hi('31 166H199')+dash('115 22V166')+tag('18 172 A;212 172 B;115 10 S;115 180 O'),face('31 166L115 22 199 166')+hi('31 166H199')+line('115 22V166')+right(115,166,10,1)+path('97.4 52.3A35 35 0 0 0 132.6 52.3')+tag('18 172 A;212 172 B;115 10 S;115 180 O;99 77 α;130 77 α;72 181 R;158 181 R;103 129 h;53 103 l')))
add('conenet',con(105,27,165,49,18)+ellipse(105,165,49,18,'none',gold,6)+ellipse(105,165,49,18,'none',ink,1.3)+dash('105 27V165H154')+tag('105 15 S;119 154 R;146 97 l')+arrow(178,104)+face('337 50L222.68 116A132 132 0 0 0 451.32 116')+hi('222.68 116A132 132 0 0 0 451.32 116')+path('306.69 67.5A35 35 0 0 0 367.31 67.5')+tag('337 35 S;269 70 l;404 70 l;337 105 φ;337 199 2πR'))
add('conevol',pair(con()+ellipse(115,94,42,12,sky)+dash('115 22V166H199')+hi('115 94H157')+tag('115 10 S;103 60 x;133 72 r;155 178 R'),face('31 166L115 22 199 166')+cut('73 94L115 22 157 94')+line('115 22V166')+hi('115 94H157')+tag('115 10 S;104 61 x;137 106 r;157 180 R')+dash('212 22V166M206 22H218M206 166H218')+tag('222 96 h')))
add('frcone',pair(con(115,12,164,92,25)+ellipse(115,88,46,12.5,sky)+path('69 88L115 12 161 88A46 12.5 0 0 0 69 88Z',paper,3,paper)+dash('69 88L115 12 161 88')+ellipse(115,88,46,12.5,sky)+line('115 88V164H207M115 88H161')+tag('101 126 h;137 103 r;157 177 R;43 113 l'),face('18 158L67 65H165L214 158')+hi('165 65L214 158')+line('116 65V158M165 65V158')+right(165,158,10,1)+tag('116 48 2r;102 112 h;207 104 l;116 197 2R;186 178 R − r')))

const sphere=(x=115,z=105,r=82)=>ellipse(x,z,r,r,'#eff5fb')+rim(x,z,r,r*.25)
const hemisphere=path('33 80A82 82 0 0 0 197 80Z',blue,1.8,ice)+ellipse(115,80,82,21,sky)
add('sphere',pair(sphere()+hi('115 105L180.6 55.8')+tag('105 91 O;194 47 A;143 67 R;115 202 ~сфера')+dots('115 105;180.6 55.8'),sphere()+cut('33 105A82 82 0 0 1 197 105A82 20.5 0 0 1 33 105')+line('115 105L163 79')+tag('105 91 O;174 70 P;115 202 ~шар')+dots('115 105;163 79')))
add('ballcut',pair(ellipse(115,106,82,82,'#f1f6fc')+ellipse(115,61,68,16,sky)+dash('115 61V106L183 61')+hi('115 61H183')+tag('100 118 O;104 48 H;196 54 A;101 84 d')+dots('115 106;115 61;183 61'),ellipse(115,106,82)+face('115 106V61H183.55')+hi('46.45 61H183.55')+right(115,72,11,1)+tag('104 117 O;115 46 H;197 50 A;101 86 d;154 49 ρ;164 95 R')+dots('115 106;115 61;183.55 61')))
add('tangent',pair(face('5 191L57 144H228L176 191')+sphere(110,98,70)+line('110 98V168H184')+dash('110 98L184 168')+right(110,168,10,1)+tag('96 87 O;102 183 T;195 171 P;96 138 R')+dots('110 98;110 168;184 168'),ellipse(92,95,71)+line('13 166H222')+cut('92 95V166H207')+hi('92 166H207')+right(92,166,12,1)+tag('80 86 O;93 183 T;207 182 P;79 134 R')+dots('92 95;92 166;207 166')))
add('ballarea',pair(sphere()+hi('115 105L180.6 55.8')+dots('115 105')+tag('101 94 O;139 68 R'),hemisphere+hi('115 80H197')+dots('115 80')+tag('102 71 O;151 70 R')))
add('ballvol',pair(sphere(115,106,42)+hi('115 106L148.6 80.8')+dots('115 106')+tag('122 84 R'),sphere(115,106,84)+hi('115 106L182.2 55.6')+dots('115 106')+tag('138 66 2R')))
add('ballcube',pair(square(39,30,152)+ellipse(115,106,76,76,paper)+hi('39 106H191')+dots('115 106')+tag('115 17 a;115 125 2r'),ellipse(115,106,89)+rect(42.33,54.61,145.34,102.78)+hi('42.33 157.39L187.67 54.61')+dots('115 106')+tag('115 42 a√2;217 106 a;136 113 R')))
add('ballcyl',pair(square(39,30,152)+ellipse(115,106,76,76,paper)+hi('115 30V182')+line('115 106H191')+tag('115 17 2R;153 92 R;26 108 2R')+dots('115 106'),ellipse(115,106,85)+rect(64,38,102,136)+dash('64 106H166M115 38V174')+hi('64 174L166 38')+tag('115 54 2r;154 108 h;147 91 R')+dots('115 106')))
add('ballcone',pair(face('20 174L115 25 210 174')+ellipse(115,121.9,52.1,52.1,paper)+dash('115 25V174')+hi('115 121.9L158.94 93.88')+tag('115 12 S;144 120 r;74 186 b;101 72 h;182 102 l')+dots('115 121.9'),ellipse(115,106,86)+face('46.2 157.6L115 20 183.8 157.6')+dash('115 20V157.6')+hi('115 106L183.8 157.6')+tag('115 9 S;139 137 R;151 171 b;102 127 h;165 82 l')+dots('115 106')))
add('prismcyl',pair(ellipse(115,106,85)+square(54.9,45.9,120.2)+hi('54.9 166.1L175.1 45.9')+tag('115 33 a;137 109 R')+dots('115 106'),square(54.9,45.9,120.2)+ellipse(115,106,60.1,60.1,paper)+hi('115 106H175.1')+tag('115 33 a;145 92 r')+dots('115 106')))
const inPyr=path('20.2 154.12L115 25 209.8 154.12a98 35 0 1 1 -189.6 0Z',blue,1.8,'#eaf3fb')+dash('20.2 154.12a98 35 0 0 1 189.6 0')+path('36.6 184L56.2 135 193.4 142 173.8 191Z')+path('36.6 184L115 25 173.8 191M115 25L193.4 142')+dash('115 25L56.2 135')
add('pyrcone',pair(inPyr+hi('115 25L36.6 184')+tag('115 12 S;23 186 A;59 93 e'),face('8 190L32 130 222 130 198 190')+'<g transform="matrix(1 0 -0.4 1 64 0)">'+ellipse(115,160,95,30,'#d6e8fa')+'</g>'+path('8 190L115 22 198 190M115 22L222 130')+dash('115 22L32 130M115 22V160')+line('21.5 157.25L115 22 208.5 149.91')+hi('115 22L103 190')+tag('115 10 S;103 202 M;96 104 l')))

add('scale',box(41,160,62,62,24,16)+arrow(164,103)+box(248,179,124,124,48,32)+line('310 179V55L358 23M248 117H372L420 85M272 39H396V163'),'72 177 a;310 196 2a;177 84 × 2')
add('water',pair(cyl()+path('39 107V166A76 23 0 0 0 191 166V107Z',blue,1.6,deep)+ellipse(115,107,76,23,sky)+hi('39 107V166')+tag('25 135 h;115 31 B'),path('36 47L115 184 194 47',blue,1.8,ice)+ellipse(115,47,79,20,paper)+face('75.5 115.5L115 184 154.5 115.5',deep)+ellipse(115,115.5,39.5,10,sky)+hi('115 115.5V184')+dash('115 47V115.5M208 47V184M202 47H214M202 184H214')+tag('102 143 h;220 117 H')))
add('split',pair(cube()+cut('75 179V63L135 25V141')+hi('75 63L135 25')+tag('75 46 B₁;153 44 B₂;15 122 h'),pyr()+cut('116 18L68 183 128 123')+hi('116 18L68 183')+tag('57 171 B₁;142 166 B₂;116 8 S')))
add('join',g(0,20,box(12,135,68,68,28,21,false)+face('80 135V67L108 46V114',gold))+g(110,2,box(12,135,68,68,28,21)+face('12 135V67L40 46V114',gold))+arrow(224,111)+box(274,151,140,70,31,23)+dash('344 151V81L375 58V128L344 151'),'45 173 a;153 156 a;344 171 2a;431 159 a')
const notch=face('24 176V62H93V107H138V176','#eff5fb')+face('138 176V107L165 89V44L208 15V129',deep)+face('24 62L94 15H208L165 44H120L93 62')+face('93 62L120 44V89L93 107',sky)+face('120 44H165V89H120')+face('93 107L120 89H165L138 107',gold)+dash('24 176L94 129H208M94 129V15')
add('remove',pair(notch+tag('80 192 a;116 118 b'),box(17,177,142,100,58,50)+ellipse(117,52,29,12,ink)+ellipse(117,152,29,12,'none',slate,1.35)+dash('88 52V152M146 52V152')+line('117 52H146')+tag('132 33 r;8 128 h')))
const dome=path('44 168V87A71 71 0 0 1 186 87V168A71 19 0 0 1 44 168Z',blue,1.8,ice)+rim(115,87,71,19)+dash('44 168A71 19 0 0 1 186 168')
add('dome',pair(dome+hi('44 87V168')+tag('29 128 h'),path('44 168V87A71 71 0 0 1 186 87V168Z',blue,1.8,ice)+dash('44 87H186')+hi('115 87V16M44 87V168')+tag('128 52 R;28 128 h;115 185 2R')+dots('115 87')))


// In plan the hexagon has circumradius 83. Its projected bases have radii 93 and 33.
const hexPrism=face('22 58L68.5 86.58H161.5L208 58V152L161.5 180.58H68.5L22 152','#eef4fb')+
 face('22 58L68.5 29.42H161.5L208 58 161.5 86.58H68.5')+
 path('68.5 86.58V180.58M161.5 86.58V180.58')+
 dash('22 152L68.5 123.42H161.5L208 152M68.5 123.42V29.42M161.5 123.42V29.42')+
 cut('22 58H208V152H22')+hi('22 152H208')+tag('11 164 A;220 164 D;115 194 a')
const hexBase=face('32 106L73.5 34.12H156.5L198 106 156.5 177.88H73.5')+
 line('73.5 34.12L156.5 177.88M156.5 34.12L73.5 177.88')+dash('32 106L156.5 34.12')+
 hi('32 106H198')+dots('115 106')+tag('19 106 A;66 20 B;164 20 C;212 106 D;115 122 O;115 192 a')
add('hex',pair(hexPrism,hexBase))
add('pyrdiag',pair(pyr()+cut('14 183L116 18 218 123')+hi('14 183L218 123')+line('116 18V153')+dots('116 153')+tag('10 196 A;165 194 B;224 116 C;116 8 S;115 168 O'),face('17 177L112 23 207 177',deep)+hi('17 177H207')+line('112 23V177')+right(112,177,12,1)+tag('112 11 S;112 193 O;10 189 A;220 189 C;99 108 h;66 110 e;161 110 e'))+arrow(222,97))

