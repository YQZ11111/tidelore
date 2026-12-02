import * as T from './three.module.js';

// Authored geological sections: x, front shore, back shore, crest, cliff lip.
// Every LOD retains these silhouette anchors; extra samples only refine erosion.
export const CHALK_ORIGIN = {x:-380,z:-520};
export const CHALK_SCALE = {x:1.7,y:1.6,z:1.7};
export const CHALK_ARRIVAL = {x:-255,z:-340};
const CAPE = [
 [-188,-13,-23,4,3],[-174,5,-58,25,20],[-151,15,-94,45,40],
 [-126,20,-121,54,49],[-99,12,-139,56,51],[-77,4,-142,55,48],
 [-57,15,-133,57,51],[-39,26,-116,56,51],[-24,29,-89,54,49],
 [-9,21,-51,46,42],[5,16,-35,38,34],[19,9,-22,28,25],
 [32,5,-12,18,16],[43,1,-6,8,7],[49,-1,-3,2,1.8]
];
// Thin, serrated blades rather than round rock pillars; open water between each.
const STACKS = [
 [[66,-1,-5,3,2],[72,5,-9,25,23],[79,7,-12,34,32],[84,8,-11,29,27],[88,8,-11,32,30],[94,7,-10,18,17],[100,5,-8,25,23],[105,3,-6,18,17],[108,2,-5,3,2]],
 [[126,-2,-6,3,2],[131,4,-11,26,24],[137,7,-14,32,30],[143,8,-13,31,29],[147,8,-13,36,33],[153,8,-12,24,22],[161,7,-11,20,18],[166,5,-10,23,21],[172,3,-8,16,14],[175,0,-5,3,2]],
 [[192,-2,-7,3,2],[199,4,-12,19,17],[207,6,-15,28,26],[214,7,-14,31,28],[221,6,-12,24,22],[228,5,-11,26,24],[235,3,-9,17,15],[241,1,-7,6,5],[250,-2,-5,2.6,2.4]]
];
const clamp=T.MathUtils.clamp;
const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
function noise(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);return T.MathUtils.lerp(T.MathUtils.lerp(hash(ix,iy),hash(ix+1,iy),u),T.MathUtils.lerp(hash(ix,iy+1),hash(ix+1,iy+1),u),v)}

