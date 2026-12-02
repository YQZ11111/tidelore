import * as T from './three.module.js';
const materials=new Map();
export function material(color){if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.83,flatShading:true}));return materials.get(color)}
export function part(parent,geometry,color,x=0,y=0,z=0){const m=new T.Mesh(geometry,material(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
const box=(p,c,x,y,z,w,h,d)=>part(p,new T.BoxGeometry(w,h,d),c,x,y,z);
export function rock(p,c,x,y,z,sx,sy,sz,detail=1){const m=part(p,new T.IcosahedronGeometry(1,detail),c,x,y,z);m.scale.set(sx,sy,sz);return m}
export function bar(p,a,b,r,c){const v=new T.Vector3().subVectors(b,a);const m=part(p,new T.CylinderGeometry(r,r,v.length(),8),c);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m}
function tube(p,points,r,c,segments=32){return part(p,new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,r,8,false),c)}
function torus(p,c,x,y,z,r,thick){return part(p,new T.TorusGeometry(r,thick,8,24),c,x,y,z)}
const v=(x,y,z)=>new T.Vector3(x,y,z);
export function createTrawler(){
 const root=new T.Group();root.rotation.order='YXZ';
 // Lofted hull: fine bow, flared shoulders, broad working stern, V-shaped keel.
 const sections=[[-5.8,.04],[-4.7,1.2],[-3.2,2.1],[-1,2.45],[1.8,2.5],[4.1,2.2]];const vertices=[],indices=[];
 for(const [z,w] of sections){for(const [x,y] of [[-w,1],[-w*.92,-.1],[-w*.45,-1.3],[0,-1.65],[w*.45,-1.3],[w*.92,-.1],[w,1]])vertices.push(x,y,z)}
 for(let s=0;s<sections.length-1;s++)for(let j=0;j<6;j++){const a=s*7+j,b=a+7;indices.push(a,b,a+1,b,b+1,a+1)}
 indices.push(35,36,41,36,37,41,37,38,41,38,39,41,39,40,41);
 const hullG=new T.BufferGeometry();hullG.setAttribute('position',new T.Float32BufferAttribute(vertices,3));hullG.setIndex(indices);hullG.computeVertexNormals();const hull=part(root,hullG,'#315c60');hull.material.side=T.DoubleSide;
 const outline=[v(0,1.04,-5.8),v(1.2,1.04,-4.7),v(2.1,1.04,-3.2),v(2.45,1.04,-1),v(2.5,1.04,1.8),v(2.2,1.04,4.1),v(-2.2,1.04,4.1),v(-2.5,1.04,1.8),v(-2.45,1.04,-1),v(-2.1,1.04,-3.2),v(-1.2,1.04,-4.7),v(0,1.04,-5.8)];
 tube(root,outline,.12,'#e0d4af',60);tube(root,outline.map(p=>v(p.x*.98,.55,p.z)),.085,'#c38056',60);
 const shape=new T.Shape();outline.forEach((p,i)=>i?shape.lineTo(p.x,-p.z):shape.moveTo(p.x,-p.z));const deck=part(root,new T.ShapeGeometry(shape),'#998c69',0,1,0);deck.rotation.x=-Math.PI/2;
 for(let x=-2;x<=2;x+=.36)box(root,'#b8aa7e',x,1.025,1.7,.025,.02,4.4);
 // Wheelhouse and framing; separate glass panels retain a substantial silhouette.
 box(root,'#ddd8be',0,2.22,-1.8,3.35,2.45,2.8);box(root,'#477477',0,3.55,-1.8,3.75,.28,3.15);
 const glass=new T.MeshStandardMaterial({color:'#426a71',roughness:.18,metalness:.4});
 for(const x of [-.82,.82]){const m=box(root,'#426a71',x,2.7,-3.215,1.34,1.08,.055);m.material=glass;box(root,'#e9e1c6',x,2.12,-3.25,1.45,.08,.1);bar(root,v(x-.4,2.3,-3.27),v(x+.2,2.9,-3.27),.025,'#273d42')}
 for(const side of [-1,1]){const m=box(root,'#426a71',side*1.69,2.75,-2, .04,1.05,1.6);m.material=glass;box(root,'#bbc0aa',side*1.7,2.05,-.7,.06,1.9,.68);box(root,'#33494a',side*1.75,2.05,-.53,.07,.12,.19);for(let z=-4;z<4;z+=1.35){const w=z<-3?1.3:2.35;bar(root,v(side*w,1.05,z),v(side*w,1.78,z),.035,'#aeb9ab')}tube(root,[v(side*1.3,1.78,-4),v(side*2.35,1.78,-2.9),v(side*2.4,1.78,1),v(side*2.1,1.78,3.8)],.045,'#ccd0ba');}
 // Mast, aerial, radar, deck lamp, exhaust and navigation lamps.
 bar(root,v(.6,3.7,-1.3),v(.6,6.1,-1.3),.075,'#d4c7a6');bar(root,v(-.65,5.1,-1.3),v(1.7,5.1,-1.3),.05,'#d4c7a6');bar(root,v(-1,3.6,-2),v(-1.15,6.4,-2),.022,'#303b3a');
 const radar=new T.Group();radar.position.set(.6,5.6,-1.3);root.add(radar);box(radar,'#e7e3d0',0,0,0,1.9,.14,.22);
 const lamp=part(root,new T.CylinderGeometry(.25,.25,.45,12),'#e8b976',0,3.8,-3.1);lamp.rotation.x=Math.PI/2;
 part(root,new T.CylinderGeometry(.16,.18,2.4,10),'#434947',-1.25,3.1,.1);const exhaust=bar(root,v(-1.25,4.25,.1),v(-1.25,4.25,.5),.2,'#434947');
 rock(root,'#a95742',-1.8,3.6,-2.5,.13,.13,.13);rock(root,'#679c76',1.8,3.6,-2.5,.13,.13,.13);
 // Aft machinery, nets, fish boxes, rope coils and fenders.
 box(root,'#4c6865',0,1.38,1.5,1.7,.65,1.1);for(const z of [1.15,1.35,1.55,1.75])box(root,'#273f40',0,1.72,z,1.3,.03,.045);
 for(const [x,z] of [[-1.35,2.6],[1.2,2.9]]){box(root,'#ba9a62',x,1.35,z,.85,.6,.95);for(let j=0;j<4;j++)box(root,'#665f48',x,1.37+j*.12,z+.49,.7,.04,.02)}
 for(let i=0;i<4;i++){const r=torus(root,'#cab990',1.25,1.12+i*.035,.8,.35+i*.06,.035);r.rotation.x=Math.PI/2;}
 const winch=part(root,new T.CylinderGeometry(.38,.38,.8,12),'#526965',-1.1,1.7,1);winch.rotation.z=Math.PI/2;for(let j=0;j<8;j++){const r=torus(root,'#bcae82',-1.45+j*.1,1.7,1,.3,.036);r.rotation.y=Math.PI/2;}
 for(let j=0;j<9;j++){bar(root,v(-1.9+j*.16,1.07,3),v(-1.7+j*.16,1.5,3.8),.018,'#426257');bar(root,v(-1.9,1.1+j*.045,3+j*.08),v(-.4,1.1+j*.045,3+j*.08),.018,'#426257')}
 for(const side of [-1,1])for(const z of [-.3,2.6]){const tyre=torus(root,'#293b3d',side*2.48,.5,z,.42,.15);tyre.rotation.y=Math.PI/2;bar(root,v(side*2.4,1.6,z),v(side*2.48,.85,z),.025,'#c9b98c')}
 const life=torus(root,'#d49358',1.73,1.9,-.6,.43,.13);life.rotation.y=Math.PI/2;
 const propeller=new T.Group();propeller.position.set(0,-.65,4.55);root.add(propeller);for(let i=0;i<3;i++){const blade=box(propeller,'#9d8a56',0,.37,0,.27,.7,.1);blade.rotation.z=i*Math.PI*2/3;blade.position.set(Math.sin(i*2.094)*.3,Math.cos(i*2.094)*.3,0)}box(root,'#3e5956',0,-.6,5,.12,1.2,.7);
 return {root,radar,propeller,exhaustPosition:v(-1.25,4.4,.5)};
}

export function createRod(boat){
 const group=new T.Group();group.position.set(1.65,1.25,2);boat.add(group);
 const handle=bar(group,v(0,0,0),v(.25,.85,0),.09,'#b9a077');bar(group,v(.03,.1,.03),v(.13,.5,.03),.105,'#36453f');
 const reel=part(group,new T.CylinderGeometry(.19,.19,.22,16),'#82928d',-.05,.45,.15);reel.rotation.z=Math.PI/2;bar(group,v(-.15,.45,.15),v(-.36,.55,.15),.025,'#a4aaa0');rock(group,'#334c4b',-.36,.55,.15,.065,.065,.065);
 const segments=[];for(let i=0;i<24;i++)segments.push(part(group,new T.CylinderGeometry(.018+(1-i/24)*.035,.02+(1-i/24)*.036,1,8),'#344c48'));
 const guides=[];for(let i=0;i<7;i++)guides.push(torus(group,'#b9bcb0',0,0,0,.08-i*.008,.014));
 const tip=new T.Vector3();function update(tension,time){const curve=new T.CubicBezierCurve3(v(.25,.85,0),v(.75,2.8,0),v(2.2,4.5-tension*.65,0),v(3.8,3.3-tension*1.2,0));for(let i=0;i<24;i++){const a=curve.getPoint(i/24),b=curve.getPoint((i+1)/24);const d=b.clone().sub(a);segments[i].position.copy(a).add(b).multiplyScalar(.5);segments[i].scale.y=d.length();segments[i].quaternion.setFromUnitVectors(v(0,1,0),d.normalize())}guides.forEach((g,i)=>{g.position.copy(curve.getPoint((i+1)/7));g.position.z=.065;g.rotation.y=Math.PI/2});tip.copy(curve.getPoint(1));group.rotation.z=-.08+Math.sin(time*1.8)*tension*.025;boat.updateMatrixWorld(true);return group.localToWorld(tip.clone())}return {group,update};
}

export function meadowTree(parent,x,y,z,s,random){const g=new T.Group();g.position.set(x,y,z);g.scale.setScalar(s);parent.add(g);bar(g,v(0,0,0),v(.2,5,0),.3,'#79634d');for(let i=0;i<5;i++){const a=i*2.4;bar(g,v(.1,2.8,0),v(Math.sin(a)*1.8,4.2,Math.cos(a)*1.8),.11,'#79634d');rock(g,['#6e9256','#7f9c5c','#91aa65'][i%3],Math.sin(a)*1.3,5+random(),Math.cos(a)*1.3,2,1.9,1.7,1)}return g}
export function detailIsland(parent,size,type,random){
 for(let i=0;i<13;i++){const a=random()*Math.PI*2,r=size*(.45+random()*.45);const m=rock(parent,type==='salt'?'#e8ddd2':['#84948a','#9ea79a','#6f837d'][i%3],Math.sin(a)*r,1,Math.cos(a)*r*.6,.5+random()*1.7,.4+random()*1.4,.7+random()*1.7,1);m.rotation.set(random()*.4,random()*6,random()*.4);if(i%3===0)rock(parent,'#8b9b65',m.position.x,m.position.y+.65,m.position.z,.8,.3,.7,0)}
 if(type==='salt')return;
 const blades=new T.InstancedMesh(new T.ConeGeometry(.13,.8,3),material('#7b9d59'),180);const dummy=new T.Object3D();for(let i=0;i<180;i++){const a=random()*6.28,r=Math.sqrt(random())*size*.5;dummy.position.set(Math.sin(a)*r,2.1,Math.cos(a)*r*.6);dummy.rotation.set((random()-.5)*.4,random()*6,(random()-.5)*.4);dummy.scale.setScalar(.5+random());dummy.updateMatrix();blades.setMatrixAt(i,dummy.matrix)}parent.add(blades);
 for(let i=0;i<9;i++){const x=(random()-.5)*size,z=(random()-.5)*size*.4;rock(parent,'#a4b77a',x,2,z,.6,.7,.6,0);rock(parent,'#e3c58b',x,2.6,z,.1,.1,.1,0)}
}

