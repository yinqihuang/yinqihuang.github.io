/*
 * Pip — a lightweight, click-through SVG companion.
 * Load pip.js using a deferred script tag.
 * Optional attributes: data-height="110" (CSS pixels), data-visits="12" (seconds).
 * window.PipWalker.call(x, y) takes viewport coordinates, like event.clientX/Y.
 * getBounds() reports the visible figure in viewport pixels for an external
 * launcher. Mark that button data-pip-anchor. Mark areas to avoid data-pip-ignore.
 * Additional controls: pause(), resume(), destroy(), and the paused getter.
 */
(() => {
  "use strict";
  const tag = document.currentScript;
  const layer = Math.trunc(Number(tag?.dataset.zIndex ?? 10));
  const leftInset = Number(tag?.dataset.left ?? 16);
  const bottomInset = Number(tag?.dataset.bottom ?? 14);
  const wantedHeight = Number(tag?.dataset.height);
  const interval = Math.min(120, Math.max(4, Number(tag?.dataset.visits) || 11));
  const svgSource = "<svg xmlns=\"http://www.w3.org/2000/svg\" id=\"pip-character\" viewBox=\"-160 -175 320 381\" role=\"img\" aria-labelledby=\"pip-title pip-desc\">\n  <title id=\"pip-title\">Pip</title>\n  <desc id=\"pip-desc\">A front-facing orange capsule robot with two dot eyes and a friendly wave.</desc>\n  <ellipse id=\"pip-ground\" cy=\"174\" rx=\"91\" ry=\"22\" fill=\"#e8e6e4\" opacity=\".84\"/>\n  <g id=\"pip-robot\">\n    <g id=\"pip-legs\" fill=\"#f09e3e\">\n      <rect id=\"pip-left-leg\" x=\"-54\" y=\"62\" width=\"34\" height=\"112\" rx=\"17\"/>\n      <rect id=\"pip-right-leg\" x=\"20\" y=\"62\" width=\"34\" height=\"112\" rx=\"17\"/>\n    </g>\n    <g id=\"pip-arms\" fill=\"none\" stroke=\"#ef803c\" stroke-width=\"33\" stroke-linecap=\"round\">\n      <path id=\"pip-left-arm\" d=\"M-55-36Q-99-5-100 53\"/>\n      <path id=\"pip-right-arm\" d=\"M55-36Q121-21 127-94\"/>\n    </g>\n    <g id=\"pip-body\">\n      <rect id=\"pip-shell\" x=\"-73\" y=\"-162\" width=\"146\" height=\"264\" rx=\"73\" fill=\"#f09e3e\"/>\n      <g id=\"pip-face\" fill=\"#393836\" transform=\"translate(0 -100)\">\n        <circle id=\"pip-left-eye\" cx=\"-12.5\" r=\"5.1\"/>\n        <circle id=\"pip-right-eye\" cx=\"12.5\" r=\"5.1\"/>\n        <rect id=\"pip-mouth\" x=\"-7.4\" y=\"17\" width=\"14.8\" height=\"4.8\" rx=\"2.4\"/>\n      </g>\n    </g>\n  </g>\n  <path id=\"pip-heart\" fill=\"#f57483\" opacity=\"0\" d=\"M0 9C-2 7.5-10 2-10-3.8C-10-9.4-3.8-11.2 0-6.4C3.8-11.2 10-9.4 10-3.8C10 2 2 7.5 0 9Z\"/>\n</svg>";
  const start = () => {
    if (!document.body || window.PipWalker || document.querySelector("[data-pip-walker]")) return;
    const host = document.createElement("div");
    host.setAttribute("data-pip-walker", "");
    host.setAttribute("aria-hidden","true");
    host.style.cssText = "all:initial!important;position:fixed!important;inset:0!important;display:block!important;" +
      "pointer-events:none!important;overflow:hidden!important;z-index:" + (Number.isFinite(layer)?layer:10) + "!important;" +
      "user-select:none!important;contain:strict!important;background:none!important;";
    const root = host.attachShadow({mode:"open"});
    root.innerHTML = '<style>:host,*{pointer-events:none!important}svg{position:absolute;left:0;top:0;overflow:visible;' +
      'transform-origin:0 0;will-change:transform;width:480px;height:450px;display:block}' +
      '@media print{:host,svg{display:none!important}}</style>' + svgSource;
    const svg = root.querySelector("svg");
    svg.setAttribute("viewBox","-240 -230 480 450");
    svg.setAttribute("focusable","false");
    // Keep position:fixed viewport-relative even when the body has a transform.
    const bodyStyle=getComputedStyle(document.body);
    const transformed=[bodyStyle.transform,bodyStyle.filter,bodyStyle.perspective].some(x=>x&&x!=="none");
    (transformed?document.documentElement:document.body).appendChild(host);
    const $ = key => root.getElementById("pip-"+key);
    const body=$("body"),face=$("face"),heart=$("heart"),ground=$("ground");
    const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
    const smooth=x=>{x=cap(x,0,1);return x*x*(3-2*x);};
    const blend=(a,b,t)=>a+(b-a)*t;
    const rand=(a,b)=>a+Math.random()*(b-a);
    const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const round=x=>Math.round(x*100)/100;
    const xy=(x,y)=>"translate("+round(x)+" "+round(y)+")";
    const rot=a=>" rotate("+round(a)+")";
    const trans=(g,t)=>g.setAttribute("transform",t);
    const rad=Math.PI/180;
    const pi=Math.PI;
    const sides=[-1,1].map(r=>{
      const name=r<0?"left":"right";
      return {r,arm:$(name+"-arm"),leg:$(name+"-leg"),eye:$(name+"-eye"),foot:{x:0,y:0},lift:0};
    });
    const pointer={x:0,y:0,valid:false,moved:0,armed:false,anchorX:0,anchorY:0};
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const ctl=new AbortController();
    const on=(target,name,fn)=>target.addEventListener(name,fn,{passive:true,signal:ctl.signal});
    const here={x:0,y:0};
    let w,h,s,box,edgeInset,phase="hello",since=0,clock=0,restUntil=0;
    let goal=null,step=null,footIndex=1,firstStep=true,heading=1,walking=0,sway=0,lift=0;
    let visit=null, chosen=1, nextVisit=0, touch=null, taps=0, reach=0, reachPoint=null, reachStart=null, reachingSide=1;
    let blinkTime=2.3, gazeX=0,gazeY=0,frame=0,last=0,paused=motion.matches,removed=false, greeting=1;
    let extents={x:0,y:0,width:0,height:0};
    let scrollAt=-Infinity,previousScroll=window.scrollY||0,scrollOffset=0;
    const interactive="a,button,input,select,textarea,summary,video,audio,nav,[role=button],[role=dialog],[role=link],[contenteditable],[data-pip-ignore],.project-stack,.project-folder,.roadmap-mobile-folders,#sensoryCharacter,#sidebar,.drawer";
    const blankExclude=interactive+",p,li,h1,h2,h3,h4,h5,h6,img,canvas,svg,iframe";
    function state(name){
      phase=name;since=clock;host.dataset.state=name;
    }
    function limit(p){
      return {x:cap(p.x,box.l,box.r), y:cap(p.y,box.t,box.b)};
    }
    const footHome=(idx,base=here)=>({x:base.x+sides[idx].r*37*s,y:base.y+157*s});
    function plant(){
      step=null;firstStep=true;
      sides.forEach((side,i)=>{side.foot=footHome(i);side.lift=0;});
    }
    function layout(){
      w=host.clientWidth||innerWidth;h=host.clientHeight||innerHeight;
      const desired=cap(wantedHeight || 108,50,400);
      edgeInset=Math.min(75,w*.085,h*.085);
      s=Math.max(.01,Math.min(Math.min(desired,w<741?82:w<1050?96:desired)/336,(w-2*edgeInset)/330,(h-2*edgeInset)/390));
      // Reserve the full animated silhouette, including a raised arm and swinging foot.
      const mx=edgeInset+160*s,mt=edgeInset+180*s;
      box={l:mx,r:w-mx,t:mt,b:h-edgeInset-206*s};
      Object.assign(here,home());
      if(w<1||h<1)return;
      Object.assign(here,limit(here));plant();
    }
    function resize(){
      const oldW=w,oldH=h;
      if(host.clientWidth===oldW && host.clientHeight===oldH)return;
      layout();refreshAt=-1;
      visit=goal=touch=reachPoint=null;reach=walking=lift=sway=0;
      pointer.valid=false;pointer.armed=false;
      state("rest");restUntil=clock+.5;render(0);
    }
    // Walk a short beat in the vacant lower margin. Keep touch layouts docked.
    function home(){
      return limit({x:(Number.isFinite(leftInset)?leftInset:16)+118*s,
        y:h-196*s-(Number.isFinite(bottomInset)?bottomInset:14)});
    }
    const portrait=document.querySelector("#photo img");
    let portraitBox=null,nextPat=0,checkPatAt=0,patPoint=null;
    let obstacles=[], refreshAt=-1;
    function free(p){
      if(clock>=refreshAt){
        portraitBox=portrait?.getBoundingClientRect();
        obstacles=[...document.querySelectorAll('main p, main h2, main h3, main a, main img, main table, #photo > *, #cabinet, #sensoryCharacter, #open-menu, .news-content, .publication-list-custom, .photo-frame, #neuro-footer svg')]
          .map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.bottom>=0&&r.top<h);
        refreshAt=clock+.55;
      }
      return !obstacles.some(r=>p.x+110*s>r.left && p.x-110*s<r.right && p.y+169*s>r.top && p.y-162*s<r.bottom);
    }
    function safeRoute(end){
      const count=Math.ceil(dist(here,end)/24);
      for(let i=1;i<=count;i++){
        if(!free({x:blend(here.x,end.x,i/count),y:blend(here.y,end.y,i/count)}))return false;
      }
      return true;
    }
    let nextWave=rand(30,60);
    function photoEdge(){
      if(!portraitBox?.width || !portraitBox.height)return null;
      const cx=portraitBox.left+portraitBox.width/2,cy=portraitBox.top+portraitBox.height/2;
      const side=cx>here.x?1:-1;
      const dx=here.x+side*55*s-cx,dy=here.y-36*s-cy;
      const angle=Math.atan2(dy,dx);
      const x=cx+Math.cos(angle)*portraitBox.width/2,y=cy+Math.sin(angle)*portraitBox.height/2;
      if(x<edgeInset+17*s||x>w-edgeInset-17*s||y<edgeInset+17*s||y>h-edgeInset-17*s)return null;
      return {x,y,side};
    }
    function stroll(returning=false){
      const anchor=home();
      
      let p=anchor;
      for(let i=0;i<18;i++){
        const a=rand(0,2*pi),d=rand(60,230);
        const candidate=returning?anchor:limit({x:here.x+Math.cos(a)*d,y:here.y+Math.sin(a)*d});
        if(dist(here,candidate)>24 && safeRoute(candidate)){p=candidate;break;}
        p=here;
      }
      if(dist(here,p)<6){rest(rand(3.5,5));return;}
      goal=p;state("walk");
    }
    function dock(p,hand){
      // Stand to one side of the pointer. At the edges, lift or lower the flexible arm.
      const y=cap(p.y+24*s,box.t,box.b);
      const dy=Math.abs(p.y-y)/s;
      const dx=160-24*smooth((dy-40)/135);
      return limit({x:p.x-hand*dx*s,y});
    }
    function chooseHand(p){
      const score=r=>{
        const q=dock(p,r);
        const room=(p.x-q.x)*r/s;
        return dist(here,q)+Math.max(0,98-room)*s*7;
      };
      if(Math.abs(score(1)-score(-1))<3)return heading;
      return score(1)<score(-1)?1:-1;
    }
    function come(x,y,follow=false,panelVisit=false){
      if(paused||removed||!Number.isFinite(x)||!Number.isFinite(y))return;
      const reachInset=edgeInset+20*s;
      if(x<reachInset||x>w-reachInset||y<reachInset||y>h-reachInset)return;
      if(visit && !follow && dist(visit,{x,y})<6)return;
      visit={x,y,follow,panelVisit,clicked:false,started:clock};
      chosen=chooseHand(visit);
      goal=dock(visit,chosen);
      pointer.armed=false;nextVisit=clock+interval;
      state("approach");
    }
    function rest(secs){
      goal=null;visit=null;restUntil=clock+secs;state("rest");
    }
    function withdraw(wait=.5){
      visit=null;goal=null;
      nextVisit=clock+rand(15,30);
      state("withdraw");restUntil=clock+wait;
    }
    function completeTouch(){
      state("touch");taps++;host.dataset.touches=taps;
      touch={time:clock,x:visit.x,y:visit.y};
    }
    // A planted foot keeps its screen position. The other swings past the hip
    // to the next foothold, then the weight transfers to it.
    function planStep(){
      const remaining=goal?dist(here,goal):0;
      const close=remaining<.8;
      let ux=close?0:(goal.x-here.x)/remaining,uy=close?0:(goal.y-here.y)/remaining;
      if(firstStep&&!close)footIndex=ux>0?1:0;
      if(close){
        const a=dist(sides[0].foot,footHome(0)), b=dist(sides[1].foot,footHome(1));
        if(Math.max(a,b)<1.4*s) {plant();return false;}
        footIndex=a>b?0:1;
      }
      const fast=phase==="approach";
      const hustle=fast?smooth((remaining-300)/520):0;
      const stride=(fast?54+10*hustle:44)*s/(1+.50*Math.abs(uy));
      const d=Math.min(remaining,stride*(firstStep ? .54 : 1));
      const end={x:here.x+ux*d,y:here.y+uy*d};
      const lead=close?0:Math.min(Math.max(0,remaining-d)*.52,stride*.49);
      const landing=footHome(footIndex,end);
      // Widen the tracks for a side-step so the feet pass visibly apart.
      const spread=(fast?12+5*hustle:8)*s*Math.abs(ux)*cap(lead/(8*s),0,1);
      landing.x+=sides[footIndex].r*spread*.54;
      landing.x+=ux*lead;landing.y+=uy*lead;
      if(Math.abs(ux)>.1)heading=Math.sign(ux);
      let period=fast?cap(54*s/222,.084,.206):cap(44*s/73,.14,.32);
      if(fast)period*=2*(1-.20*hustle);
      if(close)period=.14;
      step={i:footIndex,from:{...here},to:end,boot:{...sides[footIndex].foot},landing,ux,uy,
        age:0,dur:period,settling:close,first:firstStep};
      firstStep=false;
      return true;
    }
    function advance(dt){
      if(!step&&!planStep())return false;
      const st=step,leg=sides[st.i];
      st.age+=dt;
      const u=cap(st.age/st.dur,0,1),f=smooth(u),arc=Math.sin(pi*u);
      const travel=st.first?u*u*(2-u):u;
      here.x=blend(st.from.x,st.to.x,travel);here.y=blend(st.from.y,st.to.y,travel);
      leg.foot.x=blend(st.boot.x,st.landing.x,f);
      leg.foot.y=blend(st.boot.y,st.landing.y,f);
      leg.lift=(st.settling?9:24)*arc;
      lift=arc*(st.settling?3:8);
      sway=leg.r*Math.cos(pi*u)*(st.settling?(1-u):1);
      if(u>=1){step=null;footIndex=1-st.i;leg.lift=0;}
      return true;
    }
    function think(dt){
      if(phase==="pat"){
        const age=clock-since;
        reach=smooth(age/.28)*(1-smooth((age-1.02)/.3));
        const liftOff=age<.32?0:Math.sin(pi*cap((age-.32)/.56,0,1))**2;
        reachPoint={x:patPoint.x-patPoint.side*18*s*liftOff,y:patPoint.y-36*s*liftOff};
        if(age>=1.32){
          reach=0;
          if(visit?.panelVisit && pointer.valid && dist(pointer,visit)<=12)state("ready");
          else rest(1.4);
        }
        return;
      }
      if(clock>=nextPat && clock>=checkPatAt && !reach &&
         (phase==="rest"||phase==="walk"||(phase==="ready"&&!visit?.clicked))){
        checkPatAt=clock+.12;
        free(here);
        const edge=photoEdge();
        if(edge && dist({x:here.x+55*s*edge.side,y:here.y-36*s},edge)<138*s &&
           (edge.x-here.x)*edge.side>78*s){
          patPoint=edge;reachingSide=edge.side;goal=null;plant();walking=sway=lift=0;
          nextPat=clock+18;state("pat");return;
        }
      }
      if(pointer.panel && pointer.valid && pointer.armed && clock-pointer.moved>.15 &&
          !visit && !reach && !document.getSelection()?.toString()){
        come(pointer.x,pointer.y,true,true);
        pointer.armed=false;
      }
      if(phase==="ready" && visit?.panelVisit){
        if(!pointer.valid || !pointer.panel || dist(pointer,visit)>12)rest(.2);
        else if(visit.clicked){
          state("reach");reachingSide=chosen;reachStart={...visit};reachPoint={...visit};
        }
      }
      if(!step && goal && free(here) && !safeRoute(goal)){withdraw();plant();}
      if(visit && (document.getSelection()?.toString() || document.activeElement?.matches("input,textarea"))){withdraw();plant();}
      if((phase==="rest"||phase==="walk"||phase==="hello")&&pointer.valid&&!pointer.panel&&
          clock>=nextVisit&&clock-pointer.moved>1.02&&pointer.armed&&clock>1.1){
        const target=dock(pointer,chooseHand(pointer));
        if(!window.getSelection()?.toString() && !document.activeElement?.matches("textarea,input") && dist(here,target)<300 && safeRoute(target))come(pointer.x,pointer.y,true);
        else pointer.armed=false;
      }
      if(visit?.follow && (phase==="approach"||phase==="reach")){
        if(!pointer.valid || dist(pointer,visit)>12 || clock-visit.started>10){
          if(phase==="reach")withdraw();else rest(.5);
        }else{
          const diff=phase==="reach"?dist(pointer,reachStart):0;
          if(phase==="reach"&&diff>38*s){
            state("approach");chosen=chooseHand(pointer);
          }

          if(phase==="approach"){
            if((pointer.x-here.x)*chosen < -12*s || (pointer.x-dock(pointer,chosen).x)*chosen < 95*s)
              chosen=chooseHand(pointer);
            goal=dock(visit,chosen);
          }
        }
      }
      if(phase==="rest" && clock>nextWave){greeting=1;nextWave=clock+rand(30,60);}
      if(phase==="hello"&&clock>3.1)stroll();
      if(scrollAt>0&&clock-scrollAt>.18&&!visit&&!step&&(phase==="rest"||phase==="hello")){
        const anchor=home();
        const p=limit({x:anchor.x,y:anchor.y+(scrollOffset<0?-92*s:0)});
        if(!free(here)){
          const exits=Array.from({length:32},()=>limit({x:rand(box.l,box.r),y:rand(box.t,box.b)})).filter(free).sort((a,b)=>dist(a,here)-dist(b,here));
          if(exits.length){goal=exits[0];state("walk");}
        }else if(safeRoute(p)&&dist(here,p)>6){goal=p;state("walk");}
        scrollAt=-Infinity;
      }
      if(phase==="rest"&&clock>restUntil)stroll();
      if((phase==="walk"||phase==="approach"||step) && (step||reach<=0)){
        if(!advance(dt)){
          if(phase==="approach"&&visit){
            if(!visit.follow || clock-pointer.moved>.12){
              goal=null;state(visit.panelVisit&&!visit.clicked?"ready":"reach");reachingSide=chosen;
              reachStart={x:visit.x,y:visit.y};reachPoint={...reachStart};
            }
          }else if(phase==="walk")rest(rand(3.5,6.4));
        }
      }
      if(phase==="reach"&&visit){
        reachPoint={x:visit.x,y:visit.y};
        reach=smooth((clock-since)/.36);
        if(reach>=1)completeTouch();
      }else if(phase==="touch"){
        reach=1;
        if(clock-since>.45)withdraw();
      }else {
        reach=Math.max(0,reach-dt*3.15);
        if(phase==="withdraw"&&clock>=restUntil){
          stroll(true);
        }
      }
      walking=blend(walking,step?1:0,1-Math.exp(-dt*18));
      if(!step){sway*=Math.exp(-dt*16);lift*=Math.exp(-dt*16);}
    }
    function render(dt){
      const X=here.x,Y=here.y;
      svg.style.transform="translate3d("+round(X-240*s)+"px,"+round(Y-230*s)+"px,0) scale("+s+")";
      const t=clock;
      greeting=Math.max(0,greeting-dt*(phase==="hello" ? (t>1.35?1/.54:0) : 3.8));
      const wave=smooth(greeting);
      const greet=wave*Math.sin(t*10.3);
      const eventAge=touch?t-touch.time:100;
      const joy=touch?Math.max(0,Math.sin(pi*cap(eventAge/.95,0,1))):0;
      // One flat heart follows a completed high five. Anchor it to the contact
      // point in viewport coordinates even after Pip starts walking away.
      if(touch&&eventAge<1.24){
        const u=cap((eventAge-.065)/1.155,0,1);
        const radius=cap(34*s,9,16);
        const gap=radius+6;
        const slide=(2-u)*u*radius*2.7;
        const x=cap(touch.x,gap,w-gap);
        const y=cap(touch.y<gap*4 ? touch.y+gap+6+slide : touch.y-gap-6-slide,gap,h-gap);
        const scale=(radius/(10*s))*(.72+.28*smooth(u/.17));
        trans(heart,xy((x-X)/s,(y-Y)/s)+" scale("+round(scale)+")");
        heart.setAttribute("opacity",round(smooth(u/.11)*(1-smooth((u-.58)/.42))));
      }else if(heart.getAttribute("opacity")!=="0"){
        heart.setAttribute("opacity","0");
      }
      const breathing=Math.sin(t*3.1);
      const bodyY=-(lift+1.5*breathing)-2.8*joy;
      const lean=heading*walking*2.2 + 4.4*sway*walking + reachingSide*reach*3.4;
      const bodyX=reachingSide*reach*4 - 3.2*sway*walking;
      trans(body,xy(bodyX,bodyY)+rot(lean));
      const cosa=Math.cos(lean*rad),sina=Math.sin(lean*rad);
      const onBody=(x,y)=>({x:bodyX+x*cosa-y*sina,y:bodyY+x*sina+y*cosa});
      const look=visit || (pointer.valid?pointer:goal);
      const vx=look?look.x-X:0,vy=look?look.y-Y+100*s:0;
      const norm=Math.max(Math.hypot(vx,vy),80*s);
      const g=1-Math.exp(-dt*9.5);
      // Keep the face near the middle of the capsule in both directions.
      gazeX=blend(gazeX,vx/norm*7,g);gazeY=blend(gazeY,vy/norm*3,g);
      const tilt=cap(-.36*lean+chosen*joy,-1.5,1.5);
      trans(face,xy(gazeX,-100+gazeY)+rot(tilt));
      if(t>blinkTime+.17)blinkTime=t+rand(2.1,5);
      const blink=t<blinkTime?0:Math.sin(pi*cap((t-blinkTime)/.17,0,1));
      
      // The feet stay planted through the support phase. A rounded rectangle
      // connects each moving hip to its ankle without outlines or separate shoes.
      trans(ground,"scale("+round(1-.016*lift)+" 1)");
      for(const side of sides){
        const {r,foot}=side,hip=onBody(37*r,66);
        const fx=(foot.x-X)/s,fy=(foot.y-Y)/s-side.lift;
        const dx=fx-hip.x,dy=fy-hip.y;
        const n=Math.hypot(dx,dy);
        side.leg.setAttribute("x","-17");side.leg.setAttribute("y","-17");
        side.leg.setAttribute("height",round(n+34));
        trans(side.leg,xy(hip.x,hip.y)+rot(-Math.atan2(dx,dy)/rad));
        trans(side.eye,"scale(1 "+round(Math.max(.04,1-blink*.97))+")");
      }
      // Both arms stay in the same group behind the shell. Swing outwards
      // instead of crossing the torso when the direction of travel changes.
      let left=-113,right=113,top=bodyY-162,bottom=174;
      for(const side of sides){
        const {r,arm}=side;
        const shoulder=onBody(r*55,-36);
        const swing=walking*r*sway;
        let hx=bodyX+r*(100+10*swing+1.7*breathing);
        let hy=bodyY+53-10*Math.abs(swing)+swing*12;
        let bend=r*21.5,arc=-13.5;
        if(r===1&&wave>0){
          hx=blend(hx,127+greet*11,wave);hy=blend(hy,-94+Math.sin(t*9+1)*4,wave);
          bend=blend(bend,30,wave);arc=blend(arc,44,wave);
        }
        if(r===reachingSide && reachPoint && reach>0){
          const px=(reachPoint.x-X)/s,py=(reachPoint.y-Y)/s;
          const dx=px-shoulder.x,dy=py-shoulder.y;
          const n=Math.max(1,Math.hypot(dx,dy));
          const q=1-Math.min(9/n,.18);
          hx=blend(hx,shoulder.x+dx*q,reach)+r*12*Math.sin(pi*reach);
          hy=blend(hy,shoulder.y+dy*q,reach)-25*Math.sin(pi*reach);
          bend=blend(bend,r*8,reach);arc=blend(arc,18,reach);
        }
        const cx=(shoulder.x+hx)*.5+bend,cy=(shoulder.y+hy)*.5+arc;
        left=Math.min(left,hx-17);right=Math.max(right,hx+17);
        top=Math.min(top,hy-17);bottom=Math.max(bottom,hy+17);
        arm.setAttribute("d","M"+round(shoulder.x)+" "+round(shoulder.y)+
          "Q"+round(cx)+" "+round(cy)+" "+round(hx)+" "+round(hy));
      }
      const x=Math.max(0,X+left*s),y=Math.max(0,Y+top*s);
      extents={x,y,width:Math.min(w,X+right*s)-x,height:Math.min(h,Y+bottom*s)-y};
    }
    function run(ms){
      frame=0;
      if(removed||paused||document.hidden)return;
      const dt=last?cap((ms-last)/1000,0,.055):1/60;
      clock+=dt;last=ms;think(dt);render(dt);schedule();
    }
    function schedule(){
      if(!paused&&!document.hidden&&!removed&&!frame)frame=requestAnimationFrame(run);
    }
    function stop(){cancelAnimationFrame(frame);frame=0;last=0;}
    function pause(){paused=true;forget();stop();plant();reach=0;touch=null;rest(2);render(0);}
    function resume(){if(removed)return;paused=false;schedule();}
    function destroy(){
      removed=true;stop();ctl.abort();host.remove();delete window.PipWalker;
    }
    function track(e){
      if(paused || e.pointerType==="touch" || e.buttons || e.isPrimary===false)return;
      const x=e.clientX,y=e.clientY;
      if(e.target?.closest?.("[data-pip-anchor]"))return;
      pointer.panel=w>900 && !!e.target?.closest?.(".profile-column");
      if(e.target?.closest?.(pointer.panel?interactive:blankExclude)){
        pointer.valid=false;pointer.armed=false;return;
      }
      // Ignore Chromium's synthetic top-left hover before the first real movement.
      if(!pointer.valid && x===0 && y===0)return;
      if(!pointer.valid || Math.hypot(x-pointer.anchorX,y-pointer.anchorY)>6){
        pointer.moved=clock;pointer.anchorX=x;pointer.anchorY=y;pointer.armed=true;
      }
      pointer.x=x;pointer.y=y;pointer.valid=true;
    }
    function forget(){
      pointer.valid=false;pointer.armed=false;
    }
    on(document,"pointermove",track);
    on(document.documentElement,"pointerleave",forget);
    on(window,"blur",forget);
    on(document,"pointerdown",e=>{
      if(!(e.pointerType==="mouse" && pointer.panel && e.button===0 && e.target.closest(".profile-column") && !e.target.closest(interactive)))forget();
    });
    on(document,"click",e=>{
      if(paused||w<=900||e.detail===0||e.button!==0||!e.target.closest(".profile-column")||
          e.target.closest(interactive)||document.getSelection()?.toString())return;
      if(phase==="reach"||phase==="touch")return;
      track(e);
      if(!visit?.panelVisit || dist(visit,{x:e.clientX,y:e.clientY})>12)come(e.clientX,e.clientY,true,true);
      if(visit?.panelVisit)visit.clicked=true;
    });
    on(document,"pointerup",e=>{
      if(e.pointerType==="touch"&&!paused&&!e.target.closest(blankExclude)&&clock>=nextVisit){
        const target={x:e.clientX,y:e.clientY};
        if(dist(here,target)<210 && safeRoute(dock(target,chooseHand(target))))come(target.x,target.y);
      }
    });
    on(document,"pointercancel",forget);
    on(window,"resize",resize);
    on(document,"visibilitychange",()=>{if(document.hidden){stop();forget();}else schedule();});

    on(window,"scroll",()=>{
      if(phase==="pat"){reach=0;rest(.5);}
      const y=window.scrollY||0;
      scrollOffset=y-previousScroll;previousScroll=y;
      if(paused)return;
      refreshAt=-1;forget();scrollAt=clock;
      if(visit?.follow){withdraw(.35);nextVisit=clock+2;}
    });
    window.PipWalker={
      call:(x,y)=>come(x,y,false),getBounds:()=>({...extents}),
      pause,resume,destroy,get paused(){return paused;}
    };
    layout();state("hello");render(0);
    schedule();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();
