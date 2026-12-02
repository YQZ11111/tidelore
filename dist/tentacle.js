import * as T from './three.module.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
export const TENTACLE_RINGS=96,TENTACLE_SIDES=18;
export function tentacleRadius(u){return .045+2.65*Math.pow(1-u,1.14)}
// Ring density increases along the slender exposed section, away from the deep root.
function parameter(i){const k=i/TENTACLE_RINGS;return k<.15?k/.15*.32:.32+(k-.15)/.85*.68}
export function createTentacle(){
 const root=new T.Group();root.name='reference-tentacle';
 const geometry=new T.BufferGeometry();const count=(TENTACLE_RINGS+1)*(TENTACLE_SIDES+1),positions=new Float32Array(count*3),colors=new Float32Array(count*3),indices=[];
 const c=new T.Color(),burgundy=new T.Color('#701332'),ridge=new T.Color('#9f2049'),belly=new T.Color('#95425a');
 for(let i=0;i<=TENTACLE_RINGS;i++)for(let j=0;j<=TENTACLE_SIDES;j++){const u=parameter(i),a=j/TENTACLE_SIDES*Math.PI*2,fold=Math.pow(.5+.5*Math.cos(u*48*Math.PI),8);c.copy(burgundy).lerp(ridge,fold*.62+(.5+.5*Math.sin(i*1.79+j*2.31))*.14).lerp(belly,Math.pow(Math.max(0,Math.cos(a)),6)*.2);const k=(i*(TENTACLE_SIDES+1)+j)*3;colors.set([c.r,c.g,c.b],k);if(i<TENTACLE_RINGS&&j<TENTACLE_SIDES){const a=i*(TENTACLE_SIDES+1)+j,b=a+TENTACLE_SIDES+1;indices.push(a,b,a+1,b,b+1,a+1)}}
 geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('color',new T.BufferAttribute(colors,3));geometry.setIndex(indices);
 const skin=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.03,side:T.DoubleSide}));skin.castShadow=true;skin.receiveShadow=true;skin.frustumCulled=false;root.add(skin);
 // Real concave cups, not torus rings: flared lips surround deep dark recesses.
 const profile=[[0,.035],[.27,.035],[.44,.12],[.59,.3],[.81,.43],[1,.36],[1.03,.27],[.94,.14],[.73,-.02],[.4,-.1]].map(([x,y])=>new T.Vector2(x,y));
 const cupGeometry=new T.LatheGeometry(profile,14);const cp=cupGeometry.attributes.position,cc=[];for(let i=0;i<cp.count;i++){const r=Math.hypot(cp.getX(i),cp.getZ(i));c.set(r<.5?'#4a162b':r<.8?'#a65e6c':'#be7780');cc.push(c.r,c.g,c.b)}cupGeometry.setAttribute('color',new T.Float32BufferAttribute(cc,3));
 const cups=new T.InstancedMesh(cupGeometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.65,side:T.DoubleSide}),88);cups.frustumCulled=false;cups.castShadow=true;root.add(cups);
 const dummy=new T.Object3D();let curve;let front=V(0,0,1);
 function frame(u){const p=curve.getPoint(u),t=curve.getTangent(u).normalize();let n=front.clone().addScaledVector(t,-front.dot(t));if(n.lengthSq()<.015)n=V(1,0,0).addScaledVector(t,-t.x);n.normalize();return {p,t,n,b:new T.Vector3().crossVectors(t,n).normalize()}}
 return {root,skin,cups,setCurve(points,facing){curve=new T.CatmullRomCurve3(points,false,'centripetal');front.copy(facing).normalize();const pa=geometry.attributes.position;
  for(let i=0;i<=TENTACLE_RINGS;i++){const u=parameter(i),{p,n,b}=frame(u),r=tentacleRadius(u);for(let j=0;j<=TENTACLE_SIDES;j++){const a=j/TENTACLE_SIDES*Math.PI*2;const rib=1+.045*Math.pow(.5+.5*Math.cos(u*48*Math.PI+Math.sin(a)*.7),9);const rr=r*rib;pa.setXYZ(i*(TENTACLE_SIDES+1)+j,p.x+rr*(n.x*Math.cos(a)+b.x*Math.sin(a)),p.y+rr*(n.y*Math.cos(a)+b.y*Math.sin(a)),p.z+rr*(n.z*Math.cos(a)+b.z*Math.sin(a)))}}
  pa.needsUpdate=true;geometry.computeVertexNormals();
  for(let i=0;i<44;i++)for(let row=0;row<2;row++){const u=.18+.795*(1-Math.pow(1-i/44,1.6)),{p,n,b}=frame(u),r=tentacleRadius(u),side=row===0?-.43:.43;const direction=n.clone().multiplyScalar(.9).addScaledVector(b,side).normalize();dummy.position.copy(p).addScaledVector(direction,r*.98);dummy.quaternion.setFromUnitVectors(V(0,1,0),direction);dummy.scale.setScalar(r*.43);dummy.updateMatrix();cups.setMatrixAt(i*2+row,dummy.matrix)}cups.instanceMatrix.needsUpdate=true;
 },sample(u){return curve.getPoint(u)},setDetail(distance){cups.visible=distance<155;}};
}
