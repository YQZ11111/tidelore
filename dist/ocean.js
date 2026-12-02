import * as THREE from './three.module.js';

// This definition generates BOTH the GPU surface and CPU buoyancy samples.
export const WAVE_COMPONENTS = [
  {x:.085,z:.035,speed:1.05,weight:.65},
  {x:-.045,z:.12,speed:1.30,weight:.31},
  {x:.19,z:-.08,speed:1.72,weight:.14},
  {x:.028,z:.046,speed:.64,weight:.55},
];
export const SEA_ZONES = [
  [0,0,.48,'#52bcb6','#258b9b'],[-390,-90,.24,'#8bdbca','#43ada9'],
  [420,-240,1.55,'#367d9d','#193b60'],[380,330,.65,'#5bc7c5','#3685a4'],
  [-390,390,.28,'#d9acb6','#a980a3'],[520,-550,1.05,'#506e66','#1e343c'],
  [-330,-480,.88,'#5798a7','#2e617f'],
];
export function waveAmplitude(x,z){let a=0,w=0;for(const [cx,cz,amp] of SEA_ZONES){const q=Math.exp(-((x-cx)**2+(z-cz)**2)/70000);a+=q*amp;w+=q}return a/Math.max(w,1e-8)}
export function waveHeight(x,z,t){const a=waveAmplitude(x,z);let h=0;for(const c of WAVE_COMPONENTS)h+=Math.sin(x*c.x+z*c.z+t*c.speed)*c.weight;return a*h}
export function waveGradient(x,z,t){const d=.12;return {x:(waveHeight(x+d,z,t)-waveHeight(x-d,z,t))/(2*d),z:(waveHeight(x,z+d,t)-waveHeight(x,z-d,t))/(2*d)}}
const f=n=>Number(n).toFixed(6);
const zoneGLSL=SEA_ZONES.map(([x,z,a,c,d])=>{const b=new THREE.Color(c),v=new THREE.Color(d);return `q=exp(-dot(p-vec2(${f(x)},${f(z)}),p-vec2(${f(x)},${f(z)}))/70000.);total+=q;am+=q*${f(a)};base+=q*vec3(${f(b.r)},${f(b.g)},${f(b.b)});deep+=q*vec3(${f(v.r)},${f(v.g)},${f(v.b)});`}).join('\n');
export const WAVE_GLSL=`void biome(vec2 p,out float am,out vec3 base,out vec3 deep){float total=0.;float q;am=0.;base=vec3(0.);deep=vec3(0.);${zoneGLSL}total=max(total,.00000001);am/=total;base/=total;deep/=total;vec2 cp=(p-vec2(-340.,-580.))/vec2(420.,270.);float cw=exp(-dot(cp,cp))*.85;base=mix(base,vec3(.021,.145,.215),cw);deep=mix(deep,vec3(.006,.042,.089),cw);} float heightAt(vec2 p,float t){float a;vec3 b,d;biome(p,a,b,d);return a*(${WAVE_COMPONENTS.map(c=>`sin(dot(p,vec2(${f(c.x)},${f(c.z)}))+t*${f(c.speed)})*${f(c.weight)}`).join('+')});}`;
export function createOcean(scene){
  const uniforms={tentacles:{value:Array.from({length:48},()=>new THREE.Vector4(10000,10000,40,0))},time:{value:0},sunset:{value:0},boatPos:{value:new THREE.Vector2()},boatForward:{value:new THREE.Vector2(0,-1)},speed:{value:0},islands:{value:Array.from({length:32},()=>new THREE.Vector4(10000,10000,0,0))}};
  const material=new THREE.ShaderMaterial({uniforms,vertexShader:`uniform float time;varying vec3 world;${WAVE_GLSL}void main(){vec3 p=position;vec4 w=modelMatrix*vec4(p,1.);w.y=heightAt(w.xz,time);world=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float time;uniform float sunset;uniform vec2 boatPos;uniform vec2 boatForward;uniform float speed;uniform vec4 islands[32];uniform vec4 tentacles[48];varying vec3 world;${WAVE_GLSL}
  void main(){float a;vec3 base,deep;biome(world.xz,a,base,deep);float dx=(heightAt(world.xz+vec2(.2,0.),time)-heightAt(world.xz-vec2(.2,0.),time))/.4;float dz=(heightAt(world.xz+vec2(0.,.2),time)-heightAt(world.xz-vec2(0.,.2),time))/.4;
  dx+=sin(world.x*1.3+world.z*.7+time*1.8)*.045+sin(world.x*2.4-world.z+time)*.02;dz+=cos(world.z*1.5-world.x*.4+time)*.045;
  vec3 n=normalize(vec3(-dx,1.,-dz));vec3 viewDir=normalize(cameraPosition-world);float fresnel=pow(1.-max(dot(n,viewDir),0.),3.);vec3 light=normalize(vec3(-.5,1.,.35));vec3 halfV=normalize(light+viewDir);float spec=pow(max(dot(n,halfV),0.),180.);float diffuse=dot(n,light)*.5+.5;
  float coast=0.;for(int i=0;i<32;i++){vec2 shore=world.xz-islands[i].xy;float radius=max(islands[i].z,1.);float d=(length(shore/vec2(radius,max(islands[i].w,1.)))-1.)*radius;coast=max(coast,exp(-max(d,0.)*.075)*step(-3.,d));}
  float caustic=pow(max(0.,sin(world.x*.8+sin(world.z*.7+time*.5))*sin(world.z*.9+sin(world.x*.6-time*.3))),7.);
  vec2 chalkDelta=(world.xz-vec2(-340.,-580.))/vec2(520.,360.);float chalkWater=exp(-dot(chalkDelta,chalkDelta));vec3 c=mix(deep,base,.62+diffuse*.25);c=mix(c,vec3(.61,.83,.79),fresnel*mix(.55,.25,chalkWater));c+=coast*vec3(.12,.18,.12)+coast*caustic*.14;
  float crest=smoothstep(.9,1.45,world.y/max(a,.1))*.14;float shoreFoam=coast*smoothstep(.65,.95,sin(world.x*.7+world.z*.5-time*1.5))*.28;
  vec2 delta=world.xz-boatPos;float aft=-dot(delta,boatForward);float side=abs(delta.x*boatForward.y-delta.y*boatForward.x);float wake=exp(-pow((side-(1.8+aft*.19))/.6,2.))*exp(-max(aft,0.)*.065)*step(2.,aft)*clamp(speed/8.,0.,1.);
  c=mix(c,vec3(.86,.94,.85),clamp(crest+shoreFoam+wake*.6,0.,.8));c+=vec3(1.,.86,.6)*spec*.9;c=mix(c,c*vec3(1.13,.78,.76),sunset*.55);float fog=1.-exp(-length(cameraPosition-world)*mix(.0013,.00035,chalkWater));c=mix(c,mix(vec3(.55,.77,.75),vec3(.76,.51,.43),sunset),fog);float shadow=0.;if(length(world.xz-vec2(520.,-550.))<180.){for(int i=0;i<48;i++){vec4 samplePoint=tentacles[i];float depth=max(samplePoint.z,0.);float blur=.5+depth*.22+length(cameraPosition-world)*.009;float radius=samplePoint.w+blur;float d=length(world.xz-samplePoint.xy);float attenuation=exp(-depth*.13)*exp(-length(cameraPosition-world)*.0025);shadow=max(shadow,exp(-d*d/max(radius*radius,1.))*attenuation*step(.01,samplePoint.w));}}c=mix(c,vec3(.045,.065,.061),shadow*.65);gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }`});
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(3000,3000,480,480),material);surface.rotation.x=-Math.PI/2;surface.frustumCulled=false;scene.add(surface);return {surface,uniforms};
}

