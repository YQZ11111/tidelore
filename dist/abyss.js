import * as T from './three.module.js';
import {waveHeight} from './ocean.js';
import {strikeVessel} from './physics.js';
import {createTentacle,tentacleRadius} from './tentacle.js';
export const LAIR={x:520,z:-550,wakeRadius:105,attackRadius:85};
const V=(x,y,z)=>new T.Vector3(x,y,z),smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
export function tentaclePose(type,phase,amount){
 // Feed a long limb up from below the surface, rather than stretching its skin.
 if(type==='thrust'){
  const sink=(1-amount)*45,follow=smooth(phase,.35,1);
  return [V(-6,-42-sink,0),V(-4,-24-sink,0),V(-1,-4-sink,0),V(1,16-sink,.5),V(3+follow*3,32-sink,1),V(7+follow*5,39-sink-follow*2,2)];
 }
 // Proximal segments lead; the fine tip follows later in the same stroke.
 const swing=lag=>20*(1-2*smooth(phase-lag,0,1-lag));
 const desired=[V(-24,-43,0),V(-20,-17,0),V(-14,12,swing(0)*.3),V(-5,3,swing(.035)*.8),V(8,2,swing(.075)),V(14,6,swing(.12)-3)];
 const rest=[V(-24,-43,0),V(-20,-17,0),V(-14,12,6),V(-5,3,16),V(8,2,20),V(14,6,17)];
 const points=[desired[0].clone()];
 for(let i=1;i<desired.length;i++)points.push(points[i-1].clone().add(desired[i].clone().sub(points[i-1]).normalize().multiplyScalar(rest[i].distanceTo(rest[i-1]))));
 for(const p of points)p.y-=(1-amount)*38;
 return points;
}
export function attackHits(type,target,direction,phase,vessel,amount=type==='thrust'?.08+.92*smooth(phase,0,.42):1){
 if(phase<.12||phase>.88)return false;
 const dx=vessel.x-target.x,dz=vessel.z-target.z,along=dx*direction.x+dz*direction.z,side=dx*direction.z-dz*direction.x;
 const curve=new T.CatmullRomCurve3(tentaclePose(type,phase,amount),false,'centripetal');
 // The same deformed centerline drives both visible skin and hull contact.
 for(let i=0;i<=80;i++){const u=i/80,p=curve.getPoint(u),r=tentacleRadius(u);if(p.y+r>-2&&p.y-r<6&&Math.hypot(p.x-along,p.z-side)<r+3.3)return true;}
 return false;
}
export function createAbyss(scene,random=Math.random){
 const root=new T.Group();root.name='submerged-tentacle-field';root.position.set(LAIR.x,0,LAIR.z);scene.add(root);
 const arms=Array.from({length:3},()=>{const arm=createTentacle();root.add(arm.root);arm.root.visible=false;return arm});
 // The ocean shader consumes only these coarse submerged samples. Exposed geometry stays detailed.
 const submerged=Array.from({length:48},()=>new T.Vector4(10000,10000,40,0));
 const ringMaterial=new T.MeshBasicMaterial({color:'#c9cfab',transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false});
 const warning=new T.Mesh(new T.RingGeometry(5.6,6.2,64),ringMaterial);warning.rotation.x=-Math.PI/2;scene.add(warning);
 const foam=new T.Mesh(new T.RingGeometry(1,1.35,64),new T.MeshBasicMaterial({color:'#e6f2d6',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));foam.rotation.x=-Math.PI/2;scene.add(foam);
 const spray=new T.InstancedMesh(new T.IcosahedronGeometry(.15,0),new T.MeshBasicMaterial({color:'#cee3d8',transparent:true,opacity:.7}),36);spray.frustumCulled=false;scene.add(spray);const dummy=new T.Object3D();
 let state='sleeping',timer=0,cooldown=1.6,cycle=0,hit=false,lastMesh=-1,attackType='thrust',active=0,reach=0,phase=0,retractStart=0;const target=V(0,0,0),direction=V(0,0,1);let info={};
 function pose(type,phase,amount,time){
  const origin=target.clone().sub(root.position),side=V(direction.z,0,-direction.x);
  const at=(along,across,y)=>origin.clone().addScaledVector(direction,along).addScaledVector(side,across).setY(y);
  return tentaclePose(type,phase,amount).map(p=>at(p.x,p.z,p.y));
 }
 return {root,submerged,arms,get debug(){return {...info,target:target.clone(),direction:direction.clone(),attackType}},update(time,dt,vessel,notify=()=>{}){
  const distance=Math.hypot(vessel.x-LAIR.x,vessel.z-LAIR.z);cooldown=Math.max(0,cooldown-dt);
  if(state==='sleeping'&&distance<LAIR.wakeRadius){state='watching';cooldown=1.4;notify('水下有细长的阴影在靠近。留意翻涌的水面。')}
  if(distance>145&&state!=='sleeping'&&state!=='retreating'){state='retreating';timer=0;retractStart=reach;}
  if(state==='watching'&&distance<LAIR.attackRadius&&cooldown===0&&!vessel.recovering&&vessel.invulnerable===0){state='winding';timer=0;hit=false;active=cycle%arms.length;attackType=cycle++%2===0?'thrust':'sweep';target.set(vessel.x,0,vessel.z);const a=vessel.heading+.7+(cycle%3)*1.1;direction.set(Math.sin(a),0,Math.cos(a));notify(attackType==='thrust'?'脚下的海水正在隆起！离开水圈。':'长条暗影正在转向——触手即将横扫。')}
  if(state==='winding')phase=0;timer+=dt;
  if(state==='winding'){reach=attackType==='thrust'?smooth(timer,1.5,2)*.08:smooth(timer,.8,2);if(timer>=2){state='striking';timer=0;}}
  else if(state==='striking'){
   const duration=attackType==='thrust'?1.45:1.9;phase=Math.min(1,timer/duration);reach=attackType==='thrust'?.08+.92*smooth(phase,0,.42):1;
   if(!hit&&distance<110&&attackHits(attackType,target,direction,phase,vessel,reach)){hit=strikeVessel(vessel,attackType==='sweep'?-direction.z:direction.x,attackType==='sweep'?direction.x:direction.z);if(hit)notify('触手击中船体！按 R 扶正并驶离。')}
   if(timer>=duration){state='retracting';timer=0;retractStart=reach;}
  }else if(state==='retracting'||state==='retreating'){reach=retractStart*(1-smooth(timer,0,2.2));if(reach<=0){arms.forEach(a=>a.root.visible=false);submerged.forEach(p=>p.set(10000,10000,40,0));state=distance>145?'sleeping':'watching';cooldown=3.8;timer=0;}}
  else reach=0;
  const activeAttack=['winding','striking','retracting','retreating'].includes(state);root.visible=activeAttack;
  warning.visible=state==='winding'||state==='striking';warning.position.set(target.x,waveHeight(target.x,target.z,time)+.15,target.z);warning.scale.set(attackType==='thrust'?1:2.8,1,1);warning.rotation.z=-Math.atan2(direction.x,direction.z);warning.material.opacity=(state==='winding'?.22:.1)+Math.sin(time*7)*.06;
  const effectAge=state==='striking'?timer:state==='retracting'?timer+(attackType==='thrust'?1.45:1.9):99;
  const splash=attackType==='sweep'?new T.CatmullRomCurve3(pose(attackType,phase,reach,time)).getPoint(.72).add(root.position):target;
  foam.visible=effectAge<2.8;foam.position.set(splash.x,waveHeight(splash.x,splash.z,time)+.12,splash.z);foam.scale.setScalar(3+effectAge*5);foam.material.opacity=.28*Math.max(0,1-effectAge/2.8);
  spray.visible=state==='striking'&&timer<1.1;if(spray.visible){for(let i=0;i<36;i++){const a=i*2.4,p=Math.max(0,timer-.12-i*.004);dummy.position.set(splash.x+Math.cos(a)*p*7,foam.position.y+Math.max(0,p*10-9.8*p*p),splash.z+Math.sin(a)*p*7);dummy.scale.setScalar(Math.max(0,1-p)*1.3);dummy.updateMatrix();spray.setMatrixAt(i,dummy.matrix)}spray.instanceMatrix.needsUpdate=true;}
  if(activeAttack&&time-lastMesh>=1/40){lastMesh=time;const arm=arms[active];arms.forEach((a,i)=>a.root.visible=i===active);arm.setCurve(pose(attackType,phase,reach,time),direction);arm.setDetail(distance);for(let i=0;i<48;i++){const u=i/47,p=arm.sample(u).add(root.position),depth=waveHeight(p.x,p.z,time)-p.y;submerged[i].set(p.x,p.z,depth,depth>.1?tentacleRadius(u):0)}}
  info={state,distance,warning:warning.visible,target:target.clone(),rise:reach,attackProgress:phase,attackType};return info;
 }};
}
