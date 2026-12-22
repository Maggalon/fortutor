import fs from 'node:fs'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import katex from 'katex'
import {figures} from './figures-01.mjs'
const local = name=>new URL(name,import.meta.url)
const mathCSS=pathToFileURL(createRequire(import.meta.url).resolve('katex/dist/katex.min.css'))
const out=local('../../../tmp/pdfs/math-01/')
fs.mkdirSync(out,{recursive:true})
const names=['','', 'Задача выпуска','Доли','Часть и целое','Сокращение дробей','Сложение и вычитание','Умножение дробей','Смешанные числа','Деление дробей','Порядок действий','Отношение','Уравнения','Пропорция','Проценты','Часть и целое','Изменение цены','Задача выпуска','Углубление','Практика','Ответы']
function paragraph(p){
 if(p.startsWith('<!-- fig:')){
   const id=p.slice(9,-4)
   if(!figures[id])throw Error(id)
   return figures[id]
 }
 if(p.startsWith('<!-- art:')){
   const i=Number(p[9])
   return '<div class="sketch" style="background-image:url('+local('goose-spots.png')+');background-position:'+i%3*50+'% '+Math.floor(i/3)*100+'%"></div>'
 }
 if(p==='<!-- deep -->')return ''
 if(p.startsWith('### '))return '<h2>'+p.slice(4)+'</h2>'
 if(p.startsWith('> '))return '<aside>'+p.slice(2)+'</aside>'
 if(p.startsWith('* '))return '<div class="foot">'+p+'</div>'
 if(p.startsWith('$$'))return p
 if(/^\d\. /.test(p))return '<p class="task"><b>0'+p[0]+'</b>'+p.slice(3)+'</p>'
 return '<p>'+p+'</p>'
}
function format(s){
 return s.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/(^|\s)([ВвКкСсУуИиАаОо]|[Нн]а|[Зз]а|[Ии]з|[Оо]т|[Нн]о|[Пп]о|[Дд]о|[Вв]о) (?=[А-Яа-яЁё0-9])/g,'$1$2 ').replace(/(\d) (%|см|мл|км|рублей|г\b)/g,'$1 $2').replace(/([$]{1,2})([^$]+?)\1/g,(_,sep,tex)=>katex.renderToString(tex,{strict:'error',displayMode:sep.length===2,output:'html'}))
}
function build(key){
 const title='После · Математика 01 · '+(key?'Ключи':'Арифметика, дроби, пропорции, проценты')
 const sections=fs.readFileSync(local('../math/01-01'+(key?'-keys':'')+'.md'),'utf8').replaceAll('\r','').trim().split(/^## /m)
 const intro=sections.shift()
 const head=label=>'<header><span class="logo">После</span><small>'+label+' <span class="issue">01</span></small></header>'
 let body=key?'':'<section class="cover">'+head('Математика')+'<h1>'+intro.split('\n')[0].slice(2).replace('дроби, ','дроби,<br>')+'</h1><img src="'+local('goose.png')+'"></section>'
 for(let [i,s] of sections.entries()){
  const page=i+(key?1:2)
  const [h,...rest]=s.trim().split('\n\n')
  body+='<section class="'+(key?'key':'p'+page)+'">'+head(key?'Преподавателю':page===18?'Углубление':'Математика')+'<main><h1>'+h+'</h1>'+format(rest.map(paragraph).join(''))+'</main><footer>'+(key?'Ключи · 01.01':'01.01　/　'+names[page])+'<span>'+String(page).padStart(2,'0')+'</span></footer></section>'
 }
 const html='<!doctype html><html lang="ru"><meta charset="utf-8"><title>'+title+'</title>'+[mathCSS,local('posle.css'),local('math-01.css')].map(f=>'<link rel="stylesheet" href="'+f+'">').join('')+'<body>'+body+'</body></html>'
 fs.writeFileSync(new URL(key?'keys.html':'student.html',out),html)
}
build(false)
if(process.argv.includes('--keys'))build(true)

