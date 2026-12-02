import assert from 'node:assert/strict';
import * as T from './dist/three.module.js';
import {createChalkCoast,CHALK_ORIGIN,CHALK_ARRIVAL,CHALK_SCALE} from './dist/chalk.js';
import {newVessel,stepVessel,resolveShoreCollision} from './dist/physics.js';
import {renderChart} from './dist/geography.js';

const scene=new T.Scene(),coast=createChalkCoast(scene);
assert.equal(coast.lods.length,5);
assert.ok(coast.budgets[0]<4000,'full coast including lighthouse stays below 4k triangles');
assert.ok(coast.budgets[1]<coast.budgets[0]*.7);
assert.ok(coast.budgets[2]<coast.budgets[0]*.3);
assert.equal(coast.getStats().draws,5);
const plateau=coast.lods[0].levels[0].object.geometry;
let plateauArea=0;
for(let i=0;i<plateau.index.count;i+=3){
 const ids=Array.from(plateau.index.array.slice(i,i+3));
 const [a,b,c]=ids.map(j=>new T.Vector3().fromBufferAttribute(plateau.attributes.position,j).multiply(new T.Vector3(CHALK_SCALE.x,CHALK_SCALE.y,CHALK_SCALE.z)));
 const n=b.sub(a).cross(c.sub(a));
 if(ids.every(j=>plateau.attributes.turf.getX(j)>.9)&&n.y/n.length()>.97)plateauArea+=n.y*.5;
}
assert.ok(plateauArea>25000,'broad, gently sloping meadow plateau exceeds 2.5 hectares');
assert.ok(plateau.boundingBox.max.y*CHALK_SCALE.y>90,'monumental headland remains above 90 metres');
for(const lod of coast.lods){
 assert.equal(lod.levels.length,3);
 let previous=Infinity;
 for(const {object:mesh,hysteresis} of lod.levels){
  assert.ok(hysteresis>=.1,'hysteresis prevents threshold chatter');
  const g=mesh.geometry,p=g.attributes.position,idx=g.index.array;
  assert.ok(idx.length<previous,'each LOD reduces geometry');previous=idx.length;
  assert.ok([...p.array,...g.attributes.normal.array].every(Number.isFinite));
  assert.ok(g.boundingSphere===null||g.boundingSphere.radius>0);
  // Terrain must form a closed, consistently wound shell, with no hidden stacks
  // of overlapping surfaces or collapsed center rings.
  if(lod!==coast.lods.at(-1)){
   const edges=new Map();let volume=0;
   for(let i=0;i<idx.length;i+=3){
    const a=new T.Vector3().fromBufferAttribute(p,idx[i]),b=new T.Vector3().fromBufferAttribute(p,idx[i+1]),c=new T.Vector3().fromBufferAttribute(p,idx[i+2]);
    assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).length()>.00001,'no degenerate triangles');
    volume+=a.dot(b.clone().cross(c))/6;
    for(let j=0;j<3;j++){const from=idx[i+j],to=idx[i+(j+1)%3],key=[Math.min(from,to),Math.max(from,to)].join(':');const e=edges.get(key)||{count:0,winding:0};e.count++;e.winding+=from<to?1:-1;edges.set(key,e)}
   }
   assert.ok(volume>0,'outward-facing terrain');
   for(const [key,e] of edges){assert.equal(e.count,2,`${lod.name}: watertight edge ${key}`);assert.equal(e.winding,0,`${lod.name}: consistent winding at ${key}`)}
  }
 }
 const first=lod.levels[0].object.geometry.boundingBox;
 if(first)for(const {object} of lod.levels.slice(1)){
  const other=object.geometry.boundingBox;
  assert.ok(Math.abs(other.max.y-first.max.y)<1.3,'crest retained at distance');
  assert.ok(Math.abs(other.min.x-first.min.x)<.001&&Math.abs(other.max.x-first.max.x)<.001,'endpoints retained');
 }
}
scene.updateMatrixWorld(true);
const camera=new T.PerspectiveCamera(38,1,.5,2000);
for(const lod of coast.lods){
 const center=lod.getWorldPosition(new T.Vector3());
 const at=d=>{camera.position.copy(center).add(new T.Vector3(0,0,d));camera.updateMatrixWorld();lod.update(camera);return lod.getCurrentLevel()};
 assert.equal(at(30),0);const nearThreshold=lod.levels[1].distance;
 assert.equal(at(nearThreshold+1),1);assert.equal(at(nearThreshold-1),1,'small camera jitter stays in medium');
 assert.equal(at(nearThreshold*.85),0);assert.equal(at(900),2);
 assert.equal(lod.levels.filter(l=>l.object.visible).length,1,'one active mesh per object');
}
// Arrival and all three authored passages remain open with a boat safety margin.
for(const [x,z] of [[CHALK_ARRIVAL.x,CHALK_ARRIVAL.z],...[[57,-2],[117,-3],[183,-4]].map(([x,z])=>[x*CHALK_SCALE.x+CHALK_ORIGIN.x,z*CHALK_SCALE.z+CHALK_ORIGIN.z])]){
 const s={...newVessel(),x,z};for(const o of coast.obstacles)assert.equal(resolveShoreCollision(s,o),false,'arrival/channel is clear');
}
for(const o of coast.obstacles){
 const x=o.x+(Math.min(...o.outline.map(p=>p.x))+Math.max(...o.outline.map(p=>p.x)))/2;
 const z=o.z+(Math.min(...o.outline.map(p=>p.z))+Math.max(...o.outline.map(p=>p.z)))/2;
 const s={...newVessel(),x,z};assert.ok(resolveShoreCollision(s,o),'boats cannot enter cliffs');
 assert.equal(resolveShoreCollision(s,o),false,'resolved boat is outside shoreline buffer');
}
// Drive toward each long front face, testing repeated fixed-step collision.
for(const o of coast.obstacles){
 const x=(o.outline[3].x+o.outline[4].x)/2+o.x;
 const startZ=Math.max(...o.outline.map(p=>p.z))+o.z+18;
 const s={...newVessel(),x,z:startZ,heading:0,speed:10};
 for(let i=0;i<720;i++){stepVessel(s,{power:1,steer:0,anchored:false},i/120,1/120,coast.obstacles);assert.ok(Number.isFinite(s.x+s.z));}
 const copy={...s};for(const obstacle of coast.obstacles)assert.equal(resolveShoreCollision(copy,obstacle),false,'boat remains outside land');
}
assert.ok(coast.texture.generateMipmaps&&coast.texture.minFilter===T.LinearMipmapLinearFilter);
assert.ok(coast.texture.image.data.length===512*512*4);
const chart=renderChart(coast.obstacles,[],1100);
assert.ok(!chart.includes('NaN'));assert.ok(chart.includes('#eeeede'));
console.log('PASS: coast manifold topology, triangle budgets, silhouette anchors, LOD hysteresis, single active meshes, shoreline collisions, navigable channels, map and mipmaps.',coast.budgets);
