import {waveHeight} from './ocean.js';
export const WORLD_LIMIT=1100;
export function newVessel(){return {x:0,z:0,y:.55,vy:0,heading:-.2,speed:0,yawRate:0,pitch:0,pitchVelocity:0,roll:0,rollVelocity:0,throttle:0,impactX:0,impactZ:0,capsizeTime:0,recovering:false,invulnerable:0};}
export function sampleHull(s,t){const co=Math.cos(s.heading),si=Math.sin(s.heading);const at=(x,z)=>waveHeight(s.x+x*co+z*si,s.z-x*si+z*co,t);const bow=at(0,-4),stern=at(0,3.5),port=at(-1.9,0),starboard=at(1.9,0);return {height:(bow+stern+port+starboard)/4+.5,pitch:Math.atan2(bow-stern,7.5),roll:Math.atan2(starboard-port,3.8),bow,stern,port,starboard};}
export function rightVessel(s){s.recovering=true;s.invulnerable=Math.max(s.invulnerable,6);s.speed*=.25;}
export function strikeVessel(s,dx,dz){if(s.invulnerable>0||s.recovering)return false;s.rollVelocity+=14;s.vy+=4;s.pitchVelocity+=.8;const l=Math.hypot(dx,dz)||1;s.impactX+=dx/l*15;s.impactZ+=dz/l*15;s.speed*=.35;s.invulnerable=5;return true;}
// Narrow sea stacks need their actual perimeter: one bounding ellipse would
// either let boats through the cliff or seal off the channels between blades.
export function resolveShoreCollision(s,o,padding=3.3){
 let changed=false;
 // Recheck after projection at concave coves, where an adjacent edge can still
 // overlap the boat's circular safety margin.
 for(let pass=0;pass<6;pass++){
 const points=o.collisionOutline,x=s.x-o.x,z=s.z-o.z;
 let inside=false,best=Infinity,qx=0,qz=0,nx=0,nz=0;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const a=points[j],b=points[i],dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz;
  if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;
  const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(len2||1)));
  const px=a.x+t*dx,pz=a.z+t*dz,d=(x-px)**2+(z-pz)**2;
  if(d<best){best=d;qx=px;qz=pz;const length=Math.sqrt(len2)||1;nx=-dz/length;nz=dx/length;}
 }
 if(!inside&&best>=padding*padding)return changed;
 const distance=Math.sqrt(best);
 if(distance>1e-7){nx=(inside?qx-x:x-qx)/distance;nz=(inside?qz-z:z-qz)/distance}
 s.x=o.x+qx+nx*(padding+.01);s.z=o.z+qz+nz*(padding+.01);
 changed=true;
 }
 return changed;
}
// Fixed 120 Hz integration: damped buoyancy, engine inertia, rudder authority and water drag.
export function stepVessel(s,input,t,dt,obstacles=[]){
  s.invulnerable=Math.max(0,s.invulnerable-dt);const inverted=Math.cos(s.roll)<.15;
  s.capsizeTime=inverted?s.capsizeTime+dt:Math.max(0,s.capsizeTime-dt);
  if(s.capsizeTime>1.8)rightVessel(s);
  const power=(inverted||s.recovering||input.anchored)?0:input.power;
  s.throttle+=(power-s.throttle)*(1-Math.exp(-dt*1.6));
  s.speed+=(s.throttle*6.4-s.speed*(.15+Math.abs(s.speed)*.028)) *dt;
  if(input.anchored)s.speed*=Math.exp(-dt*2.2);
  s.speed=Math.max(-5,Math.min(13,s.speed));
  const rudder=input.steer*(.08+Math.min(Math.abs(s.speed)*.044,.52))*(s.speed<-.2?-1:1);
  s.yawRate+=(rudder-s.yawRate)*(1-Math.exp(-dt*2.3));if(inverted)s.yawRate*=Math.exp(-dt*3);
  s.heading+=s.yawRate*dt;
  s.x+=(-Math.sin(s.heading)*s.speed+s.impactX)*dt;s.z+=(-Math.cos(s.heading)*s.speed+s.impactZ)*dt;
  s.impactX*=Math.exp(-dt*1.1);s.impactZ*=Math.exp(-dt*1.1);
  for(const o of obstacles){if(o.collisionOutline){if(resolveShoreCollision(s,o)){s.speed*=-.18;s.impactX*=.3;s.impactZ*=.3;}continue}const rx=(o.rx||o.r)+2.4,rz=(o.rz||o.r)+3;const dx=s.x-o.x,dz=s.z-o.z;const q=Math.hypot(dx/rx,dz/rz);if(q<1){const k=q>.00001?q:1;s.x=o.x+(q>.00001?dx/k:rx);s.z=o.z+(q>.00001?dz/k:0);s.speed*=-.18;s.impactX*=.3;s.impactZ*=.3;}}
  if(Math.abs(s.x)>WORLD_LIMIT||Math.abs(s.z)>WORLD_LIMIT){s.x=Math.max(-WORLD_LIMIT,Math.min(WORLD_LIMIT,s.x));s.z=Math.max(-WORLD_LIMIT,Math.min(WORLD_LIMIT,s.z));s.speed*=-.2;}
  const target=sampleHull(s,t);s.vy+=((target.height-s.y)*15-s.vy*6)*dt;s.y+=s.vy*dt;
  const pitchTarget=target.pitch+Math.min(Math.abs(s.speed)/13,1)*.035;
  s.pitchVelocity+=((pitchTarget-s.pitch)*12-s.pitchVelocity*4.8)*dt;s.pitch+=s.pitchVelocity*dt;
  const rollTarget=target.roll-s.yawRate*s.speed*.024;
  const restoring=s.recovering?(rollTarget-s.roll)*9:Math.sin(rollTarget-s.roll)*10;
  s.rollVelocity+=(restoring-s.rollVelocity*(s.recovering?5:2.8))*dt;s.roll+=s.rollVelocity*dt;
  if(s.recovering&&Math.abs(s.roll-rollTarget)<.09&&Math.abs(s.rollVelocity)<.25){s.recovering=false;s.capsizeTime=0;}
  if(Math.abs(s.roll)>Math.PI*2)s.roll=((s.roll+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;
  return target;
}

