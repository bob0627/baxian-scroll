(function (CX) {
'use strict';
const $=CX.byId, card=$('reader'), stage=$('stage'), shade=$('veil'), ctx=shade.getContext('2d');
let pages=[],i=0,page,frame,marks=[],choice=-1,selected=-1,origin=null,first=-1,limit=0,dotSession=false,collapsed=false,skipResize=false;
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
// v7.8: content-aware camera for a tapped dot. pin.zoom = 'near' (detail: push in 1.4–2×),
// 'far' (composition / group: pull back to 0.85×) or 'keep' (hold the browsing scale).
// Scales are relative to the browsing camera at the moment of the tap (origin).
// Which dot is showing: "stop.id" or "stop.id@step" for a dot on a later page of the stop.
function dotKeyOf(){
 const j0=pages.findIndex(p=>p.stop===page.stop);
 const st=i-j0;
 return CX.tune?CX.tune.dotKey(page.stop,st):(st?page.stop+'@'+st:page.stop);
}
function focusDot(pin){
 const w=stage.clientWidth;
 const tkey=dotKeyOf();
 const recNow=CX.tune&&CX.tune.dotFrame?CX.tune.dotFrame(tkey):null;
 // 从目录打开时没有点按镜头。已记下的取景仍按记录还原；没记下的保持原来的阅读取景。
 if(!origin){
   if(CX.tune&&CX.tune.edit&&CX.tune.setFocus){
     const key=tkey, pg=page;
     CX.tune.setFocus({key,pin,title:page.title,
       replay(){ if(!card.hidden&&page===pg){ focusDot(pin); } }});
   }
   if(recNow&&pin){
     const H=stage.clientHeight;
     const k=recNow.s*w/1500;
     const tx=w/2-(pin.x*21735+recNow.dx*1500)*k;
     const ty=H/2-(pin.y*1500+recNow.dy*1500)*k;
     CX.scroll.easeView({k,tx,ty},1000);
   }
   return;
 }
 const k0=origin.k;
 const top=Math.min(CX.scroll.topInset(),limit*.3);
 const vt=top+6,vb=limit-6,vh=Math.max(60,vb-vt);
 const z=pin.zoom||'keep';
 const box=marks.length?marks.reduce((s,[x,y,u,v])=>[Math.min(s[0],x-u),Math.min(s[1],y-v),Math.max(s[2],x+u),Math.max(s[3],y+v)],[1e9,1e9,-1e9,-1e9])
   :[pin.x*21735-230,pin.y*1500-325,pin.x*21735+230,pin.y*1500+325];
 const bw=Math.max(80,box[2]-box[0]),bh=Math.max(80,box[3]-box[1]);
 const cx=(box[0]+box[2])/2,cy=(box[1]+box[3])/2;
 let k=k0;
 if(CX.tune&&CX.tune.edit){
   const key=tkey, o0=origin, pg=page;
   CX.tune.setFocus({key,pin,cls:typeof z==='number'?'数值':z,title:page.title,
     replay(){ if(!card.hidden&&origin===o0&&page===pg){ focusDot(pin); } },
     factor:k/k0, ratio(){return CX.scroll.snapshot().k/o0.k}});
 }
 const fitK=Math.min(w*.9/bw,vh*.92/bh)/k0;
 if(CX.tune)k=k0*CX.tune.dotFactor(pin,tkey,fitK);
 else if(typeof z==='number')k=k0*z;
 else if(z==='near')k=k0*CX.clamp(fitK,1.4,2);
 else if(z==='far')k=k0*.85;
 let tx=w/2-cx*k,ty;
 const rec=CX.tune&&CX.tune.dotFrame?CX.tune.dotFrame(tkey):null;
 if(rec){
   // v7.8 rec: recorded by hand. s = painting height / screen width; dx,dy = stage centre relative to the dot (painting heights).
   const H=stage.clientHeight;
   k=rec.s*w/1500;
   tx=w/2-(pin.x*21735+rec.dx*1500)*k;
   ty=H/2-(pin.y*1500+rec.dy*1500)*k;
   CX.scroll.easeView({k,tx,ty},1000);
   return;
 }
 if(1500*k<=vh)ty=vt+(vh-1500*k)/2;
 else ty=CX.clamp((vt+vb)/2-cy*k,vb-1500*k,vt);
 if(21735*k>w)tx=CX.clamp(tx,w-21735*k,0);
 // Painting subjects never pull the mount / 引首 into view (same rule as route reading).
 if(cx<14580&&14580*k>w)tx=Math.max(tx,w-14580*k);
 CX.scroll.easeView({k,tx,ty},1000);
}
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
 const pin=page.dot||CX.content.stops.find(s=>s.id===page.stop).dot;
 if(keep && pin && origin){focusDot(pin);return;}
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
 // 翻到哪一讲，「记下」就记在哪一讲。从目录进来、或这一讲没有提示点，也一样。
 // 这一讲若已记下取景，翻过来时回到那次记下的样子。
 if(!fromDot && CX.tune && CX.tune.dotFrame && CX.tune.dotFrame(dotKeyOf())){
   const pn=pin0(); if(pn) focusDot(pn);
 }
 if(CX.tune && CX.tune.edit && CX.tune.setFocus){
   const key=dotKeyOf(), o0=origin, pg=page, pn=pin0();
   if(pn) CX.tune.setFocus({key,pin:pn,title:page.title,
     replay(){ if(!card.hidden&&page===pg&&origin===o0){ focusDot(pn); } }});
 }
}
function pin0(){
 const own=page.dot||(CX.content.stops.find(s=>s.id===page.stop)||{}).dot;
 if(own) return own;
 // 这一讲画上没有提示点：用这一讲画面框的中心当参照，记下的左右上下仍能还原。
 const fr=CX.content.frames[frame]||CX.content.frames[page.view];
 if(!fr) return {x:0.5,y:0.5,zoom:'keep'};
 return {x:(fr[0]+fr[2])/2/21735, y:(fr[1]+fr[3])/2/1500, zoom:'keep'};
}
// t226: 收起 = shrink the note to a compact bottom bar (讲解 stays open); 展开 = bring it back.
function refreshLimit(){
 if(card.hidden||!stage.clientWidth)return;
 limit=Math.max(64,card.getBoundingClientRect().top-stage.getBoundingClientRect().top-6);
}
function setCollapsed(flag){
 flag=!!flag;
 collapsed=flag;
 skipResize=true;
 card.classList.toggle('collapsed',flag);
 const btn=$('rd-close');
 if(btn){btn.textContent=flag?'展开':'收起';btn.setAttribute('aria-label',flag?'展开讲解':'收起讲解');btn.setAttribute('aria-expanded',flag?'false':'true');}
 if(card.hidden){skipResize=false;return;}
 if(flag){
   shade.hidden=true;card.classList.remove('more');
   // Keep the camera where the user left it; only the free area above the bar changes.
   refreshLimit();
 }else{
   shade.hidden=false;
   refreshLimit();
   illuminate(CX.scroll.snapshot());
   more();
 }
 requestAnimationFrame(()=>requestAnimationFrame(()=>{skipResize=false}));
}
function toggleCollapse(){if(!card.hidden)setCollapsed(!collapsed)}
function open(id,start,fromDot){
 const old=CX.scroll.snapshot();
 origin=fromDot?{...old,w:stage.clientWidth,h:stage.clientHeight}:null;
 dotSession=!!fromDot;
 CX.scroll.holdAuto('reader',true);
 pages=CX.content.stops.filter(s=>s.route===id).flatMap(s=>s.pages.map(p=>({...p,stop:s.id,route:id})));
 const list=$('rd-list');list.replaceChildren();
 pages.forEach((p,j)=>list.add(new Option((j+1)+'　'+p.title,j)));
 setCollapsed(false);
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
 setCollapsed(false);
 CX.scroll.holdAuto('reader',false);
 limit=0;
 // v7.8: after a dot focus, ease back to the browsing camera (or to the normal scale if the reader moved on).
 if(old) CX.scroll.easeView(origin,900);
 else if(dotSession){
   const k=c.fitH,cx=(stage.clientWidth/2-c.tx)/c.k;
   CX.scroll.easeView({k,tx:stage.clientWidth/2-cx*k,ty:CX.scroll.midTy(k)},900);
 }
 else if(c.k<c.fitH*.85)CX.scroll.locate((stage.clientWidth/2-c.tx)/c.k,0);
 else CX.scroll.setReadingView(c);
 origin=null;dotSession=false;
 if(CX.tune&&CX.tune.clearFocus)CX.tune.clearFocus();
}
function init(){
 $('rd-body').onscroll=more;
 $('rd-list').onchange=e=>setPage(+e.target.value);
 CX.on('camera',illuminate);
 CX.on('tap',e=>{
   if(CX.menuDismissGesture)return;
   if(card.hidden||!$('menu-panel').hidden)return;
   if(CX.tune&&CX.tune.edit)return;   // edit mode: tapping/dragging must not close the note
   // t226: tapping the painting never closes the note.
   if(page.choices&&!card.classList.contains('collapsed')){
    const c=CX.scroll.snapshot(),r=stage.getBoundingClientRect();
    const x=(e.clientX-r.left-c.tx)/c.k,y=(e.clientY-r.top-c.ty)/c.k;
    const n=marks.findIndex(([a,b,u,v])=>Math.hypot((x-a)/u,(y-b)/v)<1.16);
    if(n>=0){select(n);return}
   }
 });
 // t226: dragging/swiping the painting never closes the note.
 document.addEventListener('keydown',e=>{
   if($('screen-viewer').hidden||e.target.tagName==='SELECT')return;
   if(!$('menu-panel').hidden){if(e.key==='Escape')$('menu-btn').click();return}
   if(card.hidden)return;
   if(e.key==='Escape')CX.route.set('');
   if(e.key==='ArrowLeft'||e.key==='ArrowRight')setPage(i+(e.key==='ArrowRight'?1:-1));
 });
 new ResizeObserver(()=>{
   if(CX.tune&&CX.tune.edit){more();return;}
   if(card.hidden)return;
   // t226: collapsing/expanding (or resizing while collapsed) must not snap the camera.
   if(skipResize||collapsed){refreshLimit();if(!collapsed)more();return;}
   position(!!origin&&first===i);more();
 }).observe(card);
}
CX.reader={init,open,close,space,setCollapsed,toggleCollapse,isCollapsed(){return collapsed},resize(){position(false);more()},zoom(f){if(f)CX.scroll.zoomBy(f);else position(false)},
 step(d){if(i+d>=pages.length)CX.route.set('');else setPage(i+d)}};
})(window.CX);