// One shared 512² packed texture (~1.33 MiB including mips). No external assets.
// R relief, G joint cavities, B chalk mottling, A fine grain.
export function createChalkTexture(size=512){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  // Periodic coordinates give genuinely seamless tiles, including mip levels.
  const u=x/size*Math.PI*2,v=y/size*Math.PI*2;
  const warp=Math.sin(v*3+Math.sin(u*2))*.19+Math.sin(v*7-u)*.065;
  const joint=Math.pow(Math.max(0,1-Math.abs(Math.sin(u*7+warp+Math.sin(u*3)*.7))*13),2);
  const bedding=Math.pow(Math.max(0,1-Math.abs(Math.sin(v*11+u*2+Math.sin(u*4)*.24))*18),2);
  const grain=hash(x,y),mottle=.5+.22*Math.sin(u*3+Math.sin(v*2))+.17*Math.sin(v*5-u*4);
  const px=x/size*18+Math.sin(v*2)*.21+Math.sin(v*13+Math.sin(u*7))*.045;
  const py=y/size*7+Math.sin(u*6+Math.sin(v*3))*.12;
  let first=99,second=99,cell=0;
  for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){
   const gx=Math.floor(px)+ox,gy=Math.floor(py)+oy,tx=(gx%18+18)%18,ty=(gy%7+7)%7;
   const seed=hash(tx,ty),dx=gx+.18+seed*.64-px,dy=gy+.18+hash(tx+31,ty+17)*.64-py,d=dx*dx+dy*dy;
   if(d<first){second=first;first=d;cell=seed}else if(d<second)second=d;
  }
  const fracture=1-clamp((Math.sqrt(second)-Math.sqrt(first))/.075,0,1);
  const cracks=clamp(fracture*.8+joint*.35+bedding*.25,0,1);
  const i=(y*size+x)*4;
  data[i]=clamp(.5+mottle*.12+cell*.13-cracks*.36,0,1)*255;
  data[i+1]=cracks*255;data[i+2]=clamp(mottle,0,1)*255;data[i+3]=grain*255;
 }
 const texture=new T.DataTexture(data,size,size,T.RGBAFormat);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.magFilter=T.LinearFilter;
 texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;
 texture.anisotropy=4;texture.needsUpdate=true;texture.name='Chalk / shared relief-joints-mottle-grain';
 return texture;
}
const rgb=c=>{const v=new T.Color(c);return `vec3(${v.r.toFixed(4)},${v.g.toFixed(4)},${v.b.toFixed(4)})`};
function chalkMaterial(texture){
 const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.94});
 material.name='Chalk / dry stone, bedding, wet foot, lichen, turf';
 material.onBeforeCompile=shader=>{
  shader.uniforms.chalkMap={value:texture};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   attribute float turf; varying vec3 vChalk; varying float vTurf;`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
   vChalk=position;vTurf=turf;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   uniform sampler2D chalkMap; varying vec3 vChalk; varying float vTurf;`)
   .replace('#include <color_fragment>',`#include <color_fragment>
   // Dipping bedding and gently leaning vertical joints, world-sized across LODs.
   vec2 strataUV=vec2(vChalk.x*.073+vChalk.z*.045-vChalk.y*.014,vChalk.y*.059);
   vec4 stone=texture2D(chalkMap,strataUV);
   vec4 fine=texture2D(chalkMap,strataUV*5.17+vec2(.37,.19));
   vec4 macro=texture2D(chalkMap,vec2(vChalk.x*.009,vChalk.z*.013+vChalk.y*.005));
   float cavity=stone.g*.85+fine.g*.16;
   float tideHeight=vChalk.y+(macro.b-.5)*1.5+(stone.b-.5)*.5;
   float wet=1.-smoothstep(3.5,6.8,tideHeight);
   float algae=(1.-smoothstep(1.4,2.9,tideHeight))*smoothstep(-1.2,.4,tideHeight);
   vec3 chalkColor=mix(${rgb('#aab2af')},${rgb('#e8e7dd')},.52+stone.b*.46);
   chalkColor*=1.-cavity*.42;chalkColor+=(fine.a-.5)*.012;
   chalkColor=mix(chalkColor,${rgb('#434b3e')}*(.72+stone.b*.42),wet*.93);
   chalkColor=mix(chalkColor,${rgb('#a99e55')}*(.8+fine.b*.38),algae*.88);
   float turfAmount=smoothstep(.3,.8,vTurf);
   vec3 turfColor=mix(${rgb('#3f5734')},${rgb('#74864b')},macro.b*.85+stone.b*.15);
   float footpath=(1.-smoothstep(.65,1.4,abs(vChalk.z+49.-sin(vChalk.x*.032)*9.)))*turfAmount;
   turfColor=mix(turfColor,${rgb('#a19a78')},footpath*.5);
   // Sparse vegetation streaks below the turf edge; exposed blades stay white.
   float trails=smoothstep(.67,.85,stone.b)*smoothstep(.05,.45,vTurf);
   chalkColor=mix(chalkColor,${rgb('#68704b')},trails*.52);
   diffuseColor.rgb*=mix(chalkColor,turfColor,turfAmount);
   float relief=(stone.r*.8+fine.r*.045)*(1.-turfAmount)*(1.-wet*.4);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(.94,.68,wet);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   // Screen-space relief uses the mip-filtered field: no tessellation or extra shell.
   vec3 dpdx=dFdx(-vViewPosition),dpdy=dFdy(-vViewPosition);
   vec3 r1=cross(dpdy,normal),r2=cross(normal,dpdx);
   float det=dot(dpdx,r1);
   normal=normalize(abs(det)*normal-sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2)*.20);`);
 };
 material.customProgramCacheKey=()=> 'needles-chalk-v1';
 return material;
}

function sampleSections(anchors,detail){
 const result=[];
 for(let i=0;i<anchors.length-1;i++){
  const a=anchors[i],b=anchors[i+1];
  const n=detail===0?Math.max(2,Math.ceil((b[0]-a[0])/4.5)):detail===1?2:1;
  for(let j=0;j<n;j++){
   const t=j/n,s=a.map((v,k)=>T.MathUtils.lerp(v,b[k],t));
   // Keep anchors exact; spend geometry on flutes, not random surface triangles.
   const erosion=Math.sin(t*Math.PI)*(noise(s[0]*.28,2)-.5);
   s[1]+=erosion*(detail===0?2.8:1.4);s[4]-=Math.abs(erosion)*1.2;
   result.push(s);
  }
 }
 result.push(anchors.at(-1));return result;
}

