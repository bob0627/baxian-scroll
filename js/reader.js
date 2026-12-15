(function (CX) {
'use strict';
const $=CX.byId, card=$('reader'), stage=$('stage'), shade=$('veil'), ctx=shade.getContext('2d');
let pages=[],i=0,page,frame,marks=[],choice=-1,selected=-1,origin=null,first=-1,limit=0;
const lords=[[5395,395,185,185],[10405,330,185,185],[12775,430,200,200]];
// All positions use the same 21735 × 1500 image as the scroll viewer.
const subjects={
 right:[14173,556,212,325],rightWide:[13507,649,870,580],
 middle:[7400,695,900,550],left:[3190,680,907,590], main:[10405,620,433,576],
 band:[6470,625,624,498],end:[602,622,572,570],name:[18600,704,2940,575],
 wholeLine:[3225,646,355,545],curve:[3245,390,261,130],stand:[11100,645,925,556],
 robe:[4880,738,442,519],ink:[5079,405,100,103]
};
function space(){return card.hidden?0:limit}
function illuminate(c){
 if(card.hidden||!page)return;
 const width=stage.clientWidth,height=stage.clientHeight;
 if(!width||!height)return;
 const d=Math.min(devicePixelRatio||1,2);
 const w=Math.round(width*d),h=Math.round(height*d);
 if(shade.width!==w||shade.height!==h){shade.width=w;shade.height=h}
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,width,height);
 const {k,tx,ty}=c;
 ctx.fillStyle='rgba(26,17,10,.27)';ctx.fillRect(0,0,width,height);
 ctx.save();ctx.beginPath();ctx.rect(tx,ty,k*21735,k*1500);ctx.clip();
 ctx.globalCompositeOperation='destination-out';
 const boxes=choice<0?marks:[marks[choice]];
 for(const [x,y,rx,ry] of boxes){
   ctx.save();
   ctx.translate(tx+x*k,ty+y*k);
   ctx.scale(Math.max(13,rx*k),Math.max(13,ry*k));
   // The centre is a complete hole in the veil. Only the edge feathers.
   const g=ctx.createRadialGradient(0,0,0,0,0,1.52);
   g.addColorStop(0,'#000');g.addColorStop(.65,'#000');
   g.addColorStop(.83,'rgba(0,0,0,.49)');g.addColorStop(1,'transparent');
   ctx.fillStyle=g;ctx.fillRect(-1.53,-1.53,3.06,3.06);
   ctx.restore();
 }
 ctx.restore();
}
function position(keep){
 if(card.hidden||!stage.clientWidth||$('screen-viewer').hidden)return;
 const w=stage.clientWidth,h=stage.clientHeight;
 limit=Math.max(64,card.getBoundingClientRect().top-stage.getBoundingClientRect().top-6);
 const [a,b,r,t]=CX.content.frames[frame],cx=(a+r)/2,cy=(b+t)/2;
 const c=CX.scroll.snapshot();
 // Keep the camera exactly still on a dot tap when its subject is already in view.
 const fits=marks.every(([x,y,u,v])=> (x-u)*c.k+c.tx>=-3 && (x+u)*c.k+c.tx<=w+3 &&
   (y-v)*c.k+c.ty>=-3 && (y+v)*c.k+c.ty<=limit+3);
 const pin=page.dot||CX.content.stops.find(s=>s.id===page.stop).dot;
 if(keep && pin && c.k*1500>limit*.58){
    const px=pin.x*21735*c.k+c.tx,py=pin.y*1500*c.k+c.ty;
    const group=marks.length>1||frame==='robe';
    if(px>=5 && px<w-5 && py>4 && py<limit-10 && (!group||fits)){
      CX.scroll.setReadingView(c);return;
    }
 }
 const bounds=marks.reduce((s,[x,y,u,v])=>[Math.min(s[0],x-u),Math.min(s[1],y-v),Math.max(s[2],x+u),Math.max(s[3],y+v)],[a,b,r,t]);
 let [x0,y0,x1,y1]=bounds;
 if(w<h&&page.marks.length===1&&['rightWide','right','middle','left','band'].includes(frame)){
   const [u,v,rx]=marks[0], span=Math.max(1000,rx*2+100);
   x0=Math.max(x0,u-span/2);x1=Math.min(x1,u+span/2);
 }
 // Keep comparable groups at one readable scale on narrow phones.
 if(w<h && (!page.marks.length||frame!==page.view) && ['rightWide','left','middle','stand','right','end','band'].includes(frame)){
   const span=Math.min(x1-x0,Math.max(1180,1500*w/limit));
   let mid=subjects[frame][0];
   if(frame==='rightWide')mid=13755;
   x0=Math.max(0,Math.min(14580-span,mid-span/2));x1=x0+span;
 }
 let k=Math.min(w/(x1-x0),(limit-4)/(y1-y0));
 let x=w/2-(x0+x1)*k/2,y=limit/2-(y0+y1)*k/2;
 if(frame!=='name'&&frame!=='seal'&&14580*k>w)x=Math.max(x,w-14580*k);
 // Balance any remaining space above and below the painting.
 if(1500*k<limit)y=(limit-1500*k)/2;
 CX.scroll.setReadingView({k,tx:x,ty:y});
}
function read(){
 const body=$('rd-body'),copy=$('rd-copy');
 copy.replaceChildren();
 const text=choice<0?page.text:page.choices[choice][1];
 for(const p of text.split(/\n\n/)){
  const el=document.createElement('p');el.textContent=CX.noOrphan(p);copy.appendChild(el);
 }
 if(i===pages.length-1){const by=document.createElement('small');by.textContent=CX.content.meta.credits;copy.appendChild(by)}
 body.scrollTop=0;more();
}
function more(){
 const el=$('rd-body');card.classList.toggle('more',el.scrollHeight>el.scrollTop+el.clientHeight+6);
}
function select(n){
 if(page.choices){
  choice=choice===n?-1:n;selected=choice;
  read();illuminate(CX.scroll.snapshot());
 }else{
  selected=n;frame=(page.gods?['god3','main','god1']:['left','middle','rightWide'])[n];
  marks=page.gods?[lords[n]]:[subjects[frame]];
  if(page.view===frame&&page.marks.length)marks=page.marks;
  position(false);
 }
 [...$('rd-options').children].forEach((b,j)=>b.setAttribute('aria-pressed',j===selected));
}
function setPage(n,fromDot){
 i=CX.clamp(n,0,pages.length-1);page=pages[i];choice=-1;frame=page.view;
 marks=page.marks.length?page.marks:[subjects[frame]];
 if(fromDot && !page.marks.length && ['name','wholeLine','end'].includes(frame)){
   const pin=page.dot||CX.content.stops.find(s=>s.id===page.stop).dot;
   marks=[[pin.x*21735,pin.y*1500,230,325]];
 }
 selected=page.gods?(frame==='god3'?0:1):['left','middle','rightWide'].indexOf(frame);
 const route=CX.content.routes.find(r=>r.id===page.route);
 $('rd-progress').textContent=route.label.slice(0,2)+' '+(i+1)+'/'+pages.length+' ﹀';
 $('rd-list').value=i;
 $('rd-prev').disabled=i===0;
 $('rd-next').textContent=i===pages.length-1?'看完了':'下一讲';
 $('rd-title').textContent=page.title;
 const options=$('rd-options');options.replaceChildren();
 const labels=page.choices?page.choices.map(x=>x[0]):page.gods?['东华','南极','扶桑']:page.bands||[];
 labels.forEach((label,j)=>{
   let el=document.createElement('button');el.type='button';el.textContent=label;
   el.setAttribute('aria-pressed',selected===j);
   el.onclick=()=>select(j);options.appendChild(el);
 });
 read();position(fromDot);
}
function open(id,start,fromDot){
 const old=CX.scroll.snapshot();
 origin=fromDot?{...old,w:stage.clientWidth,h:stage.clientHeight}:null;
 CX.scroll.holdAuto('reader',true);
 pages=CX.content.stops.filter(s=>s.route===id).flatMap(s=>s.pages.map(p=>({...p,stop:s.id,route:id})));
 const list=$('rd-list');list.replaceChildren();
 pages.forEach((p,j)=>list.add(new Option((j+1)+'　'+p.title,j)));
 card.hidden=false;shade.hidden=false;
 stage.classList.add('reading');
 first=Math.max(0,pages.findIndex(p=>p.stop===start));
 if(fromDot)first+=fromDot.step||0;
 setPage(first,fromDot);
}
function close(){
 if(card.hidden)return;
 const c=CX.scroll.snapshot();
 const old=origin && first===i && origin.w===stage.clientWidth&&origin.h===stage.clientHeight;
 card.hidden=shade.hidden=true;stage.classList.remove('reading');
 CX.scroll.holdAuto('reader',false);
 if(old) CX.scroll.setReadingView(origin);
 else if(c.k<c.fitH*.85)CX.scroll.locate((stage.clientWidth/2-c.tx)/c.k,0);
 else CX.scroll.setReadingView(c);
 origin=null;limit=0;
}
function init(){
 for(const s of CX.content.stops.filter(s=>s.route==='look')){
   const b=document.createElement('button');b.dataset.action='set-route';b.dataset.id='look';b.dataset.start=s.id;
   b.textContent='鉴赏 · '+s.title;$('rd-chapters').appendChild(b);
 }
 $('rd-body').onscroll=more;
 $('rd-list').onchange=e=>setPage(+e.target.value);
 CX.on('camera',illuminate);
 CX.on('tap',e=>{
   if(card.hidden||!$('menu-panel').hidden)return;
   if(page.choices){
    const c=CX.scroll.snapshot(),r=stage.getBoundingClientRect();
    const x=(e.clientX-r.left-c.tx)/c.k,y=(e.clientY-r.top-c.ty)/c.k;
    const n=marks.findIndex(([a,b,u,v])=>Math.hypot((x-a)/u,(y-b)/v)<1.16);
    if(n>=0){select(n);return}
   }
   CX.route.set('');
 });
 CX.on('swipe',()=>{if(!card.hidden){origin=null;CX.route.set('')}});
 document.addEventListener('keydown',e=>{
   if($('screen-viewer').hidden||e.target.tagName==='SELECT')return;
   if(!$('menu-panel').hidden){if(e.key==='Escape')$('menu-btn').click();return}
   if(card.hidden)return;
   if(e.key==='Escape')CX.route.set('');
   if(e.key==='ArrowLeft'||e.key==='ArrowRight')setPage(i+(e.key==='ArrowRight'?1:-1));
 });
 new ResizeObserver(()=>{if(!card.hidden){position(!!origin&&first===i);more()}}).observe(card);
}
CX.reader={init,open,close,space,resize(){position(false);more()},zoom(f){if(f)CX.scroll.zoomBy(f);else position(false)},
 step(d){if(i+d>=pages.length)CX.route.set('');else setPage(i+d)}};
})(window.CX);
