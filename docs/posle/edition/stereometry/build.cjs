const fs=require('node:fs'),path=require('node:path'),{pathToFileURL:url}=require('node:url')
const katex=require('katex'),fig=require('./fig.cjs')
const {chromium}=require(process.env.PLAYWRIGHT_DIR||process.env.USERPROFILE+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const root=path.resolve(__dirname,'../../../..')
const tmp=path.join(root,'tmp/pdfs/stereometry')
fs.mkdirSync(tmp,{recursive:true})
const htmlFile=path.join(tmp,'book.html')
const chapters=['Прямые и плоскости','Многогранники','Призма и куб','Пирамида','Цилиндр','Конус','Шар и сфера','Вписанные тела','Объёмы и площади']
const starts=[4,12,17,26,36,40,45,50,55]
const num=n=>String(n).padStart(2,'0')
const head=t=>'<header><a href="#p2" class="logo">После</a><small>'+t+' <span class="issue">02</span></small></header>'
const fmt=s=>s.replace(/\*([^*]+)\*/g,'<mark>$1</mark>').replace(/(\${1,2})([^$]+?)\1/g,(_,sep,m)=>katex.renderToString(m,{output:'html',displayMode:sep==='$$',strict:false})).replace(/(^|[ >])([всикауоВСКИАОУ]|из|от|на|по|за|до|со|во|не|к|Из|От|На|По|За|До|Со|Во|Не) (?=[А-Яа-яёЁ0-9<])/g,'$1$2 ')
const content=fs.readFileSync(path.join(__dirname,'text.md'),'utf8').replace(/\r/g,'').trim().split(/^# /m).slice(1).map(s=>s.trim().split('\n').filter(Boolean))
const page=(n,t,b,h)=>'<section id="p'+n+'">'+head(h)+'<main><h1>'+t+'</h1>'+b+'</main><footer><a href="#p'+(n<starts[4]?2:3)+'">Стереометрия　 /　 Содержание</a><span>'+num(n)+'</span></footer></section>'
let html='<!doctype html><html lang="ru"><meta charset="utf-8"><title>Стереометрия · Профильный ЕГЭ · После</title>'+[require.resolve('katex/dist/katex.min.css'),'../posle.css','../math-01.css','book.css'].map(f=>'<link rel="stylesheet" href="'+url(path.resolve(__dirname,f))+'">').join('')+'<body><section class="cover">'+head('Математика')+'<h1>Стереометрия</h1><div>Геометрия   /   Профильный ЕГЭ   /   Часть 1</div>'+fig.cover+'</section>'
let pages='',toc=['','']
for(let [i,[title,...lines]] of content.entries()){
 const n=i+4,c=starts.findLastIndex(x=>x<=n),side=n<starts[4]?0:1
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
 if(starts[c]===n)toc[side]+=(n===starts[0]||n===starts[4]?'':'</nav>')+'<h2>'+num(c+1)+'　'+chapters[c]+'</h2><nav>'
 toc[side]+='<a href="#p'+n+'"><b>'+num(n)+'</b>'+title+'</a>'
}
html+=page(2,'Содержание',toc[0]+'</nav><aside><a href="#p3">Тела вращения, объёмы и площади　→　03</a></aside>','Стереометрия')
html+=page(3,'Содержание',toc[1]+'</nav><aside><a href="#p2">←　02　Прямые, плоскости и многогранники</a></aside>','Стереометрия')+pages+'</body></html>'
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
 m.querySelector('svg').style.height=(212+x/2)+'px'
 }
 let wide=[...m.querySelectorAll('p,.katex-display,figcaption,h1,nav')].filter(e=>e.scrollWidth>e.clientWidth+2)
 if(wide.length||spare()<12||spare()>94||m.style.getPropertyValue('--s'))rows.push([n,Math.round(spare()),wide.map(e=>e.innerText.slice(0,20))])
 }
 return rows
 }))
 await tab.pdf({path:path.join(root,'output/pdf/posle-stereometry.pdf'),printBackground:true,preferCSSPageSize:true,outline:true,tagged:true})
 }finally{await browser.close()}
})()