function crossSection(s,cape,detail){
 const [x,front,back,height,lip]=s,width=front-back;
 const ridge=back+width*(cape?.58:.48),notch=Math.sin(x*.48)*.55;
 const flute=Math.pow(.5+.5*Math.sin(x*.62+Math.sin(x*.15)),4)*Math.min(3.6,width*.13);
 // Narrow ledges and undercut foot; top joins the wall, with no overlapping layers.
 const points=[
  [front+2.2,-3,0],[front+1.8,Math.min(.6,lip*.06),0],[front+.7,Math.min(2.6,lip*.22),0],
  [front-.5,Math.min(5.7,lip*.35),0],
  [front-Math.min(1.1,width*.07)+notch*Math.min(1,width*.1)-flute,lip*.48,0],[front-Math.min(2.2,width*.12)-flute*.75,lip*.78,cape?.05:0],
  [front-Math.min(3,width*.18)-flute*.25,lip,cape?.55:0],
  ...(cape?[
   [front-width*.13,height*.985,1],
   [front-width*.43,height,1],
   [back+width*.24,height*.975,1],
   [back+width*.08,height*.56,1],
   [back+.3,height*.16,.35]
  ]:[[ridge,height,0],[back+width*.18,lip*.83,0],[back+.5,lip*.35,0]]),
  [back-1.4,.5,0],[back-2,-3,0]
 ];
 // Far LOD retains tide boundary, lip and ridge; all use the exact same shoreline.
 const keep=cape
  ?detail===2?[0,1,3,6,7,8,9,10,12,13]:detail===1?[0,1,2,3,5,6,7,8,9,10,11,12,13]:points.map((_,i)=>i)
  :detail===2?[0,1,3,6,7,8,10,11]:detail===1?[0,1,2,3,5,6,7,8,9,10,11]:points.map((_,i)=>i);
 return keep.map(i=>[x,points[i][1],points[i][0],points[i][2]]);
}

