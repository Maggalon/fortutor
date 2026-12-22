const fs=require('node:fs'),path=require('node:path'),{pathToFileURL:url}=require('node:url')
const katex=require('katex'),fig=require('./fig.cjs')
const {chromium}=require(process.env.PLAYWRIGHT_DIR||process.env.USERPROFILE+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const root=path.resolve(__dirname,'../../../..')
const tmp=path.join(root,'tmp/pdfs/vectors')
fs.mkdirSync(tmp,{recursive:true})
const htmlFile=path.join(tmp,'book.html')
const chapters=['Что такое вектор','Действия с векторами','Координаты на плоскости','Скалярное произведение']
const starts=[3,7,13,20]
const num=n=>String(n).padStart(2,'0')
const head=t=>'<header><a href="#p2" class="logo">После</a><small>'+t+' <span class="issue">03</span></small></header>'
const fmt=s=>s.replace(/\*([^*]+)\*/g,'<mark>$1</mark>').replace(/(\${1,2})([^$]+?)\1/g,(_,sep,m)=>katex.renderToString(m,{output:'html',displayMode:sep==='$$',strict:false,macros:{'\\V':'\\overrightarrow{#1}'}})).replace(/(^|[ >])([всикауоВСКИАОУ]|из|от|на|по|за|до|со|во|не|к|Из|От|На|По|За|До|Со|Во|Не) (?=[А-Яа-яёЁ0-9<])/g,'$1$2 ')
const content=fs.readFileSync(path.join(__dirname,'text.md'),'utf8').replace(/\r/g,'').trim().split(/^# /m).slice(1).map(s=>s.trim().split('\n').filter(Boolean))
const page=(n,t,b,h)=>'<section id="p'+n+'">'+head(h)+'<main><h1>'+t+'</h1>'+b+'</main><footer><a href="#p2">Векторы　 /　 Содержание</a><span>'+num(n)+'</span></footer></section>'
let html='<!doctype html><html lang="ru"><meta charset="utf-8"><title>Векторы · Профильный ЕГЭ · После</title>'+[require.resolve('katex/dist/katex.min.css'),'../posle.css','../math-01.css','book.css'].map(f=>'<link rel="stylesheet" href="'+url(path.resolve(__dirname,f))+'">').join('')+'<body><section class="cover">'+head('Математика')+'<h1>Векторы</h1><div>Геометрия   /   Профильный ЕГЭ   /   Часть 1</div>'+fig.cover+'</section>'
let pages='',toc=''
for(let [i,[title,...lines]] of content.entries()){
 const n=i+starts[0],c=starts.findLastIndex(x=>x<=n)
 let body=lines.map(l=>{
 if(l.startsWith('<'))return fmt(l)
 if(l[0]==='@'){
 const [id,...cap]=l.slice(1).split(' ')
 if(!fig[id])throw Error('Missing '+id)
 return '<figure>'+fig[id]+'<figcaption>'+fmt(cap.join(' '))+'</figcaption></figure>'
 }
 if(l[0]==='>')return '<aside>'+fmt(l.slice(1))+'</aside>'
 if(l[0]==='+')return '<h2>'+fmt(l.slice(1))+'</h2>'
 return l.startsWith('$$')?fmt(l):'<p>'+fmt(l)+'</p>'
 }).join('')
 pages+=page(n,title,body,chapters[c])
 if(starts[c]===n)toc+=(n===starts[0]?'':'</nav>')+'<h2>'+num(c+1)+'　'+chapters[c]+'</h2><nav>'
 toc+='<a href="#p'+n+'"><b>'+num(n)+'</b>'+title+'</a>'
}
html+=page(2,'Содержание',toc+'</nav>','Векторы')+pages+'</body></html>'
fs.writeFileSync(htmlFile,html)
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||process.env.USERPROFILE+'/.cache/puppeteer/chrome-headless-shell/win64-146.0.7680.153/chrome-headless-shell-win64/chrome-headless-shell.exe',headless:true})
 try{
 const tab=await browser.newPage()
 await tab.emulateMedia({media:'print'})
 await tab.goto(url(htmlFile).href)
 await tab.evaluate(()=>document.fonts.ready)
 console.log(await tab.evaluate(()=>{
 let rows=[]
 const box=e=>e.getBoundingClientRect()
 for(let m of document.querySelectorAll('main')){
 let spare=()=>box(m.nextElementSibling).top-box(m).bottom
 let n=m.parentElement.id
 for(let j=1;spare()<18&&j<=4;j++)m.style.setProperty('--s',1-j*.016)
 if(spare()>65&&m.querySelector('figure')){
 let x=Math.min(spare()-44,80)
 m.querySelector('figure').style.marginBlock=(13+x/4)+'px'
 m.querySelector('figure>svg').style.height=(212+x/2)+'px'
 }
 let wide=[...m.querySelectorAll('p,.katex-display,figcaption,h1,nav')].filter(e=>e.scrollWidth>e.clientWidth+2)
 if(wide.length||spare()<12||spare()>94||m.style.getPropertyValue('--s'))rows.push([n,Math.round(spare()),wide.map(e=>e.innerText.slice(0,20))])
 }
 return rows
 }))
 await tab.pdf({path:path.join(root,'output/pdf/posle-vectors.pdf'),printBackground:true,preferCSSPageSize:true,outline:true,tagged:true})
 }finally{await browser.close()}
})()


