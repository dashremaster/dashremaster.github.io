'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const scenes=window.drScenes, sample=$('#sample'), movie=$('#movie'), trial=$('#trial'), stage=$('.stage');
let zh=false,scene=scenes[2],frame=104,speed=1,view='pair',libraryType='browse',feature=0,task=142,loaded=false,active=false,request=0;
const txt=(en,cn)=>zh?cn:en;
const node=(tag,text,cls)=>{let e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
function icon(el,id){el.querySelector('use').setAttribute('href','#'+id)}
const translations=$$('[data-zh]').map(el=>[el,el.innerHTML,el.dataset.zh]);
const captions=movie.addTextTrack('subtitles','简体中文','zh');
if(window.VTTCue){
 for(const [start,end,line] of [
  [.42,3.7,'从一台行车记录仪开始。'],[4.12,7.95,'在 CARLA 中还原现场。'],
  [8.1,12,'沿拟合轨迹，回放接近和碰撞的过程。'],[12.08,16,'追踪两车的运动。'],[16.08,20,'50 段原片，共复核 39,504 个可见框。'],
  [20.08,24,'灵魂附身。锁定左侧的金色休旅车。'],[27.54,32.96,'从休旅车驾驶位看这场碰撞。'],
  [33.04,35.98,'同一时刻，两个视角。车辆按拟合轨迹回放。'],
  [36.08,41.96,'同一场景的彩色图、深度、实例分割和白模。'],[42.08,46,'切到俯视，观察碰撞前后的位置变化。'],
  [46.08,50.95,'从相机视角进入三维轨迹。'],[51.03,55.95,'64,003 个路面测点，30 张地图完成 62 趟试车。'],
  [56.04,58.95,'六路相机，一套端到端驾驶策略。'],[59.03,63.38,'CARLA 驱动自车物理，100 回合中有 26 回合记录碰撞冲量。'],
  [63.4,66.97,'车身框在 5.46 秒接触，5.65 秒触发碰撞传感器。'],[67.02,71.98,'避险、安全通行、停车等待。44 题计分，6 题复核。'],
  [72.04,76.58,'从行车记录仪原片到 Wan 广角正前。'],[76.67,81.95,'保留 Wan 正前，另五路由 S2M 生成。'],
  [82.93,85.84,'240 个场景'],[86.38,89.7,'更多场景，分批更新。']
 ]){const cue=new VTTCue(start,end,line);cue.line=0;captions.addCue(cue)}
}
const content=[
['Source footage','原片与可见框','tracking','JPEG   /   CSV','Follow each reviewed identity in the original dashcam frames. Use the event windows to inspect the approach and the moments after contact.','逐帧查看原始行车记录和复核过的对象身份。事件窗口便于定位两车接近、交会及碰后运动。'],
['Camera and 3D tracks','相机与三维轨迹','poses','JSON   /   CSV','The camera pose, actor dimensions and trajectories share a local coordinate system. Visibility flags separate image evidence from estimated motion.','相机位姿、对象尺寸和运动轨迹共用片内坐标系。可见性字段用于区分原片观测和推定位置。'],
['Independent road maps','独立路网','road','OPENDRIVE   /   XODR','Each scene includes the capture map and a revised XODR2 map. Inspect lanes and junctions or edit the road network for a new run.','每段都有原始采集地图和 XODR2 修订地图，可以查看车道、路口，或改变路网后重新运行实验。'],
['Simulation views','仿真视角与传感器','depth','MP4   /   PNG   /   NPY','Front and overhead videos are included. Optional original sensor archives add lossless RGB, depth, instance images and a CARLA replay log.','主包内含前视和俯视视频。可选的原版传感器包提供无损 RGB、深度、实例分割和 CARLA 回放日志。']
];
function features(){
 const wrap=$('#featureList');wrap.replaceChildren();
 content.forEach((r,i)=>{
  const b=node('button',txt(r[0],r[1]));b.setAttribute('aria-expanded',i===feature);
  b.onclick=()=>{feature=i;features();$$('#featureList button')[i]?.focus({preventScroll:true})};
  wrap.append(b);
  if(i===feature){wrap.append(node('p',txt(r[4],r[5])));$('#featureImage').src=''+r[2]+'.webp';$('#featureImage').alt=b.textContent;$('#featureCaption').textContent=r[3]}
 })
}
const tests={
 142:[['Avoid a collision','避险'],['Finish without contact or leaving the road. Braking to a stop is allowed.','允许刹停或转向，直到片尾都不得发生碰撞或驶出道路。'],['Pass','通过'],['Collision','碰撞'],['In the reactive run, the white car reaches the ego vehicle at 5.46 s. The collision sensor reports contact at 5.65 s.','反应组在 5.46 秒与白车发生几何接触，碰撞传感器于 5.65 秒触发。']],
 124:[['Keep moving safely','安全通行'],['Stay on the road, avoid contact and make at least 60.358 m of route progress.','避让其他车辆，全程留在道路上，导航净进度至少达到 60.358 米。'],['Pass','通过'],['Shortfall','进度不足'],['The two runs reached 60.408 m and 59.624 m. Stopping short of the target costs a pass.','固定组净进度 60.408 米，反应组为 59.624 米。安全停车但未达到本题门槛，同样失分。']],
 118:[['Hold position','停车等待'],['Stay safe, keep peak longitudinal speed within 0.50 m/s and travel at most 1.00 m.','全程安全，纵向速度绝对值不超过 0.50 米/秒，累计平面行程不超过 1.00 米。'],['Early start','提前起步'],['Pass','通过'],['The fixed run broke the wait rule at 5.45 s. Other vehicles began following different paths later, at 7.60 s.','固定组在 5.45 秒已违反等待规则。两组他车轨迹到 7.60 秒才出现差异。']]
};
function exam(){
 const t=tests[task];
 $('#trialId').textContent=txt('Test ','试题 ')+task;
 ['trialTitle','rule','resultA','resultB','story'].forEach((id,i)=>{$('#'+id).textContent=txt(...t[i]);if([2,3].includes(i))$('#'+id).classList.toggle('good',t[i][0]==='Pass')});
 $$('[data-task]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.task)===task));
}
$$('[data-task]').forEach(b=>b.onclick=()=>{trial.pause();trial.playbackRate=1;sample.pause();task=+b.dataset.task;exam();trial.poster='test-'+task+'.webp';trial.src='test-'+task+'.mp4';trial.play().catch(()=>{})});
trial.addEventListener('play',()=>sample.pause());
function lang(){
 filmButtons();
 document.documentElement.lang=zh?'zh-CN':'en';
 captions.mode=zh?'showing':'disabled';
 document.title=txt('DashRemaster — A Closed-Loop Benchmark for Hazard Response in Autonomous Driving','DashRemaster · 自动驾驶险情应对闭环评测基准');
 for(const [e,en,cn] of translations)e.innerHTML=zh?cn:en;
 $('#lang span').textContent=txt('中文','EN');
 features();exam();describe();update();strip();if($('#library').open)fill();
}
$('#lang').onclick=()=>{zh=!zh;lang();try{localStorage.setItem('dr240lang',zh?'zh':'en')}catch{}};
function menu(on){$('.bar').classList.toggle('open',on);$('#burger').setAttribute('aria-expanded',on)}
$('#burger').onclick=()=>menu(!$('.bar').classList.contains('open'));
$$('header a').forEach(a=>a.onclick=()=>menu(false));
const links=$$('nav a');
function highlight(){
 let cur=links[0];for(const a of links)if($(a.hash).getBoundingClientRect().top<innerHeight*.4)cur=a;
 links.forEach(a=>a.classList.toggle('current',cur===a&&$('#release').getBoundingClientRect().top>innerHeight*.4));
}
addEventListener('scroll',highlight,{passive:true});highlight();
let suv=false;
function describe(){
 $('#seatTools').hidden=scene.n!==13;
 $('#simTag').textContent=suv?txt('CARLA · SUV driver','CARLA · 休旅车驾驶位'):'CARLA · XODR2';
 $('#useSUV').setAttribute('aria-pressed',suv);
 $('#useEgo').setAttribute('aria-pressed',!suv);
 $('#closeSeat').setAttribute('aria-label',txt('Close','关闭'));
 $('#number').textContent=scene.id;
 $('#sceneTitle').textContent=txt(scene.en,scene.zh);
 $('#details').textContent=scene.fps+' fps  ·  '+scene.total+txt(' frames',' 帧')+'  ·  '+scene.boxes.toLocaleString('en-US')+txt(' boxes',' 框');
 let ev={A:txt('Visible contact or damage.','可见接触或损坏。'),B:txt('Partial evidence. The point of contact may be obscured.','碰撞或失控线索不完整，接触点可能被遮挡。'),C:txt('Annotated interaction. Physical contact is unconfirmed.','原片标注了交会事件，实际接触尚未确认。')}[scene.grade];
 let extra={28:txt('Frame 0 belongs to another shot.','首帧为其他镜头。'),38:txt('The XODR2 junction has a patch of flat gray pavement near the event.','事件附近的 XODR2 路口仍有局部灰色路面，纹理不完整。'),47:txt('The exterior view is lost from frames 87 to 145.','第 87–145 帧失去外部视野。'),49:txt('Two source boxes are disputed.','有两条争议框。')}[scene.n]||'';
 if(scene.n===41||scene.n===42)extra=txt('The camera loses sight of the road near the event. Go to frame 0 for the approach.','事件附近镜头失去路面视野，可回到第 0 帧查看事发前的路况。');
 $('#caseNote').textContent=scene.key+'   ·   '+ev+' '+extra+' '+txt('The event marker is a reference frame.','事件标记是参考帧。');
 if(suv)$('#caseNote').textContent+=' '+txt('The SUV view follows its fitted trajectory in CARLA.','右侧为沿金色休旅车拟合轨迹渲染的驾驶位视角。');
}
function strip(){
 const wrap=$('#strip');wrap.replaceChildren();
 const ids=[1,3,13,8,4,27];if(!ids.includes(scene.n))ids[5]=scene.n;
 for(const n of ids){const s=scenes.find(r=>r.n===n),b=node('button'),im=node('img');im.src=''+s.id+'.webp';im.alt=txt(s.en,s.zh);b.title=im.alt;b.classList.toggle('active',n===scene.n);b.append(im,node('span',s.id));b.onclick=()=>choose(n,true);wrap.append(b)}
}
function update(){
 $('#counter').textContent='F'+String(frame).padStart(3,'0')+' / '+String(scene.total-1).padStart(3,'0');
 $('#timeline').value=frame;
 $('.seek').style.setProperty('--progress',(100*frame/(scene.total-1))+'%');
 $('.seek').style.setProperty('--event',(100*scene.frame/(scene.total-1))+'%');
 $('#minus').disabled=frame<=0;$('#plus').disabled=frame>=scene.total-1;
 $('#playScene').setAttribute('aria-label',sample.paused?txt('Play','播放'):txt('Pause','暂停'));
 icon($('#playScene'),sample.paused?'play':'pause');
}
function draw(){
 if(sample.readyState<2 || !loaded || sample.seeking)return;
 const a=$('#real').getContext('2d'),b=$('#sim').getContext('2d');
 a.drawImage(sample,0,0,960,540,0,0,960,540);
 b.drawImage(sample,0,540,960,540,0,0,960,540);
 if($('#boxes').checked){
  const vals=window.drBoxes?.[scenes.indexOf(scene)]?.[frame]||[];
  a.lineWidth=2.6;a.strokeStyle='#5ee8ff';a.shadowBlur=3;a.shadowColor='#000';
  for(let [x,y,r,d] of vals)a.strokeRect(x*.096,y*.054,(r-x)*.096,(d-y)*.054);
  a.shadowBlur=0
 }
}
function animate(token,media){
 if(token!==request||sample.paused||!loaded)return;
 if(!sample.seeking){frame=Math.min(scene.total-1,Math.floor((media??sample.currentTime)*scene.fps+.00001));draw();update()}
 if(sample.requestVideoFrameCallback)sample.requestVideoFrameCallback((_,m)=>animate(token,m.mediaTime));
 else requestAnimationFrame(()=>animate(token));
}
function go(i){
 frame=Math.max(0,Math.min(scene.total-1,Math.round(i)));update();
 if(loaded){sample.currentTime=(frame+.18)/scene.fps}
}
function choose(n,auto=false,seatFrame=null,driver=false){
 sample.pause();request++;active=true;loaded=false;
 for (const canvas of $$('.screens canvas')) canvas.getContext('2d').clearRect(0,0,960,540);
 scene=scenes.find(r=>r.n===n);frame=auto?Math.max(0,scene.frame-Math.round(scene.fps*1.9)):scene.frame;
 suv=scene.n===13&&driver;
 if(seatFrame!==null)frame=seatFrame;
 $('#notice').hidden=true;describe();strip();$('#timeline').max=scene.total-1;update();
 sample.onloadedmetadata=()=>{loaded=true;sample.playbackRate=speed;go(frame)};
 sample.onseeked=()=>{if(!loaded)return;draw();if(auto){auto=false;sample.play().catch(()=>{})}};
 sample.src=''+scene.id+(suv?'-seat':'')+'.mp4';sample.load()
}
function setSeat(driver){
 if(scene.n!==13||suv===driver)return;
 choose(13,!sample.paused,frame,driver)
}
$('#useSUV').onclick=()=>setSeat(true);
$('#useEgo').onclick=()=>setSeat(false);
const rideScreen=$('#seatDialog'),rideVideo=$('#seatFilm');
$('#seatShow').onclick=()=>{
 sample.pause();movie.pause();trial.pause();
 rideScreen.showModal();
 rideVideo.currentTime=0;
 rideVideo.play().catch(()=>{})
};
rideScreen.onclose=()=>rideVideo.pause();
sample.onplay=()=>{trial.pause();request++;animate(request);update()};
sample.onpause=()=>{request++;update();draw()};
sample.onended=()=>{frame=scene.total-1;update();draw()};
sample.onerror=()=>{$('#notice').hidden=false;$('#notice').textContent=txt('Video unavailable. Check the local media folder.','无法读取视频，请检查媒体目录。')};
sample.onloadeddata=draw;
function play(){
 if(!active){choose(scene.n,true);return}
 if(!sample.paused){sample.pause();return}
 if(frame>=scene.total-1)go(0);
 sample.play().catch(()=>{});
}
$('#playScene').onclick=play;
$('#prev').onclick=()=>choose(scenes[(scenes.indexOf(scene)+5)%6].n,true);$('#next').onclick=()=>choose(scenes[(scenes.indexOf(scene)+1)%6].n,true);
$('#minus').onclick=()=>{sample.pause();go(frame-1)};$('#plus').onclick=()=>{sample.pause();go(frame+1)};
$('#jump').onclick=()=>{sample.pause();go(scene.frame)};
$('#timeline').oninput=e=>{sample.pause();go(+e.target.value)};
$('#boxes').onchange=draw;
$('#rate').onclick=()=>{speed=speed===1?.5:speed===.5?.25:speed===.25?2:1;sample.playbackRate=speed;$('#rate').textContent=speed+'×'};
function mode(id){view=id;$('.screens').classList.toggle('sliding',id==='wipe');for(let s of ['pair','wipe'])$('#'+s).setAttribute('aria-pressed',s===id)}
$('#pair').onclick=()=>mode('pair');$('#wipe').onclick=()=>mode('wipe');
$('#divider').oninput=e=>$('.screens').style.setProperty('--split',e.target.value+'%');
stage.onkeydown=e=>{
 if(e.target.matches('button,input'))return;
 if(['ArrowLeft','ArrowRight',' '].includes(e.key)){e.preventDefault();if(e.key===' ')play();else{sample.pause();go(frame+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?10:1))}}
};
new IntersectionObserver(entries=>{for(let en of entries)if(en.isIntersecting&&!active)choose(scene.n);else if(!en.isIntersecting)sample.pause()},{rootMargin:'320px'}).observe(stage);
function fill(){
 const native=libraryType==='native';$('#libraryTitle').textContent=native?txt('Native files by scene','逐段原版无损采集'):txt('Explore six previews','浏览六个预览场景');
 $('#search').placeholder=txt('Search by number, name or ID','搜索场景编号、名称或 ID');
 const results=$('#results');results.replaceChildren();const q=$('#search').value.trim().toLowerCase();
 const filtered=scenes.filter(s=>(s.id+' '+s.key+' '+s.en+' '+s.zh).toLowerCase().includes(q));$('#count').textContent=filtered.length+' / 6';
 for(let s of filtered){
  let b=node(native?'a':'button'),im=node('img');im.src=''+s.id+'.webp';im.alt='';im.loading='lazy';
  b.append(im,node('b',s.id+'  '+txt(s.en,s.zh)),node('small',native?'ZIP · '+(s.size/1e6).toFixed(1)+' MB ↓':s.total+txt(' frames',' 帧')+' · '+s.fps+' fps'));
  b.onclick=()=>{$('#library').close();choose(s.n,true);stage.scrollIntoView({block:'center'})};
  results.append(b)
 }
 if(!filtered.length)results.append(node('p',txt('No matching scenes.','没有找到匹配的场景。'),'none'));
}
$('#search').oninput=fill;
for(let t of ['browse'])$('#'+t).onclick=()=>{sample.pause();trial.pause();libraryType=t;$('#search').value='';fill();$('#library').showModal();$('#results').scrollTop=0};
$$('dialog').forEach(d=>{d.querySelector('.close').onclick=()=>d.close();d.onclick=e=>{if(e.target===d&&e.clientX<d.getBoundingClientRect().left||e.target===d&&e.clientX>d.getBoundingClientRect().right)d.close()}});
$('#copy').onclick=async()=>{
 const b=$('#copy'),cmd=$('code').textContent;
 try{await navigator.clipboard.writeText(cmd)}catch{const i=node('textarea');i.value=cmd;document.body.append(i);i.select();document.execCommand('copy');i.remove()}
 icon(b,'tick');setTimeout(()=>icon(b,'copy'),1400)
};
const geometry=$('#geometry');
geometry.controls=true;
if(matchMedia('(prefers-reduced-motion: reduce)').matches){geometry.autoplay=false;geometry.pause()}
else {
 let resume=true;
 new IntersectionObserver(([e])=>{
   if(e.isIntersecting){if(resume)geometry.play().catch(()=>{})}
   else{resume=!geometry.paused||geometry.currentTime===0;geometry.pause()}
 }).observe(geometry);
}

const synthesis=$('#synthesis'), screen=$('#premiere');
const ctx=$('#ambient').getContext('2d',{alpha:false});
let demoPlaying=true,filmPlaying=true,heroVisible=true,demoVisible=false;
function filmTick(){
 const seconds=Math.floor(movie.currentTime);
 $('#filmTime').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
 if(Number.isFinite(movie.duration))$('#filmSeek').max=movie.duration;
 $('#filmSeek').value=movie.currentTime;
 screen.style.setProperty('--watched',(100*movie.currentTime/Number($('#filmSeek').max))+'%');
 if(movie.readyState>=2&&heroVisible)ctx.drawImage(movie,0,0,48,27);
}
function filmButtons(){
 const playing=!movie.paused,muted=movie.muted;
 icon($('#filmPlay'),playing?'pause':'play');
 icon($('#filmSound'),muted?'mute':'sound');
 $('#filmPlay').setAttribute('aria-label',playing?txt('Pause','暂停'):txt('Play','播放'));
 $('#filmSound').setAttribute('aria-label',muted?txt('Unmute','开启声音'):txt('Mute','静音'));
 $('#filmFull').setAttribute('aria-label',txt('Fullscreen','全屏'));
}
for(const ev of ['playing','pause','volumechange','loadedmetadata'])movie.addEventListener(ev,filmButtons);
for(const ev of ['timeupdate','seeked','loadeddata'])movie.addEventListener(ev,filmTick);
function playHero(){
 movie.play().catch(e=>{
  if(e.name==='NotAllowedError'&&!movie.muted){movie.muted=true;movie.play().catch(filmButtons)}
  else filmButtons()
 })
}
$('#filmPlay').onclick=()=>{filmPlaying=movie.paused;if(filmPlaying)playHero();else movie.pause()};
$('#filmSeek').oninput=e=>{movie.currentTime=Number(e.target.value);filmTick()};
$('#filmSound').onclick=()=>{movie.muted=!movie.muted;if(!movie.muted&&movie.paused){filmPlaying=true;playHero()}};
$('#filmFull').onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(screen.requestFullscreen)await screen.requestFullscreen();
  else movie.webkitEnterFullscreen?.()
 }catch{movie.webkitEnterFullscreen?.()}
};
movie.addEventListener('dblclick',()=>$('#filmFull').click());
screen.onkeydown=e=>{
 if(e.target.matches('button,input'))return;
 if(e.key===' '){e.preventDefault();$('#filmPlay').click()}
};
new IntersectionObserver(([e])=>{
 heroVisible=e.isIntersecting;
 if(heroVisible&&filmPlaying)playHero();
 else if(!heroVisible&&!document.fullscreenElement)movie.pause()
},{threshold:.12}).observe(screen);
movie.muted=true;playHero();
$('#seeImpact').onclick=()=>{
 sample.pause();movie.pause();
 if(task!==142)document.querySelector('[data-task="142"]').click();
 trial.playbackRate=.35;
 trial.currentTime=4.15;
 trial.play().catch(()=>{});
 trial.scrollIntoView({block:'center'});
};
trial.addEventListener('ended',()=>{trial.playbackRate=1});
const demoBox=$('.gridFilm');
let demoMode='six',loadingDemo=false;
$$('[data-view]').forEach(button=>button.onclick=()=>{
 const id=button.dataset.view;
 if(id===demoMode)return;
 const t=synthesis.currentTime;
 const resume=!synthesis.paused||loadingDemo&&demoPlaying;
 loadingDemo=true;demoMode=id;
 $$('[data-view]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===button)));
 $('#lensTags').hidden=id!=='six';
 synthesis.poster='s2m-'+id+'.webp';
 synthesis.onloadedmetadata=()=>{
   synthesis.currentTime=Math.min(6.66,t);
   loadingDemo=false;
   if(resume&&demoVisible)synthesis.play().catch(()=>{});
 };
 synthesis.src='s2m-'+id+'.mp4';synthesis.load()
});
synthesis.onpause=()=>{if(demoVisible&&!loadingDemo)demoPlaying=false};
synthesis.onplay=()=>{demoPlaying=true;trial.pause();sample.pause()};
new IntersectionObserver(([e])=>{
 demoVisible=e.isIntersecting;
 if(demoVisible&&demoPlaying)synthesis.play().catch(()=>{});
 if(!demoVisible)synthesis.pause()
},{threshold:.32}).observe(demoBox);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){movie.pause();return}
 if(heroVisible&&filmPlaying)playHero()
});

try{zh=localStorage.getItem('dr240lang')==='zh'}catch{}
lang();

;

// Animate only the decorative digits. The accessible count stays stable.
(() => {
 const counter=document.querySelector('.sceneCounter');
 if(!counter || counter.classList.contains('ready'))return;
 const count=counter.querySelector('.counterValue').textContent.trim();
 if(!/^\d+$/.test(count))return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 for (const [i,digit] of [...count].entries()){
   const slot=document.createElement('span'), reel=document.createElement('span');
   slot.className='slot';
   slot.setAttribute('aria-hidden','true');
   reel.className='reel';
   const travel=reduced?0:(Number(digit)||10);
   reel.style.setProperty('--travel',String(travel));
   reel.style.setProperty('--run',String(800+160*i)+'ms');
   reel.textContent=Array.from({length:travel+1},(_,n)=>(Number(digit)+n-travel+20)%10).join('\n');
   slot.append(reel);
   counter.append(slot);
 }
 counter.classList.add('ready');
})();
