const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const birds=[
 ['Eagle',22,440,'Catch a thermal and watch the streets turn into fine lines beneath you.'],
 ['Falcon',33,220,'Bank past the towers of Kharadi in the fastest wings in the game.'],
 ['Crow',16,115,'Take the long way home. Turn down a lane and see where it leads.'],
 ['Pigeon',19,65,'Skim the rooftops and slip around tight corners at street level.']
];
let current=0;
function choose(i){
 current=(i+4)%4;
 const [name,speed,height,bio]=birds[current];
 $('#species').textContent=$('#birdName').textContent=name;
 $('#speed').textContent=speed+' m/s';$('#alt').textContent=height+' m';$('#bio').textContent=bio;
 $('#specimen').className='portrait '+name.toLowerCase();
 all('#wings>div').forEach((el,j)=>el.hidden=j!==current);
 all('.tabs button').forEach((el,j)=>el.setAttribute('aria-pressed',j===current));
 all('.ticks i').forEach((el,j)=>el.classList.toggle('on',j===current));
}
choose(0);
all('[data-step]').forEach(b=>b.onclick=()=>choose(current+Number(b.dataset.step)));
all('.tabs button').forEach((b,i)=>b.onclick=()=>choose(i));
let swipe;
$('#stage').onpointerdown=e=>swipe=e.clientX;
$('#stage').onpointerup=e=>{if(Math.abs(swipe-e.clientX)>45)choose(current+Math.sign(swipe-e.clientX))};
function menu(open){$('#links').classList.toggle('open',open);$('#menu').setAttribute('aria-expanded',open)}
document.addEventListener('click',e=>menu(!!e.target.closest('#menu')&&!$('#links').classList.contains('open')));
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
const places=[
 ['Unity-Centre','Shaniwar Wada','Choose Crow at Shaniwar Wada. Pass over the fort gates, then follow the river as it curves through the old city.'],
 ['Unity-East','Kharadi','Launch at Kharadi · Five WTC towers. Try a wide turn around EON IT Park and look for BNY beyond the towers.'],
 ['Vetal-Tekdi','Vetal Tekdi','Start as an eagle at Vetal Tekdi. Ride along the ridge and watch the city spread out on either side.'],
 ['west.webp','Hinjewadi','Choose Hinjewadi · Phase 2 and follow the wide roads between office parks toward the hills.'],
 ['Sarasbaug','Sarasbaug','Start as a pigeon at Sarasbaug. Take a low lap around the green, then climb for a view of the surrounding neighborhoods.'],
 ['Pune-Overflight','The river','Launch from Shaniwar Wada as an eagle, gain height and follow the river east. Look for the bridges linking the two banks.']
];
const filmURL=matchMedia('(pointer:coarse)').matches||navigator.connection?.saveData?'assets/pune-touch.mp4?v=5':'assets/pune60.mp4?v=5';
const popup=$('#popup'),content=$('#content'),reel=$('#reel');
let inView=false,stopped=reduce.matches||matchMedia('(pointer:coarse)').matches||!!navigator.connection?.saveData;
function playReel(){
 if(!inView||stopped||popup.open||document.hidden){reel.pause();return}
 if(!reel.src)reel.src=filmURL;
 reel.play().catch(()=>{if(inView&&!popup.open&&reel.paused)stop(true)});
}
function stop(flag){stopped=flag;$('#pause').textContent=flag?'▶':'Ⅱ';$('#pause').setAttribute('aria-label',flag?'Play preview':'Pause preview');playReel()}
stop(stopped);
$('#pause').onclick=()=>stop(!stopped);
document.addEventListener('visibilitychange',playReel);
function show(body,info=false){
 popup.classList.toggle('info',info);content.innerHTML=body;popup.showModal();popup.scrollTop=0;playReel();
}
$('.dismiss').onclick=()=>popup.close();
popup.onclick=e=>{if(e.target===popup)popup.close()};
popup.onclose=()=>{content.replaceChildren();playReel()};
$('[data-film]').onclick=()=>show('<video poster="assets/flight.webp?v=5" src="'+filmURL+'" autoplay muted controls playsinline aria-label="Thermal gameplay preview"></video>');
$('#credits').onclick=()=>show(`<article><h3>Behind Thermal</h3><p>Flight footage rendered in the Three.js game with a scripted camera path. Gallery screenshots from the Unity edition. The bird portraits are AI-generated artwork for this site.</p><p>Map data © OpenStreetMap contributors, OpenFreeMap, OpenMapTiles and Overture Maps. Terrain by Mapzen. Satellite heights from Google Open Buildings Temporal, 2023. Imagery includes modified Sentinel-2 cloudless © EOX, CC BY-NC-SA 4.0. Façade photos by DesiBoy101, Sitaram Sagare and Deepak Patil via Wikimedia Commons. Two wall textures by skysign via Mapillary, CC BY-SA 4.0.</p><p><a href="sources.txt" target="_blank">Full data sources and licenses ↗</a></p><p>Type set in <a href="assets/inter-license.txt">Inter</a> and <a href="assets/instrumentserif-license.txt">Instrument Serif</a>.</p></article>`,true);
places.forEach(([file,name,tip],i)=>{
 const src='assets/'+(file.includes('.')?file:file+'.jpg');
 const card=document.createElement('button');card.className='card';
 card.innerHTML=`<img loading="lazy" src="${src}" alt=""><span>${name}</span>`;
 card.onclick=()=>show(`<img src="${src}" alt="Thermal gameplay over ${name}"><article><h3>${name}</h3><p>${tip}</p><a class="pill dark" href="play/index.html">Open game <svg><use href="#go"/></svg></a></article>`);
 $('.photos').append(card);
 if(i<4)$('.floaters').insertAdjacentHTML('beforeend',`<img loading="lazy" alt="" src="${src}">`);
});
const gallery=$('.photos');
all('[data-slide]').forEach(b=>b.onclick=()=>{
 const d=+b.dataset.slide,max=gallery.scrollWidth-gallery.clientWidth;
 const dx=$('.card').offsetWidth+parseFloat(getComputedStyle(gallery).gap);
 gallery.scrollTo({left:d===1&&gallery.scrollLeft>=max-2?0:d===-1&&gallery.scrollLeft<2?max:gallery.scrollLeft+d*dx,behavior:reduce.matches?'instant':'smooth'});
});
const thought=$('.thought h2');
thought.innerHTML=thought.innerHTML.split('<br>').map(l=>'<span>'+l+'</span>').join('<br>');
const words=all('.thought span'), frame=$('.screen'), track=$('.track'), sticky=$('.sticky'),floaters=$('.floaters'),stage=$('#stage');
const clamp=x=>Math.max(0,Math.min(1,x));
function draw(){
 pending=false;
 if(reduce.matches)return;
 const h=innerHeight,y=scrollY;
 const t=thought.getBoundingClientRect(),r=track.getBoundingClientRect(),f=floaters.getBoundingClientRect();
 const p=clamp((h*.105-r.top)/(r.height-sticky.offsetHeight)*1.6);
 const zoom=Math.max(innerWidth/frame.offsetWidth,Math.min(2.15,sticky.offsetHeight/frame.offsetHeight))*1.09;
 frame.style.setProperty('--zoom',1+(zoom-1)*(1-p)**2);
 sticky.style.setProperty('--cap',clamp((p-.6)*2.5));
 words.forEach((el,i)=>el.style.setProperty('--seen',.13+.87*clamp((h*.85-t.top-i*t.height*.25)/(h*.2))));
 if(y<h*1.4)stage.style.setProperty('--lift',-Math.min(y*.082,55)+'px');
 if(f.top<h)floaters.style.transform='translateY('+(f.top/h-.2)*90+'px)';
}
let pending=false;
function schedule(){if(!pending){pending=true;requestAnimationFrame(draw)}}
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);document.fonts.ready.then(draw);
if(!reduce.matches)document.body.classList.add('motion');
reduce.onchange=()=>{document.body.classList.toggle('motion',!reduce.matches);stop(reduce.matches);if(reduce.matches){frame.removeAttribute('style');sticky.removeAttribute('style');stage.removeAttribute('style');floaters.removeAttribute('style')}draw()};
const observer=new IntersectionObserver(entries=>entries.forEach(e=>{
 if(e.target===frame){inView=e.isIntersecting;playReel()}
 else if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}
}),{threshold:.05});
observer.observe(frame);all('.reveal').forEach(el=>observer.observe(el));draw();
observer.observe(gallery);
all('.keys>div').forEach((el,i)=>el.style.setProperty('--i',i));
$('#home').addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||reduce.matches)return;
 stage.style.setProperty('--x',(e.clientX/innerWidth-.5)*18+'px');
 stage.style.setProperty('--y',(e.clientY/innerHeight-.5)*15+'px');
});
$('#home').onpointerleave=()=>{stage.style.setProperty('--x','0px');stage.style.setProperty('--y','0px')};
