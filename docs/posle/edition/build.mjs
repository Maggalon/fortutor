import fs from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import katex from 'katex';
const local = name => new URL(name,import.meta.url);
const mathCSS=pathToFileURL(createRequire(import.meta.url).resolve('katex/dist/katex.min.css'));
function plot(wave){
 const X=x=>wave?34+115*x:190+62*x;
 const Y=y=>wave?97-33*y:172-62*y;
 let svg='<svg viewBox="0 0 460 '+(wave?195:251)+'" role="img" aria-label="'+(wave?'Колебания с периодом 2 с':'Парабола и касательная в точке A')+'">';
 const line=(x,y,u,v,s='var(--sky)',w=.6)=>svg+='<path d="M'+[x,y]+' L'+[u,v]+'" stroke="'+s+'" stroke-width="'+w+'"/>';
 const text=(x,y,t)=>svg+='<text x="'+x+'" y="'+y+'">'+t+'</text>';
 const ink='var(--ink)',blue='var(--blue)';
 const end=wave?3.5:2, start=wave?0:-2, step=wave?.5:1;
 for(let x=start;x<=end;x+=step){
  line(X(x),Y(wave?2:2.5),X(x),Y(wave?-2:-1));
  if(!wave||Number.isInteger(x)) text(X(x)-12,Y(0)+18,x);
 }
 for(let y=wave?-2:-1;y<=2;y++){
  line(X(start),Y(y),X(end),Y(y));
  if(y) text(X(0)-24,Y(y)+4,y);
 }
 const right=X(end)+16;
 line(X(start)-8,Y(0),right,Y(0),ink,1.3);
 line(X(0),Y(wave?-2:-1)+9,X(0),10,ink,1.3);
 for(let d of [-1,1]){
  line(right-6,Y(0)+d*3,right,Y(0),ink,1.3);
  line(X(0)+d*3,16,X(0),10,ink,1.3)
 }
 text(X(0)+9,16,wave?'x, см':'y');text(right-22,Y(0)-9,wave?'t, с':'x');
 let pts=[];
 if(wave){
  for(let i=0;i<=350;i++)pts.push([X(i/100),Y(2*Math.sin(Math.PI*i/100))]);
 }else{
  for(let i=-155;i<=155;i++)pts.push([X(i/100),Y((i/100)**2)]);
  line(X(-.1),Y(-1.2),X(1.75),Y(2.5),ink,2);
  text(306,63,'y = 2x − 1');text(39,44,'y = x²');
 }
 svg+='<polyline points="'+pts.join(' ')+'" fill="none" stroke="'+blue+'" stroke-width="3"/>';
 for(const x of wave?[0,1,2]:[1]){
  let y=Y(wave?0:1);
  svg+='<circle cx="'+X(x)+'" cy="'+y+'" r="4" fill="'+ink+'"/>';
  text(X(x)+(wave?(x===1?10:-17):10),y-(wave?11:-6),wave?'ABC'[x]:'A (1, 1)');
 }
 return svg+'</svg>';
}
let n=0;
const content=fs.readFileSync(local('standard.html'),'utf8')
.replace('{{parabola}}',plot(false)).replace('{{wave}}',plot(true))
.replace(/([$]{1,2})([^$]+?)\1/g,(_,sep,tex)=>katex.renderToString(tex,{displayMode:sep.length===2,output:'html'}))
.replace(/<section([^>]*)>([\s\S]*?)<\/section>/g,(_,attrs,body)=>{
 const label=attrs.match(/data-label="([^"]+)"/)?.[1]??'Стандарт';
 const topic=attrs.match(/data-topic="([^"]+)"/)?.[1]??'Издательский стандарт';
 const header='<header><span class="logo">После</span><small>'+label+' <span class="issue">01</span></small></header>';
 const footer=++n===1?'':'<footer>'+topic+'<span>'+String(n).padStart(2,'0')+'</span></footer>';
 return '<section'+attrs+'>'+header+body+footer+'</section>';
});
const html='<!doctype html><html lang="ru"><meta charset="utf-8"><title>После · Издательский стандарт 01</title><link rel="stylesheet" href="'+mathCSS+'"><link rel="stylesheet" href="'+local('posle.css')+'"><body>'+content.replace('src="runner.png"','src="'+local('runner.png')+'"')+'</body></html>';
const dir=local('../../../tmp/pdfs/style/');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(new URL('standard.html',dir),html);

