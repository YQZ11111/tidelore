import {ARCHIPELAGO,createLand,renderChart} from './geography.js';
import * as THREE from './three.module.js';
import {createOcean,waveHeight,SEA_ZONES} from './ocean.js';
import {createTrawler,createRod} from './models.js';
import {createChalkCoast,CHALK_ARRIVAL} from './chalk.js';
import {newVessel,stepVessel,rightVessel,WORLD_LIMIT} from './physics.js';
import {createAbyss,LAIR} from './abyss.js';
const $=id=>document.getElementById(id);
const regions=[
 {name:'暖海',title:'风起暖海',description:'海风很轻，今天也不用着急。',color:'#49b9b0',deep:'#278e9d',temp:26,wave:'轻柔涟漪',amp:.24,x:0,z:0,fish:['金线鱼','蓝尾鲷','月光鲳']},
 {name:'浅海',title:'浅湾拾光',description:'透明的浪花，藏着细碎的阳光。',color:'#79d4bd',deep:'#46b9b4',temp:24,wave:'细碎微浪',amp:.12,x:-390,z:-90,fish:['银沙鱼','海马','蓝尾鲷']},
 {name:'深海',title:'深蓝来信',description:'驶向更深的蓝，听海洋的心跳。',color:'#3285a1',deep:'#15516f',temp:18,wave:'悠长涌浪',amp:.85,x:420,z:-240,fish:['星斑金枪鱼','灯笼鱼','月光鲳']},
 {name:'珊瑚海',title:'珊瑚花园',description:'海底的花园，正悄悄盛放。',color:'#5bc4c7',deep:'#328daa',temp:28,wave:'交错波纹',amp:.35,x:380,z:330,fish:['小丑鱼','蝴蝶鱼','鹦嘴鱼']},
 {name:'盐碱海',title:'盐色梦境',description:'粉色的海，是大地写下的温柔。',color:'#dab2bb',deep:'#ad8bab',temp:30,wave:'平缓长波',amp:.16,x:-390,z:390,fish:['盐湖鳉','玫瑰银鱼','银沙鱼']},
 {name:'沼泽深渊',title:'深渊低语',description:'柴油机的轰鸣，惊醒了水下的古老住客。',color:'#506e66',deep:'#1e343c',temp:13,wave:'暗流涌浪',amp:1.05,x:520,z:-405,fish:['幽光鳗','沼泽黑鲈','深渊盲鱼']},
 {name:'白垩海岸',title:'针岩与长风',description:'白崖伸入深蓝，三道针岩守望着红白灯塔。',color:'#5798a7',deep:'#2e617f',temp:19,wave:'岸外长涌',amp:.88,...CHALK_ARRIVAL,fish:['白斑鳕','海鲈','银沙鱼']}
];
let stored={};try{stored=JSON.parse(localStorage.getItem('tidelore-save')||'{}')}catch{}
const caught=Array.isArray(stored.caught)?stored.caught:[];const visited=new Set(Array.isArray(stored.visited)?stored.visited:[0]);visited.add(0);
let renderer;try{renderer=new THREE.WebGLRenderer({canvas:$('world'),antialias:true,alpha:false,powerPreference:'high-performance'})}catch{ $('loading').innerHTML='<h2>这片海需要 WebGL 支持</h2><p>请开启浏览器硬件加速，然后重新打开。</p>';throw Error('WebGL unavailable')}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
const scene=new THREE.Scene();scene.background=new THREE.Color('#c5e7e1');scene.fog=new THREE.FogExp2('#c5e7e1',.0035);
const camera=new THREE.PerspectiveCamera(38,innerWidth/innerHeight,.5,1200);
const hemi=new THREE.HemisphereLight('#e4f5ff','#448f83',2.5);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff2cb',3.6);sun.position.set(-50,100,35);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-110;sun.shadow.camera.right=110;sun.shadow.camera.top=110;sun.shadow.camera.bottom=-110;sun.shadow.normalBias=.16;sun.shadow.bias=-.00015;scene.add(sun);scene.add(sun.target);
const ocean=createOcean(scene),seaUniforms=ocean.uniforms;
const mats={};function mat(c){return mats[c]||(mats[c]=new THREE.MeshStandardMaterial({color:c,roughness:.85,flatShading:true}))}
function mesh(g,c,parent,x=0,y=0,z=0){const m=new THREE.Mesh(g,mat(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function sphere(parent,c,x,y,z,sx,sy,sz,detail=1){const m=mesh(new THREE.IcosahedronGeometry(1,detail),c,parent,x,y,z);m.scale.set(sx,sy,sz);return m}
function cylinder(parent,c,x,y,z,rt,rb,h,n=8){return mesh(new THREE.CylinderGeometry(rt,rb,h,n),c,parent,x,y,z)}
function poleBetween(parent,a,b,r,c){const d=new THREE.Vector3().subVectors(b,a),m=mesh(new THREE.CylinderGeometry(r,r,d.length(),7),c,parent);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return m}
const trawler=createTrawler();const boat=trawler.root;scene.add(boat);const vessel=newVessel();const rod=createRod(boat);let accumulator=0,simulationTime=0;const fishingAnchor=new THREE.Vector3();
const islands=[];let seed=12;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
function palm(parent,x,z,s=1){const tree=new THREE.Group();tree.position.set(x,2,z);tree.scale.setScalar(s);parent.add(tree);poleBetween(tree,new THREE.Vector3(0,0,0),new THREE.Vector3(1,8,0),.24,'#ad8a58');for(let j=0;j<7;j++){const a=j*Math.PI*2/7;const leaf=sphere(tree,j%2?'#679a69':'#7ca778',1+Math.sin(a)*2.1,7.8,Math.cos(a)*2.1,.72,.2,3.1,0);leaf.rotation.y=a;leaf.rotation.z=Math.sin(a)*.24}sphere(tree,'#a0844d',1,7.5,0,.45,.4,.4)}
function island(x,z,size=13,type='tropical'){
 const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
 const {outline,height}=createLand(g,size,type,rand()*6.28);
 islands.push({x,z,r:size,rx:size*1.15,rz:size*.78,outline,type});
 if(type==='tropical'){
  const grove=new THREE.Group();grove.position.y=height*.72;g.add(grove);
  palm(grove,-size*.15,-size*.06,Math.min(1.7,.8+size/75));palm(grove,size*.18,size*.05,.85);palm(grove,-size*.28,size*.1,.65);
 }
 for(let j=0;j<9;j++){const p=outline[(j*5)%outline.length];sphere(g,type==='salt'?'#e3d8cd':'#7b9188',p.x*.92,.5,p.z*.92,1+rand()*2,.8+rand()*2,1+rand()*2,0)}
 return g;
}
ARCHIPELAGO.forEach(args=>island(...args));
const chalk=createChalkCoast(scene);islands.push(...chalk.obstacles);const abyss=createAbyss(scene,rand);seaUniforms.tentacles.value=abyss.submerged;let abyssInfo={state:'sleeping',distance:999,rise:0};
[...islands.filter(o=>!o.collisionOutline),...chalk.waterProxies].forEach((o,i)=>{if(i<seaUniforms.islands.value.length)seaUniforms.islands.value[i].set(o.x,o.z,o.r,o.rz||o.r*.68)});
const lighthouse=new THREE.Group();lighthouse.position.set(43,5,-65);scene.add(lighthouse);cylinder(lighthouse,'#f3ead4',0,3.8,0,1.25,1.8,7.5);cylinder(lighthouse,'#dd9676',0,5,0,1.4,1.5,1.3);cylinder(lighthouse,'#456e70',0,8.4,0,1.7,1.7,.4);cylinder(lighthouse,'#f9d693',0,9,0,.9,.9,1);cylinder(lighthouse,'#4b7376',0,9.9,0,0,1.7,1);
function coral(x,z){const g=new THREE.Group();g.position.set(x,-.4,z);scene.add(g);const c=['#e29c98','#edb49d','#b9abc8'][Math.floor(rand()*3)];for(let j=0;j<5;j++){const h=1+rand()*3;const a=rand()*6.28;poleBetween(g,new THREE.Vector3(0,0,0),new THREE.Vector3(Math.cos(a)*2,h,Math.sin(a)*2),.22,c);sphere(g,c,Math.cos(a)*2,h,Math.sin(a)*2,.5,.5,.5,0)}}
for(let i=0;i<30;i++){coral(380+rand()*65,325+rand()*55)}
for(let i=0;i<8;i++){coral(-38+rand()*10,-18+rand()*10)}
const fishSchools=[];for(let i=0;i<45;i++){const f=new THREE.Group();sphere(f,['#498e94','#e1b775','#75a79e'][i%3],0,0,0,.24,.14,.65,0);const tail=mesh(new THREE.ConeGeometry(.3,.6,3),'#71aaa8',f,0,0,.8);tail.rotation.x=Math.PI/2;f.position.set((rand()-.5)*150,-.05,(rand()-.5)*150);scene.add(f);fishSchools.push({f,x:f.position.x,z:f.position.z,phase:rand()*6.28})}
const birds=[];for(let i=0;i<12;i++){const g=new THREE.Group();const wing=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.1,0,0),new THREE.Vector3(-.4,.22,0),new THREE.Vector3(0,0,0),new THREE.Vector3(.4,.22,0),new THREE.Vector3(1.1,0,0)]);g.add(new THREE.Line(wing,new THREE.LineBasicMaterial({color:'#f7f3e0'})));scene.add(g);birds.push(g)}
const foam=[];for(let i=0;i<24;i++){const m=new THREE.Mesh(new THREE.RingGeometry(.8,1,24),new THREE.MeshBasicMaterial({color:'#e6f7df',transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;scene.add(m);foam.push({m,life:0})}
const fishingLine=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(65*3),3)),new THREE.LineBasicMaterial({color:'#f4e8c9'}));scene.add(fishingLine);fishingLine.frustumCulled=false;fishingLine.visible=false;const bobber=sphere(scene,'#e59a74',0,0,0,.2,.35,.2);bobber.visible=false;
let activeRegion=0,heading=-.2,speed=0,angle=.65,zoom=54,elevation=.74,drag=null,sunset=false,auto=false,lastWake=0,clock=0,fishState='idle',fishTimer=0,needle=0,toastTimer;const keys={};const cameraTarget=new THREE.Vector3();let targetSea=new THREE.Color(regions[0].color),targetDeep=new THREE.Color(regions[0].deep);
function save(){try{localStorage.setItem('tidelore-save',JSON.stringify({caught,visited:[...visited]}))}catch{}}
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3600)}
function updateProgress(){$('progressBar').style.width=`${visited.size/regions.length*100}%`;$('discovery').textContent=`已探索 ${visited.size} / ${regions.length} 片海域`;$('fishCount').textContent=caught.length}updateProgress();
function setRegion(index,teleport=false){if(teleport){Object.assign(vessel,newVessel(),{x:regions[index].x,z:regions[index].z,heading:vessel.heading});vessel.y=waveHeight(vessel.x,vessel.z,simulationTime)+.5;boat.position.set(vessel.x,vessel.y,vessel.z);speed=0;cancelFish();cameraTarget.copy(boat.position);if(index===6){angle=.18;elevation=.27;zoom=170}}if(index===activeRegion)return;activeRegion=index;const r=regions[index];targetSea.set(r.color);targetDeep.set(r.deep);$('regionTitle').textContent=r.title;$('regionDescription').textContent=r.description;$('temperature').textContent=r.temp+'°';$('waveName').textContent=r.wave;document.querySelectorAll('.mapdot').forEach((el,i)=>el.classList.toggle('active',i===index));if(!visited.has(index)){visited.add(index);toast(`发现新海域 · ${r.name}`);save();updateProgress()}}
const mapPercent=(x,z)=>({x:(x/WORLD_LIMIT*.5+.5)*100,y:(z/WORLD_LIMIT*.5+.5)*100});
$('mapTerrain').innerHTML=renderChart(islands,SEA_ZONES,WORLD_LIMIT);
document.querySelectorAll('[data-region]').forEach(el=>{const r=regions[Number(el.dataset.region)],p=mapPercent(r.x,r.z);if(Number(el.dataset.region)===5)p.y-=8;if(Number(el.dataset.region)===2)p.y+=4;el.style.left=p.x+'%';el.style.top=p.y+'%';});
const lairMarker=mapPercent(LAIR.x,LAIR.z);$('lairMarker').style.left=lairMarker.x+'%';$('lairMarker').style.top=lairMarker.y+'%';
document.querySelectorAll('[data-region]').forEach(el=>el.onclick=()=>{setRegion(Number(el.dataset.region),true);toast(`已驶入${regions[activeRegion].name}`)});
function cancelFish(){fishState='idle';fishingLine.visible=false;bobber.visible=false;$('fishingMeter').hidden=true;$('fishButton').innerHTML='<span>♧</span> 抛下鱼线 <kbd>空格</kbd>';$('fishHint').textContent='每一次等待，都有小小的惊喜'}
function fishing(){if($('panel').open)return;if(vessel.recovering||Math.cos(vessel.roll)<.4){toast('先扶正船体，再抛竿。');return}if(abyssInfo.distance<105){toast('这里不适合停船，先离开深渊。');return}if(fishState==='idle'){if(Math.abs(vessel.speed)>2){toast('先松开油门或倒车减速，低速时才能抛竿。');return}speed=0;auto=false;boat.updateMatrixWorld(true);fishingAnchor.copy(boat.localToWorld(new THREE.Vector3(10,0,3)));fishState='waiting';fishTimer=clock+2.5+Math.random()*3.5;fishingLine.visible=true;bobber.visible=true;$('fishButton').innerHTML='<span>◌</span> 静候咬钩 <kbd>取消</kbd>';$('fishHint').textContent='嘘…有小鱼正在靠近';tone(440,.12)}else if(fishState==='waiting'){cancelFish();toast('收起鱼线，再找一处喜欢的海面。')}else if(fishState==='bite'){if(needle>=.35&&needle<=.65){const r=regions[activeRegion],name=r.fish[Math.floor(Math.random()*r.fish.length)];const weight=(.2+Math.random()*2.6).toFixed(2);caught.push({name,weight,region:r.name,date:new Date().toLocaleDateString('zh-CN')});save();updateProgress();toast(`收获 ${name} · ${weight} kg，已放入鱼篓`);tone(660,.18);setTimeout(()=>tone(880,.3),160)}else toast('小鱼轻轻游走了，再试一次吧。');cancelFish()}}
$('fishButton').onclick=fishing;$('rightBoat').onclick=()=>{rightVessel(vessel);cancelFish();toast('正在扶正船体…')};
function panel(html){$('panelContent').innerHTML=html;$('panel').showModal();keys.w=keys.a=keys.s=keys.d=false}
$('closePanel').onclick=()=>$('panel').close();$('panel').onclick=e=>{if(e.target===$('panel'))$('panel').close()};
$('help').onclick=()=>panel('<div class="eyebrow">MAKE YOURSELF AT SEA</div><h2>慢慢开，慢慢看。</h2><p><kbd>W</kbd> / <kbd>↑</kbd> 柴油机加速，<kbd>S</kbd> / <kbd>↓</kbd> 倒车制动<br><kbd>A</kbd> <kbd>D</kbd> / 左右方向键转向<br>拖动海面环顾四周，滚轮拉近或拉远。<br>点击海图上的名字，可以快速前往七种海域。</p><p>按空格或点击「抛下鱼线」开始捕鱼。咬钩后，等指针进入绿色区域，再按一次收线。不同海域藏着不同的鱼。</p><p>按 R 或点击「扶正船体」可恢复翻覆的渔船，也会自动扶正。深渊中的触手会突刺或横扫，留意水下暗影并及时离开攻击区域。右上角可以开启海风与柴油机声音、切换日落。鱼篓与探索进度会自动保存在当前浏览器。</p>');
$('collection').onclick=()=>panel(`<div class="eyebrow">LITTLE GIFTS FROM THE SEA</div><h2>我的鱼篓 <small style="font:14px Arial">${caught.length} 尾</small></h2>${caught.length?'<div class="fishGrid">'+caught.slice().reverse().map(f=>`<div class="fishCard"><span class="fishIcon">🐟</span><b>${escapeText(f.name)}</b><small>${escapeText(f.region)} · ${escapeText(f.weight)} kg</small></div>`).join('')+'</div>':'<p>鱼篓还是空的，但大海已经准备好了。<br>抛下鱼线，等一份来自海洋的小礼物。</p>'}`);
function escapeText(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
$('journal').onclick=()=>panel(`<div class="eyebrow">YOUR SLOW ADVENTURE</div><h2>航海手记</h2><p>已经和 ${visited.size} 片海、${new Set(caught.map(f=>f.name)).size} 种小鱼打过招呼。</p>${regions.map((r,i)=>`<div class="journalRow">${r.title}<span>${visited.has(i)?'已留下足迹':'等待探索'}</span></div>`).join('')}`);
$('mapToggle').onclick=()=>{const compact=document.querySelector('.mapbox').classList.toggle('compact');$('mapToggle').textContent=compact?'⤢':'−';$('mapToggle').setAttribute('aria-label',compact?'展开海图':'缩小海图');$('mapToggle').setAttribute('aria-expanded',String(!compact))};
$('light').onclick=()=>{sunset=!sunset;$('light').textContent=sunset?'☾':'☼';$('light').setAttribute('aria-label',sunset?'切换白昼':'切换日落');toast(sunset?'日落时分，让海风染上橘色。':'早安，海面又亮起来了。')};
let audioCtx,gain,engineGain,engineOsc,sound=false;function tone(freq,duration){if(!audioCtx||!sound)return;const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.09,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration)}
$('sound').onclick=async()=>{if(!audioCtx){audioCtx=new AudioContext();engineOsc=audioCtx.createOscillator();engineOsc.type='sawtooth';engineOsc.frequency.value=36;engineGain=audioCtx.createGain();engineGain.gain.value=0;const engineFilter=audioCtx.createBiquadFilter();engineFilter.type='lowpass';engineFilter.frequency.value=160;engineOsc.connect(engineFilter);engineFilter.connect(engineGain);engineGain.connect(audioCtx.destination);engineOsc.start();const buffer=audioCtx.createBuffer(1,audioCtx.sampleRate*4,audioCtx.sampleRate);let last=0;const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++){last=(last+(Math.random()*2-1)*.025)/1.025;data[i]=last*3}const source=audioCtx.createBufferSource();source.buffer=buffer;source.loop=true;const filter=audioCtx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=700;gain=audioCtx.createGain();gain.gain.value=0;source.connect(filter);filter.connect(gain);gain.connect(audioCtx.destination);source.start()}await audioCtx.resume();sound=!sound;engineGain.gain.setTargetAtTime(sound?.045:0,audioCtx.currentTime,.3);gain.gain.setTargetAtTime(sound?.35:0,audioCtx.currentTime,.5);$('sound').textContent=sound?'♫':'♪';$('sound').setAttribute('aria-label',sound?'关闭环境音':'开启环境音');toast(sound?'海风声已开启':'海风声已关闭')};
addEventListener('keydown',e=>{if($('panel').open)return;const k=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k===' '&&!e.repeat)fishing();if(k==='r'&&!e.repeat){rightVessel(vessel);cancelFish();toast('正在扶正船体…')}keys[k]=true});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);addEventListener('blur',()=>Object.keys(keys).forEach(k=>keys[k]=false));
const canvas=$('world');canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(!drag)return;angle-=(e.clientX-drag.x)*.006;elevation=THREE.MathUtils.clamp(elevation+(e.clientY-drag.y)*.003,.27,1.2);drag={x:e.clientX,y:e.clientY}});canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=THREE.MathUtils.clamp(zoom+e.deltaY*.035,30,210)},{passive:false});
document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();keys[b.dataset.key]=true;b.setPointerCapture(e.pointerId)};b.onpointerup=b.onpointercancel=()=>keys[b.dataset.key]=false});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
const smoke=[];for(let i=0;i<14;i++){const p=sphere(scene,'#a2a59a',0,-100,0,.2,.2,.2,1);p.material=new THREE.MeshBasicMaterial({color:'#98a49c',transparent:true,opacity:0,depthWrite:false});smoke.push({p,life:0})}let lastSmoke=0;
let previous=performance.now();function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-previous)/1000,.08);previous=now;accumulator+=dt;
 const forward=keys.w||keys.arrowup,reverse=keys.s||keys.arrowdown;
 if((forward||reverse)&&fishState!=='idle')cancelFish();
 const input={power:$('panel').open?0:forward?1:reverse?-.65:0,steer:$('panel').open?0:(keys.a||keys.arrowleft?1:0)-(keys.d||keys.arrowright?1:0),anchored:fishState!=='idle'};
 while(accumulator>=1/120){simulationTime+=1/120;stepVessel(vessel,input,simulationTime,1/120,islands);accumulator-=1/120;}
 clock=simulationTime;speed=vessel.speed;heading=vessel.heading;
 abyssInfo=abyss.update(clock,dt,vessel,toast);if(vessel.recovering||Math.cos(vessel.roll)<.4)cancelFish();
 boat.position.set(vessel.x,vessel.y,vessel.z);boat.rotation.set(vessel.pitch,vessel.heading,vessel.roll,'YXZ');boat.updateMatrixWorld(true);
 trawler.propeller.rotation.z+=dt*(4+Math.abs(vessel.throttle)*45);trawler.radar.rotation.y+=dt*.8;
 let nearest=0,dist=Infinity;regions.forEach((r,i)=>{const x=i===5?LAIR.x:r.x,z=i===5?LAIR.z:r.z;const d=(vessel.x-x)**2+(vessel.z-z)**2;if(d<dist){dist=d;nearest=i}});setRegion(nearest);
 seaUniforms.time.value=clock;seaUniforms.sunset.value=THREE.MathUtils.damp(seaUniforms.sunset.value,sunset?1:0,1,dt);seaUniforms.boatPos.value.set(vessel.x,vessel.z);seaUniforms.boatForward.value.set(-Math.sin(heading),-Math.cos(heading));seaUniforms.speed.value=Math.abs(speed);
 const dread=THREE.MathUtils.smoothstep(145-abyssInfo.distance,0,100);const sky=new THREE.Color(dread>.1?'#7b9390':sunset?'#e9c4b7':activeRegion===6?'#b5d2df':'#c5e7e1');scene.background.lerp(sky,dt*.7);scene.fog.color.copy(scene.background);scene.fog.density=THREE.MathUtils.lerp(activeRegion===6?.00065:.0015,.005,dread);hemi.intensity=(activeRegion===6?1.9:2.5)-dread*1.2;sun.color.lerp(new THREE.Color(sunset?'#ffc38a':'#fff2cb'),dt);sun.intensity=THREE.MathUtils.damp(sun.intensity,(sunset?2.5:activeRegion===6?3.0:3.6)-dread*1.5,1,dt);
 const coastFrame=activeRegion===6?THREE.MathUtils.clamp((zoom-60)/110,0,1):0;cameraTarget.lerp(new THREE.Vector3(vessel.x,2+vessel.y*.3+22*coastFrame,vessel.z-30*coastFrame),1-Math.exp(-dt*3));const zz=zoom*(innerWidth<600?1.25:1);camera.position.set(cameraTarget.x+Math.sin(angle)*zz*Math.cos(elevation),cameraTarget.y+zz*Math.sin(elevation),cameraTarget.z+Math.cos(angle)*zz*Math.cos(elevation));camera.lookAt(cameraTarget);sun.position.set(vessel.x-50,100,vessel.z+35);sun.target.position.copy(boat.position);
 if(Math.abs(speed)>.7&&clock-lastWake>.12){lastWake=clock;const w=foam.find(w=>w.life<=0)||foam[0];w.life=2.5;w.m.position.set(vessel.x+Math.sin(heading)*4.4,0,vessel.z+Math.cos(heading)*4.4);w.m.scale.setScalar(.7)}for(const w of foam){if(w.life>0){w.life-=dt;w.m.position.y=waveHeight(w.m.position.x,w.m.position.z,clock)+.06;w.m.material.opacity=Math.max(0,w.life*.1);w.m.scale.addScalar(dt*1.5)}}
 if(clock-lastSmoke>.25){lastSmoke=clock;const p=smoke.find(p=>p.life<=0);if(p){p.life=2;boat.localToWorld(p.p.position.copy(trawler.exhaustPosition));p.p.scale.setScalar(.25)}}for(const p of smoke){if(p.life>0){p.life-=dt;p.p.position.y+=dt*.9;p.p.position.x+=dt*.6;p.p.scale.addScalar(dt*.23);p.p.material.opacity=Math.max(0,p.life*.065*(.35+Math.abs(vessel.throttle)))}}
 fishSchools.forEach(({f,x,z,phase})=>{f.position.x=x+Math.sin(clock*.15+phase)*7;f.position.z=z+Math.cos(clock*.15+phase)*7;f.rotation.y=clock*.15+phase+Math.PI/2;f.position.y=waveHeight(f.position.x,f.position.z,clock)-.05});birds.forEach((b,i)=>{const a=clock*.035+i*.55;b.position.set(Math.sin(a)*(40+i*3),18+i*.6,Math.cos(a)*40-30);b.rotation.y=-a;b.scale.y=.8+Math.sin(clock*3+i)*.4});
 const tip=rod.update(fishState==='bite'?.85+Math.sin(clock*7)*.12:fishState==='waiting'?.25:0,clock);
 if(fishState!=='idle'){
  bobber.position.copy(fishingAnchor);bobber.position.y=waveHeight(bobber.position.x,bobber.position.z,clock)+.22;
  const sag=fishState==='bite'?.35:1.6;const end=bobber.position;const control=tip.clone().lerp(end,.5);control.y-=sag;
  const curve=new THREE.QuadraticBezierCurve3(tip,control,end);const linePositions=fishingLine.geometry.attributes.position;for(let i=0;i<=64;i++){const p=curve.getPoint(i/64);linePositions.setXYZ(i,p.x,p.y,p.z)}linePositions.needsUpdate=true;
  if(fishState==='waiting'&&clock>fishTimer){fishState='bite';fishTimer=clock+7;$('fishingMeter').hidden=false;$('fishButton').innerHTML='<span>!</span> 现在收线 <kbd>空格</kbd>';$('fishHint').textContent='在指针进入绿色区域时收线';tone(740,.2)}if(fishState==='bite'){needle=(Math.sin(clock*3)+1)/2;$('needle').style.left=needle*98+'%';if(clock>fishTimer){cancelFish();toast('小鱼等了一会儿，轻轻游走了。')}}
 }
 if(sound&&gain){gain.gain.setTargetAtTime(.2+Math.sin(clock*.6)*.07,audioCtx.currentTime,.3);engineOsc.frequency.setTargetAtTime(32+Math.abs(vessel.throttle)*48+Math.sin(clock*22)*2,audioCtx.currentTime,.05);engineGain.gain.setTargetAtTime(.04+Math.abs(vessel.throttle)*.06,audioCtx.currentTime,.3)}
 const degrees=(((-heading*180/Math.PI)%360)+360)%360;
 $('speed').textContent=(Math.abs(speed)*1.94).toFixed(1);$('coordinates').textContent=`${(24-vessel.z*.004).toFixed(2)}° N · ${(118+vessel.x*.004).toFixed(2)}° E`;
 const mp=mapPercent(vessel.x,vessel.z);$('mapBoat').style.left=mp.x+'%';$('mapBoat').style.top=mp.y+'%';$('mapBoat').style.transform=`translate(-50%,-50%) rotate(${-heading}rad)`;
 $('headingStatus').textContent=`航向 ${String(Math.round(degrees)%360).padStart(3,'0')}°`;$('engineStatus').textContent=vessel.recovering?'船体扶正中':Math.cos(vessel.roll)<.15?'船体翻覆':`柴油机 · ${Math.round(650+Math.abs(vessel.throttle)*1750)} RPM`;
 $('rightBoat').classList.toggle('urgent',Math.abs(vessel.roll)>1);$('danger').hidden=abyssInfo.distance>140;$('danger').textContent=abyssInfo.state==='striking'?(abyssInfo.attackType==='thrust'?'破水突刺 · 立即避让':'触手横扫 · 驶离扫掠范围'):abyssInfo.warning?'触手蓄力 · 躲开翻涌的水域':vessel.recovering?'船体正在恢复 · 恢复后驶离深渊':'沼泽深渊 · 留意水下的暗影';
 renderer.render(scene,camera);
}requestAnimationFrame(frame);

window.addEventListener('error',e=>console.error('Tidelore:',e.message));
setTimeout(()=>{$('loading').style.opacity='0';setTimeout(()=>$('loading').remove(),1000)},600);
window.__tidelore={get state(){return {region:activeRegion,fishState,caught:caught.length,visited:[...visited],position:boat.position.toArray(),speed,needle,heading:vessel.heading,roll:vessel.roll,pitch:vessel.pitch,recovering:vessel.recovering,abyss:abyssInfo.state,abyssDistance:abyssInfo.distance}},renderer,get coast(){return chalk.getStats()}};



