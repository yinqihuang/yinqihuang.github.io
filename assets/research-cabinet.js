'use strict';
(()=>{
const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)];
const clamp=(n,a,b)=>Math.min(Math.max(n,a),b);
const motion=matchMedia('(prefers-reduced-motion: reduce)');

const src={
  tele:'https://www.nature.com/articles/s41539-026-00442-6',
  pdf:'papers/2026_Human_Teleoperation.pdf',
  osf:'https://osf.io/acuyr/overview',
  control:'https://www.biorxiv.org/content/10.64898/2026.06.02.729319v1',
  cpdf:'papers/2026_Control_Rotational_Navigation.pdf',
  cues:'https://doi.org/10.1016/j.neuropsychologia.2025.109351',
  cuepdf:'papers/2026_Bayesian_Cue_Combination.pdf',
  article:'https://www.sciencedirect.com/science/article/pii/S0028393225002866'
};
const control=[['Preprint',src.control],['PDF',src.cpdf]],tele=[['Article',src.tele],['PDF',src.pdf],['Data',src.osf]],cues=[['DOI',src.cues],['PDF',src.cuepdf]];
const future = ['Future project','Future','Future project','In planning',null,[]];
control.push(['Code','https://github.com/yinqihuang/VR']);
cues.push(['Article',src.article]);
const groups = [
 {name:'Eyes', projects:[
 ['Visual feedback','Feedback','Closed-loop control based on visual feedback','Under review','rotation',control],
 ['Landmarks','Cues','Landmark-induced prediction error','Neuropsychologia · 2025','landmarks',cues]]},
 {name:'Ears', projects:[future,future]},
 {name:'Hands', projects:[
 ['Teleoperation','Robotics','Human learning dynamics during teleoperation of surgical robots','npj Science of Learning · 2026','teleoperation',tele],future]},
 {name:'Legs', projects:[
 ['Straight line','Distance','Straight-line distance estimation','Neuropsychologia · 2025','landmarks',cues],
 ['Rotation','Rotation','Angular distance estimation','Under review','rotation',control]]}
];
const names=groups.map(group=>group.name);
const projects=groups.flatMap(group=>group.projects);
const owners=groups.flatMap((group,i)=>group.projects.map(()=>i));
// Reuse the artwork displayed in Featured Publications.
const figures={
 rotation:{src:'assets/vr_control.png',alt:'Virtual rotation task, feedback manipulation and control model'},
 teleoperation:{src:'assets/robot_2.png',alt:'Surgical teleoperation apparatus and training trajectories'},
 landmarks:{src:'assets/neuropsychologia_2025.png',alt:'Translation task, landmark manipulation and participant responses'}
};
const sourceLinks=links=>links.map(([title,url])=>'<a href="'+url+'" target="_blank" rel="noopener">'+title+'</a>').join('');
const stage=$('.sensory-map-stage'),wire=$('#wires'),paths=$$('#wires path'),model=$('#sensoryCharacter'),cab=$('#cabinet'),stack=$('#files'),handle=$('#handle');
const landmarks=[[392,833],[401,839],[389,918],[379,949]];
const n=projects.length, pad=n=>('0'+n).slice(-2);
const pinIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3H17L15.5 5V10L19 14V15H5V14L8.5 10V5ZM12 15V22"/></svg>';
let active=owners.indexOf(2),lastOpened=active,pinned=-1,transition=0,hoverTimer,quietUntil=0,holdX=0,holdY=0;
let w,h,th,pitch,reveal,top,base,lipHeight,compact,mobile,cabBox,origins;
const paperList=[],dividers=[];
const divButton=g=>'<button class="tab category" data-index="'+owners.indexOf(g)+'" title="Browse '+names[g]+'" aria-label="'+names[g]+' research"><span>'+names[g]+'</span><span class="num">'+String.fromCharCode(65+g)+'</span></button>';
projects.forEach(([title,short,full,status,img,urls],i)=>{
 const g=owners[i],divider=owners.indexOf(g)===i,el=document.createElement('div');
 el.className='paper';
 el.innerHTML='<svg class="contour" aria-hidden="true"><path class="silhouette"/>'+(divider?'<path class="black"/>':'')+'</svg>'+
   (divider?'<div class="divider">'+divButton(g)+'</div>':'')+
   '<button class="tab item" id="tab'+i+'" aria-controls="sheet'+i+'" aria-label="File '+pad(i+1)+', '+names[g]+'. '+full+'" data-index="'+i+'"><span class="num">'+pad(i+1)+'</span><span class="title">'+title+'</span></button>'+
   '<article class="sheet" id="sheet'+i+'" aria-labelledby="file-title'+i+'" aria-hidden="true" inert>'+
   '<h2 id="file-title'+i+'">'+full+'</h2><div class="meta"><span>'+status+'</span><div class="sources">'+sourceLinks(urls)+'</div></div>'+
   '<button class="pin" title="Pin this file" aria-label="Pin this file" aria-pressed="false">'+pinIcon+'</button>'+
   (img ? '<button class="art" aria-label="Enlarge figure: '+full+'"><img src="'+figures[img].src+'" alt="'+figures[img].alt+'"></button>' :
     '<div class="art figure-placeholder">Figure forthcoming</div>')+'</article>';
 stack.append(el);
 if(img) el.querySelector('.art').onclick=()=>{
   const dialog=$('#figure-view');
   const image=dialog.querySelector('img');
   image.src=el.querySelector('.art img').src; image.alt=figures[img].alt;
   dialog.querySelector('a').href=urls[0][1];dialog.showModal();
 };
 const part=sel=>el.querySelector(sel);
 const row={el,index:i,g,divider,y:0,sheet:part('.sheet'),button:part('.item'),cat:part('.category'),label:part('.title'),black:part('.black'),edge:part('.silhouette'),pin:part('.pin')};
 paperList.push(row);if(divider)dividers.push(row);
 row.pin.addEventListener('click',()=>{pin(i);});
});
const tabs=$$('.cabinet .tab');
function announce(){
 const info=active<0?'Research drawer closed':names[owners[active]]+', '+projects[active][2]+(pinned===active?', pinned':'');
 $('#live').textContent=info;
}
function sync(){
 const group=owners[active];
 paperList.forEach(({button,sheet,index,pin,cat,g})=>{
  const on=index===active,locked=pinned===index;
  button.setAttribute('aria-expanded',on);
  sheet.setAttribute('aria-hidden',!on);sheet.inert=!on;
  pin.setAttribute('aria-pressed',locked);pin.title=locked?'Unpin this file':'Pin this file';
  pin.setAttribute('aria-label',pin.title);pin.classList.toggle('on',locked);
  if(cat)cat.setAttribute('aria-pressed',g===group);
 });
 paths.forEach((p,i)=>p.classList.toggle('lit',i===group));
 handle.setAttribute('aria-expanded',active>=0);
 handle.title=active<0?'Open drawer':'Close drawer';
 handle.setAttribute('aria-label',handle.title+' · Research papers');
}
function measure(){
 const st=stage.getBoundingClientRect();
 function box(el){const r=el.getBoundingClientRect();return {x:r.left-st.left,y:r.top-st.top,w:r.width,h:r.height}}
 const matrix=model.getScreenCTM();
 origins=landmarks.map(([x,y])=>{
   const p=new DOMPoint(x,y).matrixTransform(matrix);
   return {x:p.x-st.left,y:p.y-st.top};
 });
 cabBox=box(cab);w=cabBox.w;h=cabBox.h;
 mobile=innerWidth<=740;compact=w<515;
 wire.setAttribute('viewBox','0 0 '+st.width+' '+st.height);
 pitch=mobile?21:clamp(h*.031,16,21);
 th=Math.round(pitch*1.8);
 lipHeight=Math.round(clamp(h*.114,55,80));
 top=th+4;base=h-lipHeight;
 reveal=base-top-(n-1)*pitch-1.7*pitch;
 const fs=clamp(w*.0216,w<345?11:12,15);
 cab.style.setProperty('--ft',fs+'px');
 cab.style.setProperty('--figure-width', Math.floor(w * (compact ? .78 : .68) - 26) + 'px');
 $('#lip').style.height=lipHeight+'px';
 const rim=.16*lipHeight;
 const m=w*.017;
 $('#lip .rim').setAttribute('d','M'+m+' 1 H'+(w-m)+'L'+(w-3)+' '+rim+'H3Z');
 $('#lip .front').setAttribute('d','M3 '+rim+'H'+(w-3)+'L'+(w-.041*w)+' '+(lipHeight-2)+'H'+.041*w+'Z');
 paperList.forEach(r=>{
  r.label.textContent=projects[r.index][compact?1:0];
  r.sheet.style.top=th+clamp(w*.022,11,16)+'px';
  r.sheet.style.height=(reveal+pitch-th-clamp(w*.025,13,18))+'px';
  r.sheet.style.left=r.sheet.style.right=clamp(.032*w,13,26)+'px';
 });
}
function connectors(){
 for(const row of dividers){
  const g=row.g,{x,y}=origins[g];
  const tx=cabBox.x+row.left+row.blackX+6;
  const ty=cabBox.y+row.y-th*.48;
  const d=mobile?Math.max(28,(tx-x)*.5):(tx-x)*.5;
  paths[g].setAttribute('d','M'+x+' '+y+'C'+(x+d)+' '+y+' '+(tx-d)+' '+ty+' '+tx+' '+ty);
 }
}
// One uninterrupted top edge per file, with rounded shoulders and angled sides.
function tabEdge(x,size,b){
 const right=x+size,s=Math.min(b*.39,size*.125),k=Math.min(5,b*.18);
 return 'L'+(x-k)+' '+b+'Q'+x+' '+b+' '+(x+k*.52)+' '+(b-k)+'L'+(x+s)+' '+k+
  'Q'+(x+s+k*.5)+' 0 '+(x+s+k*1.6)+' 0H'+(right-s-k*1.6)+
  'Q'+(right-s-k*.5)+' 0 '+(right-s)+' '+k+'L'+(right-k*.52)+' '+(b-k)+'Q'+right+' '+b+' '+(right+k)+' '+b;
}
function paint(list){
 for(const r of paperList){
  const y=list[r.index];r.y=y;
  const z=clamp((y-top)/(base-top),0,1);
  const left=w*(compact ? .061-.028*z:.125-.059*z);
  const breadth=w-left*2,back=compact ? .021:.042;
  const catX=breadth*back,catW=breadth*(compact ? .241:.218);
  const width=breadth*(compact ? .333:.304);
  const x=breadth*(r.index%2?(compact ? .644:.645):(compact ? .284:.312));
  r.left=left;r.blackX=catX;
  const height=base-y+th+5,drift=left-w*(compact ? .033:.066);
  r.el.style.transform='translate3d('+left+'px,'+(y-th)+'px,0)';
  r.el.style.width=breadth+'px';r.el.style.height=height+'px';
  const lane='M7 '+th+tabEdge(x,width,th);
  const edge=lane+'H'+(breadth-7)+'Q'+breadth+' '+th+' '+breadth+' '+(th+7)+
     'L'+(breadth+drift)+' '+height+'H'+(-drift)+'L0 '+(th+7)+'Q0 '+th+' 7 '+th+'Z';
  r.edge.setAttribute('d',edge);
  const setButton=(btn,ox,W)=>{
    const inset=Math.min(W*.15,th*.4+3);
    btn.style.left=ox+'px';btn.style.width=W+'px';btn.style.height=th+'px';
    btn.style.padding='0 '+inset+'px';
  };
  if(r.divider){
   r.black.setAttribute('d','M'+(catX-5)+' '+th+tabEdge(catX,catW,th)+'Z');
   setButton(r.cat,catX,catW);
  }
  setButton(r.button,x,width);
 }
 connectors();
}
function targetY(i){return top+i*pitch+(active<0?reveal:i>active?reveal:0)}
function position(animated){
 cancelAnimationFrame(transition);transition=0;
 const start=paperList.map(r=>r.y),end=paperList.map(r=>targetY(r.index));
 if(!animated||motion.matches||document.documentElement.classList.contains("still-pip")){paint(end);return;}
 const at=performance.now();
 function animate(t){
  const q=clamp((t-at)/336,0,1),u=1-Math.pow(1-q,3.3);
  paint(end.map((v,i)=>start[i]+(v-start[i])*u));
  transition=q<1?requestAnimationFrame(animate):0;
 }
 transition=requestAnimationFrame(animate);
}
function show(i,animate=true){
 clearTimeout(hoverTimer);
 if(i===active){sync();return;}
 active=i;if(i>=0)lastOpened=i;
 quietUntil=performance.now()+360;
 sync();position(animate);announce();
}
function pin(i){
 pinned=pinned===i?-1:i;show(i);announce();
}
function groupTarget(g){
 return owners[active]===g?active:owners.indexOf(g);
}
function pick(el){
 
 if(el.classList.contains('category'))return groupTarget(owners[+el.dataset.index]);
 return Number(el.dataset.index);
}
let lastHovered=null,keyMode=false;
function resetHover(){clearTimeout(hoverTimer);lastHovered=null;}
document.addEventListener('pointerdown',()=>{keyMode=false;resetHover();},true);
document.addEventListener('keydown',e=>{
 if(e.key==='Tab'||e.key.startsWith('Arrow'))keyMode=true;
 if(e.key==='Escape'&&!$('#figure-view').open&&!$('#sidebar').open&&$('#pip-chat').hidden&&pinned!==-1){pinned=-1;sync();announce();}
},true);
for(const b of tabs){
 b.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||pinned>=0||e.buttons||active<0)return;
  if((performance.now()<quietUntil&&Math.hypot(e.clientX-holdX,e.clientY-holdY)<14)||Math.hypot(e.clientX-holdX,e.clientY-holdY)<4)return;
  if(lastHovered===b)return;
  resetHover();lastHovered=b;
  const i=pick(b);if(i===active)return;
  hoverTimer=setTimeout(()=>{
   if(lastHovered!==b||pinned!==-1)return;
   holdX=e.clientX;holdY=e.clientY;show(i);
  },125);
 });
 b.addEventListener('pointerleave',resetHover);
 b.addEventListener('focus',()=>{if(keyMode){pinned=-1;show(pick(b));}});
 b.addEventListener('click',()=>{pin(pick(b));});
 b.addEventListener('keydown',e=>{
  const cmds=['ArrowDown','ArrowRight','ArrowUp','ArrowLeft','Home','End'];
  if(!cmds.includes(e.key))return;
  e.preventDefault();keyMode=true;pinned=-1;
  const dir=cmds.indexOf(e.key)<2?1:-1;
  const i=e.key==='Home'?0:e.key==='End'?n-1:(pick(b)+dir+n)%n;
  paperList[i].button.focus({preventScroll:true});show(i);
 });
}
handle.addEventListener('click',()=>{pinned=-1;show(active>=0?-1:lastOpened);});
function reflow(){measure();position(false);}
landmarks.forEach(([cx,cy],g)=>{
 const hit=document.createElementNS('http://www.w3.org/2000/svg','circle');
 for(const [key,value] of Object.entries({cx,cy,r:5,fill:'transparent'}))hit.setAttribute(key,value);
 model.insertBefore(hit,model.querySelector('#faceHit'));
 hit.addEventListener('pointerenter',()=>{if(pinned<0)show(groupTarget(g))});
});
model.querySelector('#faceHit').addEventListener('pointermove',event=>{
 if(pinned>=0)return;
 const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(model.getScreenCTM().inverse());
 const g=landmarks.findIndex(([x,y])=>Math.hypot(p.x-x,p.y-y)<6);
 if(g>=0&&owners[active]!==g)show(groupTarget(g));
});
sync();reflow();
new ResizeObserver(reflow).observe(stage);
window.addEventListener('resize',reflow,{passive:true});
document.fonts.ready.then(reflow);

const viewer=$('#figure-view');
viewer.querySelector('button').onclick=()=>viewer.close();
viewer.addEventListener('click',event=>{if(event.target===viewer)viewer.close()});
})();
