(function(CX){
'use strict';
const $=id=>document.getElementById(id), root=$('reader'), canvas=$('rd-canvas'), ctx=canvas.getContext('2d');
const clamp=CX.clamp, W=14580,H=1500, imgCache=new Map(), pointers=new Map();
let pages=[],index=0,page,frame,marks,hint,choice=-1,selected=-1,view=null,fit=1,preview,tiles,raf,drag,mini;
const frameFor=key=>CX.content.frames[key];
function source(url){
 if(!imgCache.has(url)){
  const img=new Image();img.onload=schedule;img.src=url;imgCache.set(url,img);
 }
 return imgCache.get(url);
}
function schedule(){if(!root.hidden&&!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})}
function reset(){
 if(!page||root.hidden||!canvas.clientWidth||!canvas.clientHeight)return;
 const [x,y,r,b]=frameFor(frame);
 const cropHeight=Math.max(98,Math.round(1500*canvas.clientWidth/(r-x)));
 root.style.setProperty('--framed-height',cropHeight+'px');
 fit=Math.min(canvas.clientWidth/(r-x),canvas.clientHeight/(b-y));
 view={x:(x+r)/2,y:(y+b)/2,k:fit};draw();
}
function draw(){
 if(!view||root.hidden)return;
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const d=Math.min(devicePixelRatio||1,3,Math.sqrt(5000000/(w*h)));
 const pw=Math.round(w*d),ph=Math.round(h*d);
 if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
 ctx.setTransform(pw/w,0,0,ph/h,0,0);
 ctx.fillStyle='#e8d7b8';ctx.fillRect(0,0,w,h);
 const k=view.k,hw=w/(2*k),hh=h/(2*k);
 const title=frame==='name'||frame==='seal';
 const left=title?14600:0,right=title?21735:W;
 view.x=2*hw>right-left?(right+left)/2:clamp(view.x,left+hw,right-hw);
 view.y=hh>H/2?H/2:clamp(view.y,hh,H-hh);
 const x=w/2-view.x*k,y=h/2-view.y*k;
 ctx.save();ctx.beginPath();ctx.rect(x+left*k,y,(right-left)*k,H*k);ctx.clip();
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 if(preview.naturalWidth)ctx.drawImage(preview,x,y,21735*k,H*k);
 for(const tile of tiles){
   if(tile.x>view.x+hw||tile.x+tile.w<view.x-hw)continue;
   const img=source(tile.src);
   if(img.naturalWidth){
     const a=Math.round((x+tile.x*k)*d)/d,b=Math.round((x+(tile.x+tile.w)*k)*d)/d;
     ctx.drawImage(img,a,y,b-a,H*k);
   }
 }
 ctx.restore();
 if(hint&&!root.classList.contains('clean'))marks.forEach(([cx,cy,rx,ry],i)=>{
   if(choice>=0&&i!==choice)return;
   ctx.beginPath();ctx.ellipse(x+cx*k,y+cy*k,rx*k,ry*k,0,0,Math.PI*2);
   ctx.strokeStyle='#fff3cf';ctx.lineWidth=2.75;ctx.stroke();
   ctx.strokeStyle='#a42d1b';ctx.lineWidth=1.25;ctx.stroke();
 });
 const vp=$('rd-vp');vp.hidden=title;
 const aa=clamp((view.x-hw)/W,0,1),bb=clamp((view.x+hw)/W,0,1);
 vp.style.left=(aa*100)+'%';vp.style.width=((bb-aa)*100)+'%';
 $('rd-zoomin').disabled=k>=fit*4.5-.0001;
 $('rd-zoomout').disabled=k<=fit*.68+.0001;
}
function zoom(f,px=canvas.clientWidth/2,py=canvas.clientHeight/2){
 if(!view)return;
 if(!f)return reset();
 const k=clamp(view.k*f,fit*.68,fit*4.5);
 view.x+=(px-canvas.clientWidth/2)*(1/view.k-1/k);
 view.y+=(py-canvas.clientHeight/2)*(1/view.k-1/k);
 view.k=k;draw();
}
function noteScroll(){
 const a=$('rd-body');
 $('rd-read').classList.toggle('more',a.scrollTop+a.clientHeight<a.scrollHeight-18);
}
function copy(){
 const content=$('rd-copy');content.replaceChildren();
 let text=choice<0?page.text:page.choices[choice][1];
 for(const s of text.split(/\n\n/)){
   const p=document.createElement('p');p.textContent=CX.noOrphan(s);content.appendChild(p);
 }
 if(index===pages.length-1){const f=document.createElement('small');f.textContent=CX.content.meta.credits;content.appendChild(f)}
 $('rd-body').scrollTop=0;noteScroll();
}
function syncHint(){
 $('rd-hint').textContent=!marks.length?'回原位':hint?'隐去提示':'看提示';
 $('rd-hint').style.visibility=marks.length?'visible':'hidden';
}
function selectChoice(i){
 choice=choice===i?-1:i;hint=true;
 [...$('rd-options').children].forEach((el,j)=>el.setAttribute('aria-pressed',choice===j));
 copy();syncHint();draw();
}
function options(){
 const box=$('rd-options');box.replaceChildren();
 (page.choices||[]).forEach(([label],i)=>{
   const b=document.createElement('button');b.textContent=label;b.onclick=()=>selectChoice(i);
   b.setAttribute('aria-pressed','false');box.appendChild(b);
 });
}
function band(i){
 const keys=page.gods?['god3','main','god1']:['left','middle','rightWide'];
 selected=i;frame=keys[i];choice=-1;
 marks=page.gods?[[[5395,395,185,185],[10405,330,185,185],[12775,430,200,200]][i]]:[];
 if(frame===page.view)marks=page.marks;
 if(!page.compare&&!page.gods&&frame!==page.view)$('rd-hint').title='点复位，返回本讲';
 hint=!page.seek;
 [...$('rd-bands').children].forEach((b,j)=>{b.classList.toggle('on',j===i);b.setAttribute('aria-current',j===i?'true':'false')});
 syncHint();reset();
}
function overview(){
 const host=$('rd-bands');host.replaceChildren();$('rd-lords').replaceChildren();
 mini.classList.toggle('rd-divided', !!page.bands);
 const labels=page.gods?['东华','南极','扶桑']:page.bands;
 if(!labels)return;
 labels.forEach((s,i)=>{
  const b=document.createElement('button');b.textContent=s;b.onclick=()=>band(i);b.classList.toggle('on',i===selected);
  host.appendChild(b);
  if(page.bands)b.style.flex=['39.5','21','39.5'][i];
  if(page.gods){const dot=document.createElement('i');dot.style.left=([5395,10405,12775][i]/W*100)+'%';$('rd-lords').appendChild(dot)}
 });
}
function show(n){
 index=clamp(n,0,pages.length-1);page=pages[index];
 frame=page.view;marks=page.marks;choice=-1;hint=!page.seek;
 selected=page.gods?(frame==='god3'?0:1):['left','middle','rightWide'].indexOf(frame);
 const route=CX.content.routes.find(r=>r.id===page.route);
 $('rd-progress').textContent=route.label.slice(0,2)+' · '+(page.chapter.length>6?page.chapter.slice(0,5)+'…':page.chapter)+'　'+(index+1)+' / '+pages.length;
 $('rd-list').value=index;
 $('rd-title').textContent=page.title;
 $('rd-body').classList.toggle('has-options',!!page.choices);
 canvas.setAttribute('aria-label','《八十七神仙卷》局部 · '+page.title);
 $('rd-prev').disabled=index===0;$('rd-next').textContent=index===pages.length-1?'看完了':'下一讲';
 overview();options();syncHint();copy();reset();
}
function open(id,start){
 CX.scroll.holdAuto('reader',true);
 pages=CX.content.stops.filter(s=>s.route===id).flatMap(s=>s.pages.map(p=>({...p,stop:s.id,chapter:s.title,route:id})));
 const select=$('rd-list');select.replaceChildren();
 pages.forEach((s,i)=>select.add(new Option((i+1)+'　'+s.title,i)));
 root.hidden=false;$('stage').inert=true;root.classList.remove('clean');$('rd-return').hidden=true;
 show(Math.max(0,pages.findIndex(s=>s.stop===start)));
}
function close(){
 if(root.hidden)return;
 pointers.clear();drag=null;
 root.hidden=true;$('stage').inert=false;
 CX.scroll.holdAuto('reader',false);
 CX.scroll.setAuto(false);$('btn-auto').classList.remove('is-on');$('btn-auto').textContent='手动';
 if(view)CX.scroll.locate(view.x,view.y);
}
function clean(on){root.classList.toggle('clean',on);$('rd-return').hidden=!on;reset()}
function init(){
 tiles=CX.manifest.levels.at(-1).tiles;preview=source(CX.manifest.preview);
 mini=$('rd-mini');mini.querySelector('img').src=CX.manifest.preview;
 const chapters=$('rd-chapters');
 for(const s of CX.content.stops.filter(s=>s.route==='look')){
  const b=document.createElement('button');b.dataset.action='set-route';b.dataset.id='look';b.dataset.start=s.id;b.textContent='鉴赏 · '+s.title;chapters.appendChild(b);
 }
 $('rd-list').onchange=e=>show(+e.target.value);
 $('rd-hint').onclick=()=>{hint=!hint;syncHint();draw()};
 $('rd-zoomin').onclick=()=>zoom(1.35);$('rd-zoomout').onclick=()=>zoom(1/1.35);$('rd-reset').onclick=()=>{if(page.bands||page.gods)show(index);else reset()};
 $('rd-clean').onclick=()=>clean(true);$('rd-return').onclick=()=>clean(false);
 $('rd-body').onscroll=noteScroll;
 new ResizeObserver(()=>{if(!root.hidden){reset();noteScroll()}}).observe($('rd-picture'));
 document.fonts.ready.then(noteScroll);
 mini.onclick=e=>{
  const r=mini.getBoundingClientRect(),u=(e.clientX-r.left)/r.width;
  if(page.gods){band(u<.54?0:u<.79?1:2);return}
  if(page.bands){band(u<.395?0:u<.605?1:2);return}
  if(frame==='name'||frame==='seal')return;
  view.x=u*W;draw();
 };
 const span=()=>{const [a,b]=pointers.values();return b?Math.hypot(a.x-b.x,a.y-b.y):0};
 canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId);
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   drag={span:span(),startX:e.clientX,startY:e.clientY,moved:pointers.size>1};
 };
 canvas.onpointermove=e=>{
  const last=pointers.get(e.pointerId);if(!last||!drag)return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>1){
   const distance=span(),rect=canvas.getBoundingClientRect(),[a,b]=pointers.values();
   if(drag.span)zoom(distance/drag.span,(a.x+b.x)/2-rect.left,(a.y+b.y)/2-rect.top);
   drag.span=distance;return;
  }
  if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>5)drag.moved=true;
  if(!drag.moved)return;
  view.x-=(e.clientX-last.x)/view.k;view.y-=(e.clientY-last.y)/view.k;draw();
 };
 canvas.onpointerup=canvas.onpointercancel=e=>{
  pointers.delete(e.pointerId);if(!drag||pointers.size)return;
  if(!drag.moved&&e.type==='pointerup'&&!root.classList.contains('clean')){
   const r=canvas.getBoundingClientRect();
   const x=view.x+(e.clientX-r.left-r.width/2)/view.k,y=view.y+(e.clientY-r.top-r.height/2)/view.k;
   const i=marks.findIndex(([a,b,w,h])=>Math.hypot((x-a)/w,(y-b)/h)<1.18);
   if(page.choices&&i>=0)selectChoice(i);
   else if(marks.length){hint=!hint;syncHint();draw()}
  }
  drag=null;
 };
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?1/1.12:1.12,e.offsetX,e.offsetY)},{passive:false});
 document.addEventListener('keydown',e=>{
   if(root.hidden||$('screen-viewer').hidden||!$('menu-panel').hidden||e.target.tagName==='SELECT')return;
   if(e.key==='Escape'){if(root.classList.contains('clean'))clean(false);else CX.route.set('')}
   if(!root.classList.contains('clean')&&(e.key==='ArrowRight'||e.key==='ArrowLeft'))show(index+(e.key==='ArrowRight'?1:-1));
 });
}
CX.reader={init,open,close,zoom,step(delta){
 if(index+delta>=pages.length){CX.route.set('');$('menu-btn').click();return}
 show(index+delta);
}};
})(window.CX);
