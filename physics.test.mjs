import assert from 'node:assert/strict';
import {newVessel,stepVessel,sampleHull,strikeVessel,rightVessel,WORLD_LIMIT} from './dist/physics.js';
import {waveHeight,waveAmplitude,WAVE_GLSL,WAVE_COMPONENTS} from './dist/ocean.js';
import * as THREE from './dist/three.module.js';
import {createAbyss,LAIR,attackHits,tentaclePose} from './dist/abyss.js';
const dt=1/120,idle={power:0,steer:0,anchored:false};
// GPU source is generated from the same numeric wave components used by buoyancy.
for(const c of WAVE_COMPONENTS)assert.ok(WAVE_GLSL.includes(c.speed.toFixed(6)));
assert.ok(waveAmplitude(420,-240)>waveAmplitude(-390,-90));
const s=newVessel();let error=0;for(let i=0;i<2400;i++){const t=i*dt;const target=stepVessel(s,idle,t,dt);if(i>1200)error+=Math.abs(s.y-target.height)}assert.ok(error/1199<.25,'buoyancy follows water rather than an independent animation');
const heading=1.3;const sample=sampleHull({...newVessel(),x:83,z:52,heading},3);const front=waveHeight(83-Math.sin(heading)*4,52-Math.cos(heading)*4,3);assert.ok(Math.abs(front-sample.bow)<1e-10,'bow sample transforms with heading');
const moving=newVessel();for(let i=0;i<1200;i++)stepVessel(moving,{...idle,power:1,steer:.3},i*dt,dt);assert.ok(moving.speed>8);assert.ok(moving.heading>-.2);const before=moving.speed;stepVessel(moving,idle,10,dt);assert.ok(moving.speed>before*.9,'inertia persists on throttle release');
const wreck=newVessel();assert.equal(strikeVessel(wreck,1,0),true);assert.equal(strikeVessel(wreck,1,0),false,'grace prevents repeated blows');let peak=0;for(let i=0;i<1800;i++){stepVessel(wreck,idle,i*dt,dt);peak=Math.max(peak,Math.abs(wreck.roll))}assert.ok(peak>1.4,'attack rocks vessel past safe roll');assert.ok(Math.abs(wreck.roll)<.35,'automatic stability/recovery returns upright');
const inverted=newVessel();inverted.roll=Math.PI;for(let i=0;i<1200;i++)stepVessel(inverted,idle,i*dt,dt);assert.ok(Math.abs(inverted.roll)<.3,'inverted hull self-rights');
const manual=newVessel();manual.roll=-2.8;rightVessel(manual);for(let i=0;i<1000;i++)stepVessel(manual,idle,i*dt,dt);assert.ok(Math.abs(manual.roll)<.3);assert.equal(manual.recovering,false);
const collision=newVessel();collision.x=10;collision.z=10;stepVessel(collision,idle,0,dt,[{x:10,z:10,rx:20,rz:9}]);assert.ok(Number.isFinite(collision.x)&&Math.hypot((collision.x-10)/22.4,(collision.z-10)/12)>=.999);
const boundary=newVessel();boundary.x=WORLD_LIMIT+20;stepVessel(boundary,idle,0,dt);assert.equal(boundary.x,WORLD_LIMIT);
assert.ok(peak>Math.PI,'direct strike can fully overturn the vessel');
const monster=createAbyss(new THREE.Scene(),()=>.5),visitor=newVessel();const messages=[];const notify=m=>messages.push(m);
assert.equal(monster.update(0,.1,visitor,notify).state,'sleeping');
visitor.x=LAIR.x;visitor.z=LAIR.z+55;let struck=false,windup=false;
for(let i=1;i<150;i++){const result=monster.update(i*.1,.1,visitor,notify);windup||=result.state==='winding';struck||=visitor.rollVelocity>5;for(let j=0;j<12;j++)stepVessel(visitor,idle,i*.1+j*dt,dt);}
assert.ok(windup,'monster signals its strike');assert.ok(struck,'stationary vessel receives a physical impulse');assert.equal(monster.root.position.x,LAIR.x);assert.equal(monster.root.position.z,LAIR.z);
visitor.x=0;visitor.z=0;let status;for(let i=150;i<240;i++)status=monster.update(i*.1,.1,visitor,notify);assert.equal(status.state,'sleeping');
console.log('PASS: waves, buoyancy, inertia, steering, full capsize, recovery, collisions; monster dormancy, telegraph, hit and retreat. Peak attack roll:',peak.toFixed(2));

const aim={x:0,z:0},dir={x:0,z:1};
assert.equal(attackHits('thrust',aim,dir,.5,aim),true);
assert.equal(attackHits('thrust',aim,dir,.5,{x:7,z:0}),false);
assert.equal(attackHits('thrust',aim,dir,.05,aim),false);
assert.equal(attackHits('sweep',aim,dir,.5,aim),true);
assert.equal(attackHits('sweep',aim,dir,.2,aim),false);
assert.equal(attackHits('sweep',aim,dir,.5,{x:0,z:25}),false);
const field=createAbyss(new THREE.Scene()),dodger=newVessel();dodger.x=LAIR.x;dodger.z=LAIR.z;
let sawThrust=false,sawSweep=false;
for(let i=0;i<500;i++){
 const result=field.update(i*.05,.05,dodger);
 if(result.state==='winding'){
  sawThrust ||= result.attackType==='thrust';sawSweep ||= result.attackType==='sweep';
  dodger.x=LAIR.x+60;dodger.z=LAIR.z;
 } else if(result.state==='watching'){dodger.x=LAIR.x;dodger.z=LAIR.z;}
}
assert.ok(sawThrust&&sawSweep,'both attack patterns execute');
assert.equal(dodger.rollVelocity,0,'leaving the locked target avoids damage');
for(const arm of field.arms){
 assert.ok([...arm.skin.geometry.attributes.position.array].every(Number.isFinite));
 assert.ok([...arm.cups.instanceMatrix.array].every(Number.isFinite));
}
console.log('PASS: thrust radius, sweep timing and bounds, alternating attacks, dodge, finite mesh deformation.');

const restPose=tentaclePose('sweep',0,1);
for(let phase=0;phase<=1;phase+=.025){
 const pose=tentaclePose('sweep',phase,1);
 for(let i=1;i<pose.length;i++)assert.ok(Math.abs(pose[i].distanceTo(pose[i-1])-restPose[i].distanceTo(restPose[i-1]))<1e-8,'sweep preserves segment length');
}
const retreatField=createAbyss(new THREE.Scene()),escapee=newVessel();escapee.x=LAIR.x;escapee.z=LAIR.z;
let tick=0,attack;
do {tick+=.025;attack=retreatField.update(tick,.025,escapee);}while(!(attack.state==='striking'&&attack.attackProgress>.5)&&tick<10);
const activeArm=retreatField.arms.find(a=>a.root.visible),tipBefore=activeArm.sample(1);
escapee.x=0;escapee.z=0;tick+=.025;retreatField.update(tick,.025,escapee);
assert.ok(tipBefore.distanceTo(activeArm.sample(1))<1,'abort retracts from current pose without jumping to end of stroke');
console.log('PASS: segment length preservation and continuous interrupted retreat.');
