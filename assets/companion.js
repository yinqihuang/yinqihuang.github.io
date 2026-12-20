(() => {
  const byId = id => document.getElementById(id);
  const panel = byId('pip-chat');
  const thought = byId('pip-thought');
  const launchers = [byId('pip-hit')];
  const pause = byId('pip-pause');
  let opener;
  function positionChat() {
    if (panel.hidden) return;
    const robot = byId('pip-float').getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0;
    const height = viewport?.height || innerHeight;
    const mobile = innerWidth < 600;
    const bottomGap = 16;
    panel.style.setProperty('--available', (height - bottomGap - 12) + 'px');
    const x = mobile ? (innerWidth - panel.offsetWidth)/2 :
      Math.max(12, Math.min(robot.right + panel.offsetWidth + 12 < innerWidth ? robot.right + 12 : robot.left-panel.offsetWidth-12, innerWidth - panel.offsetWidth - 12));
    const y = mobile ? Math.max(top+12,Math.min(robot.top-panel.offsetHeight-8,top+height-panel.offsetHeight-bottomGap)) :
      Math.max(top + 12, Math.min(robot.top - 32, top + height - panel.offsetHeight - 12));
    panel.style.left = x + 'px';
    panel.style.top = y + 'px';
    panel.style.setProperty('--tip-x', (x - 15) + 'px');
    panel.style.setProperty('--tip-y', Math.max(y + 12, Math.min(robot.top + 16,y + panel.offsetHeight - 24)) + 'px');
  }
  function toggleChat(open, button) {
    panel.hidden = !open;
    thought.hidden = true;
    seen = true;
    syncMotion();
    launchers.forEach(el => el.setAttribute('aria-expanded', String(open)));
    if (open) {
      opener = button;
      positionChat();
      (byId('paperChatInput').disabled ? byId('pip-close') : byId('paperChatInput')).focus({preventScroll:true});
    } else opener?.focus({preventScroll:true});
  }
  launchers.forEach(el => el.addEventListener('click', () => toggleChat(panel.hidden, el)));
  byId('pip-close').onclick = () => toggleChat(false);
  document.addEventListener('keydown', e => {if(e.key === 'Escape' && !panel.hidden) toggleChat(false)});
  new ResizeObserver(positionChat).observe(panel);
  window.visualViewport?.addEventListener('resize',positionChat);
  window.visualViewport?.addEventListener('scroll',positionChat);
  const nav=byId('sidebar'),menu=byId('open-menu'),viewer=byId('figure-view');
  const motion=matchMedia('(prefers-reduced-motion:reduce)');
  const layer=byId('pip-float'),hit=byId('pip-hit');
  let stopped=motion.matches,seen=false,hovering=false,closing;
  function syncMotion(){
    const walker=window.PipWalker;
    document.documentElement.classList.toggle('still-pip',stopped);
    pause.textContent=stopped?'Resume motion':'Pause motion';
    pause.setAttribute('aria-pressed',String(stopped));
    const park=stopped||nav.open||viewer.open||!panel.hidden||hovering||hit.matches(':focus-visible');
    if(walker && walker.paused!==park){if(park)walker.pause();else walker.resume();}
  }
  pause.onclick=()=>{stopped=!stopped;syncMotion()};
  motion.addEventListener('change',()=>{stopped=motion.matches;syncMotion()});
  viewer.addEventListener('toggle',syncMotion);
  menu.onclick=()=>{
    clearTimeout(closing);
    if(!panel.hidden)toggleChat(false);
    nav.showModal();nav.getBoundingClientRect();nav.classList.add('show');
    menu.setAttribute('aria-expanded','true');syncMotion();
  };
  function closeNav(){
    nav.classList.remove('show');menu.setAttribute('aria-expanded','false');
    clearTimeout(closing);closing=setTimeout(()=>{nav.close();menu.focus({preventScroll:true});syncMotion()},stopped?0:230);
  }
  byId('close-menu').onclick=closeNav;
  matchMedia('(min-width:901px)').addEventListener('change',event=>{
    if(event.matches && nav.open)closeNav();
  });
  const topbar=byId('navbar');
  let previousY=scrollY;
  window.addEventListener('scroll',()=>{
    topbar.style.top=scrollY>previousY && !topbar.contains(document.activeElement)?-topbar.offsetHeight+'px':'0';
    previousY=scrollY;
  },{passive:true});
  topbar.addEventListener('focusin',()=>{topbar.style.top='0'});
  nav.addEventListener('cancel',e=>{e.preventDefault();closeNav()});
  nav.addEventListener('click',e=>{if(e.target.closest('a') || (e.target===nav&&e.clientX<nav.getBoundingClientRect().left))closeNav()});
  const destinations=[...nav.querySelectorAll('a[href^="#"]')];
  const activeNav=()=>{
    let current=destinations[0];
    for(const a of destinations)if(document.querySelector(a.hash).getBoundingClientRect().top<innerHeight*.45)current=a;
    for(const a of destinations){if(a===current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
  };
  new IntersectionObserver(activeNav,{rootMargin:'0px 0px -50%'}).observe(document.querySelector('main'));
  window.addEventListener('scroll',activeNav,{passive:true});
  hit.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'&&!['approach','reach','touch'].includes(document.querySelector('[data-pip-walker]')?.dataset.state)){hovering=true;syncMotion()}
  });
  hit.addEventListener('pointerleave',()=>{hovering=false;syncMotion()});
  hit.addEventListener('focus',syncMotion);hit.addEventListener('blur',()=>requestAnimationFrame(syncMotion));
  let nextThought=performance.now()+9000,until=0;
  function place(now){
    const walker=window.PipWalker;
    if(walker){
      const b=walker.getBounds();
      layer.style.transform='translate('+b.x+'px,'+b.y+'px)';
      layer.style.width=b.width+'px';layer.style.height=b.height+'px';
      const idle=['rest','hello'].includes(document.querySelector('[data-pip-walker]').dataset.state);
      if(!seen && idle && !nav.open && !viewer.open && now>nextThought){
        until=now+3500;nextThought=now+65000+Math.random()*25000;
      }
      thought.hidden=seen||!idle||now>until||nav.open||viewer.open;
      thought.style.left=b.x+170>innerWidth?'auto':'45%';
      thought.style.right=b.x+170>innerWidth?'10%':'auto';
      thought.style.bottom=b.y<45?'auto':'100%';
    }
    requestAnimationFrame(place);
  }
  thought.onclick=()=>toggleChat(true,hit);
  document.addEventListener('DOMContentLoaded',()=>{syncMotion();place(performance.now());activeNav()});
})();
