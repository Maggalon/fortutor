const blue='#183bbc', sky='#b9d7f2', yellow='#ffe968', paper='#faf9f5', ink='#18213d'
const row=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const svg=(h,body)=>'<svg viewBox="0 0 460 '+h+'" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>'
const box=(x,y,w,h,c=blue,r=0,s=blue)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+s+'"/>'
const line=(x,y,X,Y,c=blue,w=1)=>'<path d="M'+x+' '+y+' L'+X+' '+Y+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>'
const label=(x,y,t,c=ink)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" style="fill:'+c+'">'+t+'</text>'
const disk=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+blue+'" />'
const bar=(y,n=8,w=400,h=29,count=3)=>row(n,i=>box(30+i*w/n,y,w/n,h,i<count?blue:paper,0,i<count?sky:blue))
const brace=(x,y,w,t)=>line(x,y,x+w,y)+line(x,y-4,x,y+4)+line(x+w,y-4,x+w,y+4)+label(x+w/2,y+18,t)
const bus=(n)=>svg(80,row(12,i=>{
 const x=27+i*36.8,c=i<3?blue:i<3+n?yellow:paper
 return box(x-14,6,28,30,c,6)+box(x-15,30,30,8,c,3)+line(x-10,38,x-10,43)+line(x+10,38,x+10,43)
})+brace(12,53,103,'вышли 3')+brace(123,53,n*36.8-7,'вышли '+n)+brace(123+n*36.8,53,(9-n)*36.8-7,'осталось '+(9-n)))
function scales(x,n){
 const y=43
 return '<g transform="translate('+x+' 0)">'+line(28,y,178,y,blue,3)+line(103,21,103,84,blue,4)+disk(103,y,6,yellow)+box(81,84,44,4)+
 [28,178].map(a=>line(a,y,a-26,74)+line(a,y,a+26,74)+box(a-27,74,54,4)).join('')+
 row(n,i=>'<g transform="translate('+(28+(i-(n-1)/2)*17)+' 63) rotate(25)">'+box(-2,-3,4,14)+disk(0,-6,6,sky)+'</g>')+
 box(158,51,40,22,yellow,4)+label(178,67,300*n)+label(103,107,n===2?'2 микрофона = 600 г':'1 микрофон = 300 г')+'</g>'
}
const seats=(count,y)=>row(8,i=>box(24+52*i,y,46,27,i<3?blue:i<count?yellow:paper,3))
export const figures={
 scarf:svg(70,bar(8)+brace(30,46,150,'3 готовы')+brace(180,46,250,'5 осталось')),
 length:svg(101,bar(34)+row(8,i=>label(55+i*50,53,'5',i<3?paper:ink))+label(230,19,'40 см')+brace(30,75,150,'15 см')),
 reduce:svg(90,bar(5,40,400,19,15)+row(40,i=>line(30+10*i,5,30+10*i,24,i<15?sky:blue))+bar(34)+brace(30,69,150,'15 см = 3 полосы')),
 bus1:bus(4),bus2:bus(3),
 half:svg(84,row(3,i=>{
 let x=98+i*132
 return disk(x,31,28,i===2?paper:yellow)+'<path d="M'+x+' 3 a28 28 0 0 0 0 56Z" fill="#ffce55" stroke="'+blue+'"/>'+line(x,3,x,59)+label(x,78,i===2?'половина':'целый')
 })+label(164,38,'+')+label(296,38,'+')),
 drink:svg(102,bar(8,6,396,28,5)+brace(30,44,132,'1 порция')+brace(162,44,132,'1 порция')+brace(294,44,66,'½')+label(227,92,'Каждая клетка — одна шестая литра')),
 cheese:svg(76,bar(8,8,400,33,4)+box(230,8,50,33,yellow)+box(280,8,50,33,yellow)+brace(30,51,200,'половина')+brace(230,51,100,'четверть')),
 recipe:svg(76,row(5,i=>box(65+i*69,6,48,38,i<2?yellow:sky,4))+brace(65,49,117,'сироп')+brace(203,49,186,'вода')),
 scales:svg(115,scales(2,2)+scales(251,1)+label(229,53,'÷ 2')),
 percent:svg(99,[75,70].map((n,j)=>'<g transform="translate('+(45+214*j)+' 3)">'+row(100,i=>box(i%10*8,Math.floor(i/10)*9,6.8,7.8,i<n?blue:paper,0,i<n?blue:sky))+label(127,41,j?'14 из 20':'9 из 12')+label(127,62,n+' %')+'</g>').join('')),
 sock:svg(76,bar(7,4,400,36,1)+row(4,i=>label(80+100*i,30,'200',i?ink:paper))+brace(30,52,100,'скидка')+brace(130,52,300,'к оплате')),
 price:svg(94,[800,600,750].map((n,i)=>label(45,19+i*32,['Вчера','Утром','Вечером'][i])+box(92,4+i*32,n*.35,19,[sky,blue,yellow][i])+label(412,19+i*32,n+' руб.')).join('')),
 table:svg(124,row(4,i=>line(4,28+i*30,456,28+i*30,sky)+label(74,19+i*30,['Время','В начале','Утром','Вечером'][i])+label(238,19+i*30,['Продано','0','',''][i])+label(386,19+i*30,['Свободно','240','',''][i]))),
 hall:svg(70,seats(4,5)+brace(24,44,150,'90 утром')+brace(180,44,46,'+30')+brace(232,44,202,'120 свободно')),
 hall2:svg(112,seats(3,4)+brace(180,39,254,'5 долей свободны')+seats(4,76))
}

