const fs=require('node:fs'),path=require('node:path'),{pathToFileURL:url}=require('node:url')
const katex=require('katex'),fig=require('./fig.cjs')
const {chromium}=require(process.env.PLAYWRIGHT_DIR||process.env.USERPROFILE+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const root=path.resolve(__dirname,'../../../..')
const tmp=path.join(root,'tmp/pdfs/planimetry')
fs.mkdirSync(tmp,{recursive:true})
const htmlFile=path.join(tmp,'book.html')
const chapters=['Углы и прямые','Треугольники','Подобие и вычисления','Многоугольники','Площади','Окружность','Окружности и многоугольники','Круг и его части']
const starts=[4,11,19,27,33,41,50,57]
const num=n=>String(n).padStart(2,'0')
const head=t=>'<header><a href="#p2" class="logo">После</a><small>'+t+' <span class="issue">01</span></small></header>'
const fmt=s=>s.replace(/\*([^*]+)\*/g,'<mark>$1</mark>').replace(/(\${1,2})([^$]+?)\1/g,(_,sep,m)=>katex.renderToString(m,{output:'html',displayMode:sep==='$$',strict:false})).replace(/(^|[ >])([всикауоВСКИАОУ]|из|от|на|по|за|до|со|во|не|к|Из|От|На|По|За|До|Со|Во|Не) (?=[А-Яа-яёЁ0-9<])/g,'$1$2 ')
const content=fs.readFileSync(path.join(__dirname,'text.md'),'utf8').replace(/\r/g,'').trim().split(/^# /m).slice(1).map(s=>s.trim().split('\n').filter(Boolean))
const page=(n,t,b,h)=>'<section id="p'+n+'">'+head(h)+'<main><h1>'+t+'</h1>'+b+'</main><footer><a href="#p'+(n<starts[3]?2:3)+'">Планиметрия　 /　 Содержание</a><span>'+num(n)+'</span></footer></section>'
let html='<!doctype html><html lang="ru"><meta charset="utf-8"><title>Планиметрия · Профильный ЕГЭ · После</title>'+[require.resolve('katex/dist/katex.min.css'),'../posle.css','../math-01.css','book.css'].map(f=>'<link rel="stylesheet" href="'+url(path.resolve(__dirname,f))+'">').join('')+'<body><section class="cover">'+head('Математика')+'<h1>Планиметрия</h1><div>Геометрия   /   Профильный ЕГЭ   /   Часть 1</div>'+fig.cover+'</section>'
let pages='',toc=['','']
for(let [i,[title,...lines]] of content.entries()){
 const n=i+4,c=starts.findLastIndex(x=>x<=n),side=n<starts[3]?0:1
 let body=lines.map(l=>{
 if(l.startsWith('<'))return fmt(l)
 if(l[0]==='@'){
 const [id,...cap]=l.slice(1).split(' ')
 if(!fig[id])throw Error('Missing '+id)
 if(id==='intersect')return '<figure class="intersection">'+fig[id]+'</figure>'
 return '<figure>'+fig[id]+'<figcaption>'+fmt(cap.join(' '))+'</figcaption></figure>'
 }
 if(l[0]==='>')return '<aside>'+fmt(l.slice(1))+'</aside>'
 if(l[0]==='+')return '<h2>'+fmt(l.slice(1))+'</h2>'
 return l.startsWith('$$')?fmt(l):'<p>'+fmt(l)+'</p>'
 }).join('')
 pages+=page(n,title,body,chapters[c])
 if(starts[c]===n)toc[side]+=(n===starts[0]||n===starts[3]?'':'</nav>')+'<h2>'+num(c+1)+'　'+chapters[c]+'</h2><nav>'
 toc[side]+='<a href="#p'+n+'"><b>'+num(n)+'</b>'+title.replace('Взаимное положение окружностей','Две окружности').replace('Два радиуса в одном треугольнике','Два радиуса треугольника').replace('Углы между хордами и секущими','Хорды и секущие').replace('Угол между касательной и хордой','Касательная и хорда').replace('Угол, опирающийся на диаметр','Угол и диаметр')+'</a>'
}
html+=page(2,'Содержание',toc[0]+'</nav><aside><a href="#p3">Многоугольники, площади и окружность　→　03</a></aside>','Планиметрия')
html+=page(3,'Содержание',toc[1]+'</nav><aside><a href="#p2">←　02　Углы, треугольники и подобие</a></aside>','Планиметрия')+pages+'</body></html>'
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
 if(spare()>86&&m.querySelector('figure')){
 let x=Math.min(spare()-70,85)
 m.querySelector('figure').style.marginBlock=(14+x/3)+'px'
 m.querySelector('svg').style.height=(180+x/4)+'px'
 }
 let wide=[...m.querySelectorAll('p,.katex-display,aside,h1,nav')].filter(e=>e.scrollWidth>e.clientWidth+2)
 if(wide.length||spare()<12||spare()>120||m.style.getPropertyValue('--s'))rows.push([n,Math.round(spare()),wide.map(e=>e.innerText.slice(0,20))])
 }
 return rows
 }))
 await tab.pdf({path:path.join(root,'output/pdf/posle-planimetry.pdf'),printBackground:true,preferCSSPageSize:true,outline:true,tagged:true})
 }finally{await browser.close()}
})()


