import * as THREE from './three.module.js';

// Shared shorelines keep the chart, terrain and navigable coastline aligned.
export const ARCHIPELAGO = [
 [-32,-42,23,'tropical'],[43,-65,12,'rock'],[-65,39,11,'tropical'],[83,22,7,'rock'],
 [-461,-157,64,'tropical'],[-510,-82,24,'tropical'],[-432,-212,17,'rock'],
 [490,-300,34,'rock'],[555,-338,16,'rock'],[737,-160,49,'rock'],
 [350,265,42,'tropical'],[435,296,19,'tropical'],[476,380,12,'rock'],
 [-458,365,48,'salt'],[-352,462,35,'salt'],[-522,438,19,'salt'],
 [-670,-232,58,'tropical'],[-720,-168,21,'rock'],[85,567,53,'tropical'],
 [166,606,18,'tropical'],[-620,675,42,'salt'],[600,-660,43,'rock'],[665,-712,20,'rock'],
];
export function shoreline(size,phase=0){return Array.from({length:48},(_,i)=>{const a=i/48*Math.PI*2,r=1+.10*Math.sin(a*3+phase)+.055*Math.cos(a*5-phase)+.025*Math.sin(a*9);return {x:Math.cos(a)*size*r,z:Math.sin(a)*size*.68*r};});}
export function createLand(parent,size,type,phase){
 const outline=shoreline(size,phase),height=type==='rock'?size*.35:type==='salt'?size*.065:size*.17;
 const palette=type==='salt'?['#b9b7a6','#ded4bf','#f3e7d2','#d8c6be','#c5b6aa']:type==='rock'?['#5f807e','#a7b2a0','#c4c3a7','#7e8d7b','#637763']:['#71aaa0','#c9cda6','#ead8ab','#91ab6e','#678a58'];
 const rings=[{r:1.12,y:-2.3},{r:1,y:.2},{r:.83,y:1.25},{r:.58,y:height*.65+1},{r:.24,y:height+1},{r:0,y:height*.9+1}];
 const positions=[],colors=[],indices=[];
 rings.forEach((ring,j)=>outline.forEach((p,i)=>{positions.push(p.x*ring.r,ring.y+(j>2?Math.sin(i*.7+phase)*height*.07:0),p.z*ring.r);const c=new THREE.Color(palette[Math.min(j,4)]).multiplyScalar(1+.035*Math.sin(i*2.3+j));colors.push(c.r,c.g,c.b);}));
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<48;i++){const a=j*48+i,b=j*48+(i+1)%48;indices.push(a,a+48,b,b,a+48,b+48);}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
 const land=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,flatShading:true,side:THREE.DoubleSide}));land.castShadow=true;land.receiveShadow=true;parent.add(land);
 return {outline,height};
}

export function renderChart(islands,zones,limit){
 const point=(x,z)=>[50+x/limit*50,50+z/limit*50];
 const path=(o,scale=1)=>'M'+(o.outline||shoreline(o.rx||o.r)).map(p=>point(o.x+p.x*scale,o.z+p.z*scale).map(n=>n.toFixed(3)).join(',')).join('L')+'Z';
 let svg='<defs><radialGradient id="chartBase"><stop stop-color="#569eaa"/><stop offset="1" stop-color="#214e68"/></radialGradient>';
 zones.forEach((z,i)=>svg+=`<radialGradient id="zone${i}"><stop stop-color="${z[3]}" stop-opacity=".8"/><stop offset="1" stop-color="${z[3]}" stop-opacity="0"/></radialGradient>`);
 svg+='</defs><rect width="100" height="100" fill="url(#chartBase)"/>';
 zones.forEach((z,i)=>{const [x,y]=point(z[0],z[1]);svg+=`<ellipse cx="${x}" cy="${y}" rx="25" ry="23" fill="url(#zone${i})"/>`;});
 for(let i=10;i<100;i+=10)svg+=`<path d="M${i} 0V100M0 ${i}H100" stroke="#d3eee1" stroke-opacity=".09" stroke-width=".18"/>`;
 for(const scale of [2.3,1.65,1.2])for(const o of islands)svg+=`<path d="${path(o,scale)}" fill="#8ed9c6" fill-opacity=".09" stroke="#c1e8d3" stroke-opacity=".22" stroke-width=".14"/>`;
 for(const o of islands){svg+=`<path d="${path(o)}" fill="${o.type==='needle'||o.type==='chalk'?'#eeeede':o.type==='salt'?'#e1c9bc':'#e8dcb3'}" stroke="#f3e9ca" stroke-width=".2"/><path d="${path(o,.72)}" fill="${o.type==='needle'?'#e4e5d7':o.type==='rock'?'#82968a':o.type==='salt'?'#bdaea5':'#8ba575'}"/><path d="${path(o,.40)}" fill="#526f61" fill-opacity=".4"/>`;}
 return svg;
}
