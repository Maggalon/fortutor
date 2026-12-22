const fs=require('fs'),{pathToFileURL:url}=require('url'),path=require('path'),katex=require('katex')
const {chromium}=require(process.env.USERPROFILE+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const dir=path.resolve('docs/posle/edition'),output=path.resolve('output/pdf/posle-geometry-ege.pdf')
process.chdir(__dirname)
const figs=require('./fig.cjs')
const fmt=s=>s.replace(/\*([^*]+)\*/g,'<mark>$1</mark>').replace(/(\${1,2})([^$]+?)\1/g,(_,sep,m)=>katex.renderToString(m,{output:'html',displayMode:sep==='$$',strict:false}))
let src=fs.readFileSync('book.txt','utf8').replace(/\r/g,'').trim().split(/^# /m).slice(1).map(s=>s.trim().split('\n').filter(Boolean))
let head=t=>'<header><a href="#p2" class="logo">После</a><small>'+t+' <span class="issue">ЕГЭ</span></small></header>'
let html='<!doctype html><html lang="ru"><meta charset="utf-8"><title>Геометрия · Профильный ЕГЭ · После</title>'+[require.resolve('katex/dist/katex.min.css'),dir+'/posle.css',dir+'/math-01.css',path.resolve('geo.css')].map(f=>'<link rel="stylesheet" href="'+url(f)+'">').join('')+'<body><section class="cover">'+head('Математика')+'<h1>Геометрия</h1><div>Профильный уровень  ·  Часть 1  ·  Задания 1–3</div><img src="cover.png"></section>'
let page=(n,title,body,sub)=>'<section id="p'+n+'">'+head(sub)+'<main><h1>'+title+'</h1>'+body+'</main><footer><a href="#p2">Геометрия　 /　 Содержание</a><span>'+String(n).padStart(2,0)+'</span></footer></section>'
let toc='',pages=''
for(let [i,[title,...lines]] of src.entries()){
 let n=i+3,sub=n<21?'01　Планиметрия':n<26?'02　Векторы':n<39?'03　Стереометрия':'Самопроверка'
 let body=lines.map(l=>l[0]==='@'?'<figure>'+figs[n<19?n:n<21?n+21:n<25?n-2:n===25?42:n<38?n-3:43]+'<figcaption>'+fmt(l.slice(1))+'</figcaption></figure>':l[0]==='>'?'<aside>'+fmt(l.slice(1))+'</aside>':l[0]==='+'?'<h2>'+fmt(l.slice(1))+'</h2>':l.startsWith('$$')?fmt(l):'<p>'+fmt(l)+'</p>').join('')
 if(body.includes('undefined'))throw Error(n)
 pages+=page(n,title,body,sub)
 if([3,21,26,39].includes(n))toc+='<h2>'+sub+'</h2>'
 toc+='<a href="#p'+n+'"><b>'+String(n).padStart(2,0)+'</b>'+title+'</a>'
 if(n===20)toc+='</div><div>'
}
html+=page(2,'Содержание','<nav><div>'+toc+'</div></nav><aside>Выберите тему для перехода. Чтобы вернуться, нажмите на «После» вверху страницы. На чертежах пунктиром показаны вспомогательные линии и невидимые рёбра.</aside>','Профильный уровень')+pages+'</body></html>'
fs.writeFileSync('geo.html',html)
;(async()=>{
let browser=await chromium.launch({executablePath:process.env.USERPROFILE+'/.cache/puppeteer/chrome-headless-shell/win64-146.0.7680.153/chrome-headless-shell-win64/chrome-headless-shell.exe',headless:true})
try{
let tab=await browser.newPage()
await tab.emulateMedia({media:'print'})
await tab.goto(url(path.resolve('geo.html')).href)
await tab.evaluate(()=>document.fonts.ready)
console.log(await tab.evaluate(()=>{
const box=e=>e.getBoundingClientRect()
let stats=[]
for(let m of document.querySelectorAll('main')){
let spare=()=>box(m.nextElementSibling).top-box(m).bottom
let n=m.parentElement.id
for(let j=1;spare()<14 && j<=10;j++)m.style.setProperty('--s',1-j*.019)
if(spare()>44&&m.querySelector('figure')){
 let x=Math.min(spare()-32,65)
 m.querySelector('figure').style.marginBlock=(14+x/4)+'px'
 m.querySelector('svg').style.height=(180+x/2)+'px'
}
let wide=[...m.querySelectorAll('p,.katex-display,aside,h1,nav')].filter(e=>e.scrollWidth>e.clientWidth+2)
stats.push(n+' '+Math.round(spare())+' '+(m.style.getPropertyValue('--s')||'')+wide.map(e=>e.innerText.slice(0,30)).join())
}
return stats
}))
await tab.pdf({path:output,printBackground:true,preferCSSPageSize:true,outline:true,tagged:true})
}finally{await browser.close()}
})()