export function createChalkGeometry(anchors,cape,detail){
 const sections=sampleSections(anchors,detail),rows=sections.map(s=>crossSection(s,cape,detail));
 const p=[],turf=[],indices=[],w=rows[0].length;
 rows.forEach(row=>row.forEach(v=>{p.push(v[0],v[1],v[2]);turf.push(v[3])}));
 for(let i=0;i<rows.length-1;i++)for(let j=0;j<w-1;j++){
  const a=i*w+j,b=a+w;
  // Alternate diagonals avoid long directional pinching in the meadow.
  if((i+j)%2)indices.push(a,b,a+1,b,b+1,a+1);
  else indices.push(a,b,b+1,a,b+1,a+1);
 }
 // Close end sections and submerged underside without degenerate center rings.
 for(const [row,reverse] of [[0,false],[rows.length-1,true]]){
  const base=row*w;
  const shape=rows[row].map(v=>new T.Vector2(v[2],v[1]));
  for(const tri of T.ShapeUtils.triangulateShape(shape,[])){
   const ids=tri.map(i=>base+i);indices.push(...(reverse?ids.reverse():ids));
  }
 }
 for(let i=0;i<rows.length-1;i++){const a=i*w,b=a+w;indices.push(a,a+w-1,b,b,a+w-1,b+w-1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('turf',new T.Float32BufferAttribute(turf,1));g.setIndex(indices);
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
function outlineOf(anchors){return [
 ...anchors.map(s=>({x:s[0],z:s[1]+2.2})),
 ...anchors.slice().reverse().map(s=>({x:s[0],z:s[2]-2}))
 ];}

// Batched lighthouse: vertex-coloured geometry, one draw per LOD including rails.
function lighthouseGeometry(detail){
 const positions=[],colors=[],indices=[];
 const add=(g,color,x,y,z)=>{
  const p=g.attributes.position,n=positions.length/3,c=new T.Color(color);
  for(let i=0;i<p.count;i++){positions.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);colors.push(c.r,c.g,c.b)}
  if(g.index)for(const i of g.index.array)indices.push(n+i);
  else for(let i=0;i<p.count;i++)indices.push(n+i);g.dispose();
 };
 const sides=detail===0?12:detail===1?8:6;
 const cyl=(top,bottom,h,y,c)=>add(new T.CylinderGeometry(top,bottom,h,sides),c,247,y,-3.6);
 cyl(2.25,2.8,2,2.4,'#77796a');
 cyl(1.6,2,3.2,5,'#eee7cd');cyl(1.5,1.6,3.1,8.15,'#b64837');
 cyl(1.4,1.5,2.5,10.95,'#e7dfcc');cyl(1.3,1.4,2.8,13.6,'#b64837');
 cyl(2.1,2.1,.35,15.18,'#594e43');cyl(1.15,1.15,1.8,16.1,'#476768');
 cyl(.25,1.9,.65,17.35,'#c9bc91');
 if(detail<2){
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;add(new T.CylinderGeometry(.055,.055,1,4),'#564e41',247+Math.cos(a)*1.95,15.8,-3.6+Math.sin(a)*1.95)}
  const ring=new T.TorusGeometry(1.95,.06,3,16);ring.rotateX(Math.PI/2);add(ring,'#564e41',247,16.3,-3.6);
  for(let y=4;y<14;y+=3)add(new T.BoxGeometry(.45,.75,.12),'#354e52',247,y,-1.9);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g;
}

export function createChalkCoast(scene){
 const root=new T.Group();root.name='The Needles / chalk coast';root.position.set(CHALK_ORIGIN.x,0,CHALK_ORIGIN.z);root.scale.set(CHALK_SCALE.x,CHALK_SCALE.y,CHALK_SCALE.z);scene.add(root);
 const texture=createChalkTexture(),material=chalkMaterial(texture);
 const lods=[],obstacles=[],budgets=[0,0,0];
 for(const [i,anchors] of [CAPE,...STACKS].entries()){
  const cape=i===0,center=(anchors[0][0]+anchors.at(-1)[0])/2;
  const lod=new T.LOD();lod.name=cape?'Chalk headland':`Needle ${i}`;lod.position.x=center;
  for(let level=0;level<3;level++){
   const geometry=createChalkGeometry(anchors,cape,level);geometry.translate(-center,0,0);
   const mesh=new T.Mesh(geometry,material);mesh.name=`${lod.name} / LOD${level}`;mesh.castShadow=true;mesh.receiveShadow=true;
   lod.addLevel(mesh,level===0?0:level===1?(cape?380:270):(cape?800:650),.12);
   budgets[level]+=geometry.index.count/3;
  }
  root.add(lod);lods.push(lod);
  const outline=outlineOf(anchors).map(p=>({x:p.x*CHALK_SCALE.x,z:p.z*CHALK_SCALE.z})),minZ=Math.min(...outline.map(p=>p.z)),maxZ=Math.max(...outline.map(p=>p.z));
  obstacles.push({x:CHALK_ORIGIN.x,z:CHALK_ORIGIN.z,r:(anchors.at(-1)[0]-anchors[0][0])*CHALK_SCALE.x/2,
   rx:(anchors.at(-1)[0]-anchors[0][0])*CHALK_SCALE.x/2,rz:(maxZ-minZ)/2,
   type:cape?'chalk':'needle',outline,collisionOutline:outline});
 }
 const beacon=new T.LOD();beacon.name='Needles lighthouse';beacon.position.set(247,0,-3.6);
 const beaconMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.8});
 for(let level=0;level<3;level++){
  const g=lighthouseGeometry(level);g.translate(-247,0,3.6);
  const mesh=new T.Mesh(g,beaconMaterial);mesh.castShadow=true;mesh.receiveShadow=true;
  beacon.addLevel(mesh,[0,240,600][level],.12);budgets[level]+=g.index.count/3;
 }
 root.add(beacon);lods.push(beacon);
 // Shore-water proxies are independent of collision and do not block the channels.
 const waterProxies=[{x:-490,z:-565,r:76,rz:64},{x:-414,z:-558,r:63,rz:67},{x:-363,z:-529,r:32,rz:23},
  ...STACKS.map(a=>({x:CHALK_ORIGIN.x+(a[0][0]+a.at(-1)[0])/2,z:CHALK_ORIGIN.z-3,r:(a.at(-1)[0]-a[0][0])/2+2,rz:12}))]
  .map(p=>({x:CHALK_ORIGIN.x+(p.x-CHALK_ORIGIN.x)*CHALK_SCALE.x,z:CHALK_ORIGIN.z+(p.z-CHALK_ORIGIN.z)*CHALK_SCALE.z,r:p.r*CHALK_SCALE.x,rz:p.rz*CHALK_SCALE.z}));
 return {root,lods,obstacles,waterProxies,budgets,texture,
  getStats(){let triangles=0,draws=0;const levels=[];for(const lod of lods){const level=lod.getCurrentLevel();levels.push(level);lod.levels[level].object.traverse(o=>{if(o.isMesh){triangles+=o.geometry.index.count/3;draws++}})}return {triangles,draws,levels,budgets:[...budgets]}}};
}
