'use strict';
const T=THREE,V=T.Vector3, bridge=document.body.dataset.site==='dolsan';
const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.075,3400);
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
const highDefault=innerWidth>1024&&!(navigator.maxTouchPoints>0)&&(navigator.hardwareConcurrency||8)>4;
const uQuality={value:+highDefault},levels=[],columns=[],beam={value:new T.Vector3(0,0,0)};
const deckHeightAt=x=>23+.82*Math.max(0,1-(x/370)**2);
const lod=(obj,low,high=obj.count)=>levels.push(q=>{obj.count=q?high:low});
const limitAniso=renderer.capabilities.getMaxAnisotropy();
function filtered(texture){
 const update=high=>{const n=Math.min(high?8:2,limitAniso);if(texture.anisotropy!==n){texture.anisotropy=n;texture.needsUpdate=true}};
 levels.push(update);update(uQuality.value);return texture;
}
function changeQuality(high){
 uQuality.value=+high;
 renderer.shadowMap.enabled=high;renderer.shadowMap.needsUpdate=true;
 for(const update of levels)update(high);
 size();
}
// Fold static parts into one indexed vertex-colour mesh, preserving normals.
function combine(parts,material){
 const pos=[],normal=[],color=[],index=[],p=new V();
 for(const part of parts){
 part.updateMatrix();const geo=part.geometry,a=geo.attributes,mat=part.matrix;
 const nm=new T.Matrix3().getNormalMatrix(mat),offset=pos.length/3;
 for(let i=0;i<a.position.count;i++){
 p.fromBufferAttribute(a.position,i).applyMatrix4(mat);pos.push(p.x,p.y,p.z);
 p.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);normal.push(p.x,p.y,p.z);
 const c=part.material.color;color.push(c.r,c.g,c.b);
 }
 for(let i=0;i<(geo.index?.count??a.position.count);i++)index.push(offset+(geo.index?geo.index.getX(i):i));
 }
 const g=new T.BufferGeometry();
 for(const [name,arr] of Object.entries({position:pos,normal,color}))g.setAttribute(name,new T.Float32BufferAttribute(arr,3));
 g.setIndex(index);
 return new T.Mesh(g,material||new T.MeshStandardMaterial({vertexColors:true,roughness:.58}));
}
renderer.shadowMap.enabled=highDefault;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
document.body.append(renderer.domElement);
const canvas=renderer.domElement;
function size(){
 renderer.setPixelRatio(uQuality.value?Math.min(devicePixelRatio,2):1);
 renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
onresize=size;size();
const sun=new T.DirectionalLight(),ambient=new T.HemisphereLight(0xfffafa,0xe4cbad);
scene.add(sun,ambient,sun.target);sun.castShadow=true;
const span=bridge?370:39;
Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.2,far:span*5});
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=bridge?.14:.026;sun.shadow.bias=-.00015;
const night={value:0},clock={value:0},sky={value:new T.Color()},mist={value:new T.Color()};
const raw=Uint8Array.from(atob(window.Y3D),c=>c.charCodeAt(0)),ints=new Uint32Array(raw.buffer),floats=new Float32Array(raw.buffer);
const groups={},shapes=[new T.BoxGeometry()],maps=[];
let off=2;
for(let i=0;i<ints[1];i++,off+=12){
 const type=ints[off],m=ints[off+1],key=type+':'+m;
 (groups[key]??=[]).push(off);
}
for(let i=1;i<=5;i++){
 const n=ints[off++],l=ints[off++],g=new T.BufferGeometry(),buf=new T.InterleavedBuffer(floats.slice(off,off+n),8);off+=n;
 g.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));
 g.setAttribute('normal',new T.InterleavedBufferAttribute(buf,3,3));
 g.setAttribute('uv',new T.InterleavedBufferAttribute(buf,2,6));
 g.setIndex(new T.BufferAttribute(ints.slice(off,off+l),1));off+=l;shapes.push(g);
}
for(let i=0;i<4;i++,off+=65536){
 const tex=new T.DataTexture(raw.subarray(off*4,(off+65536)*4),256,256);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;filtered(tex);tex.needsUpdate=true;maps.push(tex);
}
const relief=[];
for(let i=0;i<7;i++,off+=16384){
 const t=new T.DataTexture(raw.subarray(off*4,(off+16384)*4),128,128);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;filtered(t);t.needsUpdate=true;relief.push(t);
}
// HDR radiance in linear sRGB. Generate each time of day on first use.
const sunDir={value:new T.Vector3()},envs=[];
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.outputColorSpace=T.SRGBColorSpace;
function lightProbe(i){
 if(!envs[i]){
 const w=512,h=256,data=new Float32Array(w*h*4),dir=new V(),color=new T.Color();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const u=((x+.5)/w-.5)*Math.PI*2,v=((y+.5)/h-.5)*Math.PI;
 dir.set(Math.cos(v)*Math.cos(u),Math.sin(v),Math.cos(v)*Math.sin(u));
 const s=Math.max(0,dir.dot(sunDir.value)),m=Math.max(0,dir.y);
 color.copy(mist.value).lerp(sky.value,Math.sqrt(m)).multiplyScalar([.61,.34,.065][i]);
 if(dir.y<0)color.lerp(new T.Color(bridge?0x183245:0x47372b),Math.min(1,-dir.y*5)).multiplyScalar(i===2?.05:.62);
 color.add(sun.color.clone().multiplyScalar(Math.pow(s,1500)*[21,9,.08][i]+Math.pow(s,16)*[.43,.45,.01][i]));
 data.set([color.r,color.g,color.b,1],4*(y*w+x));
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
 tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;
 const gen=new T.PMREMGenerator(renderer);envs[i]=gen.fromEquirectangular(tex);gen.dispose();tex.dispose();
 }
 scene.environment=envs[i].texture;
}
let seed=23043;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function canopy(){
 const c=document.createElement('canvas');c.width=c.height=512;
 const ctx=c.getContext('2d');
 function twig(x,y,angle,len,n){
 const a=x+Math.cos(angle)*len,b=y+Math.sin(angle)*len;
 ctx.strokeStyle='#514536';ctx.lineWidth=n*.9;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
 if(n>1){
 for(let j=-1;j<=1;j++)twig(a,b,angle*.71-.455+j*(.48+rand()*.64),len*(.51+rand()*.24),n-1);
 }else{
 for(let j=0;j<85;j++){
 const t=rand()*6.28,r=Math.sqrt(rand()),u=a+Math.sin(t)*r*32,v=b+Math.cos(t)*r*23;
 let l=29+(1-v/512)*50+rand()*53;
 ctx.fillStyle='rgb('+l*.91+','+l*1.13+','+l*.71+')';
 ctx.beginPath();ctx.ellipse(u,v,2+rand()*5,2+rand()*2,t,0,6.29);ctx.fill();
 }
 }
 }
 for(let j=-2;j<=2;j++)twig(256,486,-1.57+j*.55,129,5);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;filtered(map);return map;
}
// Matching moisture / wear mask for the soil and grass roots.
function turf(x,z){
 const q=x+.83*Math.sin(z*1.44)+.25*Math.sin(x*4+z*3);
 const p=z+.72*Math.cos(x*.81)+.16*Math.sin(z*5-x*6);
 const a=.54+.16*Math.sin(q*.9+p*.42)+.12*Math.sin(p*1.62-q*.66)+.09*Math.cos(q*2.4+p*1.81)+.072*Math.sin(q*6-p*4);
 return Math.min(1,Math.max(0,a+Math.min(0,(Math.abs(x)-3.55)*.38)));
}
const soil=(()=>{
 if(bridge)return null;
 const src=new Uint8Array(1024*512);
 for(let j=0;j<512;j++)for(let i=0;i<1024;i++)src[j*1024+i]=255*turf(i/16-32,j/16+9);
 const t=new T.DataTexture(src,1024,512,T.RedFormat);
 t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
})();
function scatter(items,grass=false){
 const count=grass?74000:items.length*4;
 const geo=grass?new T.BufferGeometry():new T.PlaneGeometry(1,1,2,3);
 if(grass){
 geo.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.57,1,.35],3));
 geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1],2));geo.computeVertexNormals();
 }
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,map:grass?null:canopy(),alphaTest:.35});
 mat.customProgramCacheKey=()=>grass?'blade':'tree';
 mat.onBeforeCompile=s=>{
 s.uniforms.time=clock;s.uniforms.night=night;
 s.fragmentShader='uniform float night;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight*=mix(${grass?'.87':'2.09'},.08,night);
 #include <opaque_fragment>`);
 s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 transformed.x+=uv.y*sin(time*1.4+instanceMatrix[3].x+instanceMatrix[3].z)*${grass?'.39':'.014'};`);
 };
 const mesh=new T.InstancedMesh(geo,mat,count),obj=new T.Object3D();
 for(let i=0;i<count;i++){
 if(grass){
 const x=(rand()<.5?-1:1)*(2.44+rand()**1.56*31),z=10.6+rand()*28.75;
 const lush=turf(x,z);
 obj.position.set(x,-.019,z);obj.scale.set(.009+rand()*.023,(.065+rand()*.109)*lush,.08);
 obj.rotation.y=rand()*6.28;
 mesh.setColorAt(i,new T.Color(rand()>lush?0xb1a06a:0x86934f).multiplyScalar(.48+rand()*.95));
 }else{
 const o=items[i>>2],r=floats[o+9],a=i%4*1.571+rand()*.4;
 obj.position.set(floats[o+3]+Math.cos(a)*r*.24,floats[o+4]+r*(.41+rand()*.23),floats[o+5]+Math.sin(a)*r*.24);
 obj.scale.set(r*(.73+rand()*.43),r*(.8+rand()*.47),1);obj.rotation.set(rand()*.35-.17,a,rand()*.32-.16);
 mesh.setColorAt(i,new T.Color(rand()<.56?0x859567:0xa19c6e).multiplyScalar(.64+rand()*.91));
 }
 obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
 }
 if(grass)lod(mesh,10000);else {
 // Interleave the four canopy layers so the low tier keeps every tree.
 const matrix=mesh.instanceMatrix.array.slice(),colors=mesh.instanceColor.array.slice();
 for(let i=0;i<count;i++){
 const k=(i%items.length)*4+Math.floor(i/items.length);
 mesh.instanceMatrix.array.set(matrix.subarray(k*16,k*16+16),i*16);
 mesh.instanceColor.array.set(colors.subarray(k*3,k*3+3),i*3);
 }
 lod(mesh,items.length);
 }
 mesh.receiveShadow=true;mesh.castShadow=!grass;scene.add(mesh);
}
function motes(){
 const pos=[];for(let i=0;i<1750;i++)pos.push(rand()*58-29,1.6+rand()*4.5,rand()*15-6);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 const mat=new T.ShaderMaterial({uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`uniform float clock;varying float lum;void main(){
 vec3 p=position+.13*sin(clock*.43+position.yzx*4.);
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;gl_PointSize=clamp(11./(-mv.z),.6,3.);
 lum=.47*smoothstep(1.,4.,p.z+p.y)*(.62+.38*sin(p.x+clock))*(1.-smoothstep(8.,21.,-mv.z));}`,
 fragmentShader:`varying float lum;void main(){gl_FragColor=vec4(1.,.8,.45,lum*(1.-smoothstep(.18,.5,length(gl_PointCoord-.5))));}`});
 levels.push(q=>geo.setDrawRange(0,q?1750:525));scene.add(new T.Points(geo,mat));
}
// Integrate warm single scattering only up to the first opaque surface.
const shafts=`
 vec3 ray=wp-cameraPosition;float travel=min(length(ray),32.);
 vec3 stepRay=normalize(ray)*travel/24.;
 vec3 q=cameraPosition+stepRay*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 float air=0.;
 for(int j=0;j<24;j++,q+=stepRay){
 float dz=9.-q.z;
 float aperture=1.-smoothstep(5.25,5.85,q.y+.31*dz);
 float gap=abs(mod(q.x+.68*dz,4.)-2.);aperture*=.42+.58*smoothstep(.34,.92,gap);
 air+=aperture*smoothstep(.23,.51,gap)*(1.-smoothstep(28.,31.,abs(q.x)))*smoothstep(.0,.5,dz)*smoothstep(1.42,2.,q.y)*smoothstep(-5.,1.,q.z);
 }
 outgoingLight+=vec3(1.,.72,.39)*air*travel*.00029;
`;




// Painted beam head and vine scrolls. One full-length map per log.
function makeDancheong(){
 const c=document.createElement('canvas');c.width=2048;c.height=512;
 const g=c.getContext('2d'),gold='#e4bb70',ink='#242e29';
 g.fillStyle='#27574b';g.fillRect(0,0,2048,512);
 function line(path,color,width){g.strokeStyle=color;g.lineWidth=width;g.stroke(new Path2D(path))}
 function petal(x,y,r,n){
 g.save();g.translate(x,y);g.scale(r/100,r/100);
 for(let layer=0;layer<3;layer++){
 for(let j=0;j<n;j++){
 const p=new Path2D('M0 0 Q-44 -60 0 -105 Q44 -60 0 0Z');
 g.fillStyle=['#358069','#b64828','#e3a94a'][layer];g.fill(p);g.lineWidth=4;g.strokeStyle=gold;g.stroke(p);
 line('M0 -22 L0 -83','#693b22',3);g.rotate(Math.PI*2/n);
 }
 g.scale(.65,.65);g.rotate(Math.PI/n);
 }
 g.fillStyle='#a3271c';g.beginPath();g.arc(0,0,61,0,Math.PI*2);g.fill();g.restore();
 }
 for(let side=0;side<2;side++){
 g.save();if(side){g.translate(2048,0);g.scale(-1,1)}
 for(let y of [50,462]){
 for(let [w,k] of [[71,ink],[61,'#539879'],[42,'#832f23'],[21,gold],[8,'#fcda94']])line('M0 '+y+' H1024',k,w);
 }
 for(let j=0;j<6;j++){
 g.save();g.translate(42+j*175,256);if(j%2)g.scale(1,-1);
 const vine='M-42 0 C-8 -145 136 -141 129 -47 C125 11 47 2 56 -48 Q67 -77 85 -51 M-42 0 Q31 154 133 0';
 line(vine,ink,20);line(vine,'#9caa64',12);line(vine,'#3b7a56',6);
 petal(54,65,35,7);g.restore();
 }
 for(let [idx,color] of [ink,gold,'#256349','#99402b','#e68a33','#293f57','#b96329','#e9bb64','#286050'].entries()){
 let x=602-idx*24;const p=new Path2D('M0 0 H'+x+' q-33 60 0 126 q68 130 0 260 q-33 66 0 126 H0Z');
 g.fillStyle=color;g.fill(p);g.lineWidth=4;g.strokeStyle=ink;g.stroke(p);
 }
 for(let y of [108,404])petal(146,y,64,7);
 petal(260,256,162,10);petal(260,256,87,8);petal(75,256,48,6);
 g.restore();
 }
 g.fillStyle='#271d14';for(let i=0;i<52000;i++){
 g.globalAlpha=rand()*.32;g.fillRect(rand()*2048,rand()*512,1+rand()*12,.3+rand()*2);
 }
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=false;filtered(t);return t;
}
const beamMap=bridge?null:makeDancheong();
// Sweep an elliptical section along the longitudinal axis.
function loft(profile,exponent=.68){
 const verts=[],faces=[],uv=[],n=bridge?14:36;
 const curve=new T.CatmullRomCurve3(profile.map(([x,y])=>new V(x,y,0)),false,'catmullrom',.32);
 const radii=new T.CatmullRomCurve3(profile.map(([x,y,h,w])=>new V(h,w,0)),false,'catmullrom',.32);
 const signed=a=>Math.sign(a)*Math.pow(Math.abs(a),exponent);
 const rows=(profile.length-1)*(bridge?2:5);
 for(let k=0;k<=rows;k++){
 const t=k/rows,mid=curve.getPoint(t),r=radii.getPoint(t);
 for(let i=0;i<=n;i++){
 const a=2*Math.PI*i/n,y=signed(Math.cos(a)),z=signed(Math.sin(a));
 verts.push(mid.x,mid.y+y*r.x,z*r.y);uv.push(t,i/n);
 const v=k*(n+1)+i;
 if(k&&i)faces.push(v-n-2,v-n-1,v,v-n-2,v,v-1);
 }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(faces);g.computeVertexNormals();return g;
}
function buildVessel(){
 const hull=loft([[3.71,2.86,.01,.01],[3.94,2.58,.37,.21],[4.5,2.39,.55,.84],[5.4,2.23,.71,1.08],[7,2.19,.74,1.13],[8.8,2.23,.71,1.09],[9.74,2.42,.56,.79],[10.16,2.57,.45,.51],[10.2,2.65,.01,.01]],.77);
 const oak=new T.MeshStandardMaterial({color:0x97512a,roughness:.57});
 oak.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 hullP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhullP=position;');
 s.fragmentShader='varying vec3 hullP;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float level=hullP.y-.007*pow(hullP.x-7.,4.);
 diffuseColor.rgb*=.43+.62*smoothstep(.02,.105,fract(level*7.));
 diffuseColor.rgb*=.9+.12*sin(level*186.+sin(hullP.x*7.));`);
 };
 scene.add(new T.Mesh(hull,oak));
 for(let side of [-1,1]){
 const stand=new T.Mesh(new T.BoxGeometry(4.35,.15,.18),new T.MeshStandardMaterial({color:0x37251c}));stand.position.set(7,1.524,side*.53);scene.add(stand);
 }
 const cap=loft([[3.83,2.93,.01,.01],[4.25,3.02,.47,.56],[5.36,2.97,.49,1.08],[7,2.92,.49,1.14],[8.7,2.97,.49,1.09],[9.7,3,.46,.62],[10.2,2.98,.01,.01]]);
 scene.add(new T.Mesh(cap,new T.MeshStandardMaterial({color:0x414744,roughness:.46,metalness:.63})));
 function trim(points,r,color){
 const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
 scene.add(new T.Mesh(new T.TubeGeometry(path,38,r,8,false),new T.MeshStandardMaterial({color})));
 }
 for(let side of [-1,1]){
 for(let h of [2.66,2.87])trim([[3.73,h+.2,0],[4.54,h+.07,.91*side],[6,h,1.14*side],[8,h,1.14*side],[9.7,h+.07,.85*side],[10.18,h+.17,.4*side]],.045,0xb67b36);
 for(let k=0;k<7;k++){
 const x=4.75+k*.73;
 const gun=new T.Mesh(new T.CylinderGeometry(.085,.1,.27,16),new T.MeshStandardMaterial({color:0x261f1b}));
 gun.rotation.x=Math.PI/2;gun.position.set(x,2.52,side*(1.18-.009*(x-7)**4));scene.add(gun);
 }
 }
 trim([[3.8,2.8,0],[3.63,2.46,0],[4.36,1.96,0],[5.5,1.54,0],[8,1.52,0],[9.6,1.92,0]],.082,0x47281b);
}
if(!bridge){
 const n=scene.children.length;buildVessel();
 const trim=scene.children.slice(n+1);
 scene.remove(...trim);scene.add(combine(trim));
}
// V7: one pair of wave vectors for the sea mesh, optical normals and delayed hull fit.
const swells=[[.31,.113,.066,1.06],[.155,-.084,.182,.87]];
const waveGLSL=swells.map(([amp,kx,kz,w],i)=>
 'const vec2 K'+i+'=vec2('+kx+','+kz+'); const float A'+i+'='+amp+', W'+i+'='+w+';').join('\n')+`
 float swell(vec2 x,float t){return A0*sin(dot(K0,x)-W0*t)+A1*sin(dot(K1,x)-W1*t);}
 vec2 gradientAt(vec2 x,float t){return A0*K0*cos(dot(K0,x)-W0*t)+A1*K1*cos(dot(K1,x)-W1*t);}`;
function swell(x,z,t){
 let value=0;
 for(const [a,kx,kz,w] of swells)value+=a*Math.sin(x*kx+z*kz-w*t);
 return value;
}
// Read the contiguous hull, cabin and mast records from each generator.
// The sea-level origin keeps pitch and roll centred on the waterline.
const boats=[],boatIndex=new Map();
for(let o=2;o<2+ints[1]*12;o+=12){
 if(ints[o+2]!== (bridge?0x354964:0x304453)||Math.abs(floats[o+9]-(bridge?14:7.2))>.01)continue;
 const boat={x:floats[o+3],z:floats[o+5],y:bridge?0:-7,l:floats[o+9],w:floats[o+10],pieces:[],fit:new T.Matrix4()};
 boats.push(boat);
 for(let j=0;j<(bridge?5:7);j++)boatIndex.set(o+j*12,boat);
}
const lean=new T.Euler(),placement=new T.Matrix4();
function fitBoats(time){
 const t=time-.11;
 for(const boat of boats){
 let sy=0,sxy=0,szy=0,sxx=0,szz=0;
 // Symmetric 5 by 3 waterline grid: the cross term sums to zero.
 for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
 const x=i*boat.l*.229,z=j*boat.w*.46,h=swell(boat.x+x,boat.z+z,t);
 sy+=h;sxy+=x*h;szy+=z*h;sxx+=x*x;szz+=z*z;
 }
 boat.heave=sy/15;boat.pitch=Math.atan(sxy/sxx);boat.roll=-Math.atan(szy/szz);
 boat.fit.makeRotationFromEuler(lean.set(boat.roll,0,boat.pitch)).setPosition(boat.x,boat.y+boat.heave,boat.z);
 for(const [mesh,index,local] of boat.pieces){
 mesh.setMatrixAt(index,placement.multiplyMatrices(boat.fit,local));
 mesh.instanceMatrix.addUpdateRange(index*16,16);
 mesh.instanceMatrix.needsUpdate=true;
 }
 }
}
function waterGrid(n){
 const g=new T.PlaneGeometry(2,2,n,n),a=g.attributes.position;
 // Concentrate vertices around the eight hulls and piers, with sparse horizon skirts.
 const spread=v=>Math.abs(v)<.9?v*390:Math.sign(v)*(351+(Math.abs(v)-.9)*13990);
 for(let i=0;i<a.count;i++)a.setXY(i,spread(a.getX(i)),spread(a.getY(i)));
 return g;
}

function finish(m,shape){
 const bevel=shape===0&&((bridge&&m===9)||(!bridge&&m===5));
 const edgeVary=bevel?'varying vec3 localEdge;varying vec3 halfSize;':'';
 const mat=new T.MeshStandardMaterial({roughness:m===14?.34:m===12?.47:m===4?1:.78,metalness:m===14?.76:0});
 mat.customProgramCacheKey=()=>m+'-'+Number(bevel);
 mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{clock,night,uQuality,beam,soil:{value:soil},detail:{value:relief[({1:0,2:1,3:2,4:3,5:3,8:5,9:5,10:4,12:6})[m]??3]},grain:{value:m===2?beamMap:maps[[1,12].includes(m)?0:m===2?1:m===3?2:3]}});
 s.vertexShader=edgeVary+'uniform float clock;varying vec3 wp; varying vec2 st;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 wp=(instanceMatrix*vec4(position,1.)).xyz;
 ${m===11?'transformed.y+=.043*sin(wp.x*.014+sin(wp.z*.021))*sin(wp.z*.016)+.021*cos(wp.z*.032+wp.x*.026)+.006*sin(wp.z*.044-wp.x*.05);':''}
 st=uv; vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 ${bevel?'halfSize=.5*dims;localEdge=position*dims;':''}
 ${m===0&&!bridge?`
 if(instanceMatrix[3].y>4.4&&instanceMatrix[3].y<4.6&&instanceMatrix[3].x>=9.39&&instanceMatrix[3].x<10.1&&dims.x<.061){
 float reach=clamp((wp.x-9.38)/.68,0.,1.);
 transformed.z+=reach*(3.9*sin(5.*clock-reach*6.)+1.24*sin(7.5*clock-reach*11.));
 transformed.y+=.054*reach*sin(4.5*clock-5.*reach);
 }`:''}
 ${m===2?'st=vec2(uv.y*(dims.y>10.?15.:1.),uv.x*2.);if(dims.y<1.)st=vec2(uv.x*3.,uv.y);':m===3&&!bridge?'if(wp.y>7.5&&abs(wp.x)<33.5&&abs(wp.z)<12.3)st=vec2(wp.x*.5,wp.z*.30);else st*=vec2(dims.x*.51,dims.y*.35);':m===3?'st*=vec2(dims.x*.51,dims.y*.35);':m===12?'st=(dims.x>2.?wp.zx:wp.xz)*vec2(.64,.72)+fract(sin(instanceMatrix[3].x*7.+instanceMatrix[3].z)*33.);':m===1?'st=vec2(uv.x*2.,wp.y*.41);':m===9||m===8?'st=vec2(wp.x+wp.z,wp.y)*.17;':m===10?'st=wp.xz*.29;':'st=(wp.xz+wp.y*vec2(.31,1.))*.63;'}`);
 s.fragmentShader=edgeVary+'uniform float clock,uQuality;uniform vec3 beam;uniform sampler2D grain,detail,soil;uniform float night;varying vec3 wp;varying vec2 st;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec4 sampleG=texture2D(grain,st);
 ${m===3&&!bridge?`if(wp.y>7.5){
 vec2 cell=floor(wp.xz*vec2(4.,2.4));
 float aging=fract(sin(dot(cell,vec2(38.13,17.52)))*34652.21);
 float course=fract(sin(cell.x*34.17)*14322.8);
 sampleG.rgb=mix(sampleG.rgb,vec3(.66,.67,.67),.29)*(.86+.18*aging+.11*course);
 }`:''}
 vec4 surface=texture2D(detail,st);
 diffuseColor.rgb*=surface.a;
 ${m===10?'float rut=abs(abs(abs(wp.z)-2.1)-.73);diffuseColor.rgb*=.67+.34*smoothstep(.07,.43,rut);':''}
 ${m===9?'diffuseColor.rgb*=mix(vec3(.13,.17,.13),vec3(.97),smoothstep(.1,2.15,wp.y+.61*sampleG.r));':''}
 ${m===8?'diffuseColor.rgb*=.81+.19*smoothstep(.0,.021,fract(wp.y*.25));':''}
 ${m===2?'diffuseColor.rgb*=.74+.29*surface.a;':''}
 ${m===4?'float edge=smoothstep(2.84,3.78,abs(wp.x)+texture2D(grain,st*.03).r*.5);diffuseColor.rgb=mix(vec3(.48,.35,.22),diffuseColor.rgb,edge);':''}
 ${m===12?'float wear=texture2D(detail,st*.14).b;diffuseColor.rgb*=vec3(1.21,1.06,.86)*(.59+.85*wear+.14*sampleG.r);':''}
 ${m===2?'diffuseColor.rgb*=pow(sampleG.rgb,vec3(1.61))*1.42;':m===6?`
 vec2 win=vec2(wp.x+wp.z,wp.y)/vec2(2.8,3.15);
 float seed=fract(sin(dot(floor(win),vec2(51.3,76.9)))*4375.3);
 float lit=step(.48,seed)*(.8+.16*sin(clock*(.8+seed)+seed*168.)+.04*sin(clock*3.2+seed*94.));
 if(abs(normalize(cross(dFdx(wp),dFdy(wp))).y)<.5&&all(lessThan(fract(win),vec2(.61,.5)))){
 vec2 pane=fract(win);
 float frame=step(.028,min(abs(pane.x-.31),abs(pane.y-.44)));
 diffuseColor.rgb*=mix(vec3(.78),mix(vec3(.045,.085,.13),vec3(.37,.49,.6),smoothstep(.09,.6,pane.y)),frame);totalEmissiveRadiance+=night*lit*(seed<.731?vec3(2.08,.676,.129):seed<.875?vec3(1.24,1.12,.96):vec3(.38,.74,1.45))*(.58+.48*fract(seed*55.));
 }`:m===7?'totalEmissiveRadiance+=diffuseColor.rgb*(.45+night*(wp.y>105.?1.7+3.2*pow(.5+.5*cos(clock*3.7),4.):2.85+.23*sin(clock*1.11+wp.x)));':m===8?`
 float h=smoothstep(23.,107.,wp.y)+.039*sin(.61*clock-wp.y*.073+wp.x*.011);
 vec3 led=mix(vec3(1.,.44,.018),vec3(.02,.92,.38),smoothstep(.12,.48,h));
 totalEmissiveRadiance+=night*mix(led,vec3(.015,.16,1.),smoothstep(.56,.95,h))*(.73+.21*cos(wp.z*1.4)+.083*sin(.92*clock-wp.y*.108));
 `:m===9?'totalEmissiveRadiance+=night*vec3(.01,.55,1.)*(.11+pow(abs(cos(wp.z*.6)),8.))*smoothstep(2.4,4.8,wp.y)*(1.-wp.y*.029);':m===0?'':'diffuseColor.rgb*=pow(sampleG.rgb,vec3(1.55));'}
 ${m===11?'diffuseColor.rgb*=.19+1.07*texture2D(grain,st*.036).r*texture2D(grain,st*.33).r;diffuseColor.rgb*=.29+1.05*texture2D(grain,st*.0042).r;':''}
 ${m===1?'diffuseColor.rgb*=vec3(2.44,1.86,1.34)*(.7+.38*smoothstep(1.5,2.,wp.y));':''}
 ${m===2?'diffuseColor.rgb*=.87+.16*surface.a;':''}
 ${m===12?'diffuseColor.rgb*=.075+.97*smoothstep(.21,1.18,length(vec2(mod(wp.x,4.)-2.,min(abs(abs(wp.z)-2.),abs(abs(wp.z)-9.)))));':''}
 ${m===4?'diffuseColor.rgb*=vec3(.8,.9,.65)*(.52+.63*texture2D(grain,st*.015).r)*(.5+.61*texture2D(grain,st*.047).r);':''}
 ${m===5?'diffuseColor.rgb*=.46+.65*texture2D(grain,st*.037).r;':''}
 ${m===10||m===0?`
 if(abs(wp.z)<4.28&&wp.y>22.98&&wp.y<24.1){
 float forward=beam.x-wp.x;
 float beamWidth=1.08+.135*max(forward,0.);
 float lateral=abs(wp.z-beam.y);
 float cone=1.-smoothstep(.16,1.12,abs(lateral-.69)/beamWidth);
 float falloff=smoothstep(1.,5.,forward)*(1.-smoothstep(6.,33.,forward));
 vec3 scatter=diffuseColor.rgb*(.56+.5*sampleG.r);
 totalEmissiveRadiance+=night*scatter*(beam.z*vec3(3.7,2.92,1.88)*cone*falloff
 +vec3(.95,.61,.28)*(.14+1.1*pow(abs(cos((wp.x+370.)*.087266)),12.)));
 }`:''}
 ${m===12?'totalEmissiveRadiance+=vec3(1.,.81,.56)*pow(1.-abs(normalize(cameraPosition-wp).y),8.)*sampleG.r*(.04+.67*pow(abs(normalize(cameraPosition-wp).z),3.));':''}
 `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 roughnessFactor=${[1,2,3,5,8,9,10,12].includes(m)?'surface.b':m===14?'.53':m===4?'1.':m===6?'.55':'.72'};
 ${m===10?'roughnessFactor=mix(.43,.92,smoothstep(.08,.46,rut))+.064*(sampleG.r-.8);':''}
 ${m===9?'roughnessFactor=mix(.175,.88,smoothstep(.4,4.7,wp.y+.78*(sampleG.g-.75)));':''}
 ${m===12?'float pathWear=(1.-smoothstep(.54,1.82,abs(wp.z)))*smoothstep(.35,1.16,length(vec2(mod(wp.x,4.)-2.,abs(wp.z)-2.)));roughnessFactor=mix(.76,.24,pathWear)+.48*(surface.b-.36);':''}
 ${m===14||m===0?'roughnessFactor=mix(roughnessFactor,.88,smoothstep(38.,220.,length(vViewPosition)));':''}`)
 .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 ${[1,2,3,4,5,8,9,10,12].includes(m)?`
 vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
 vec2 tx=dFdx(st),ty=dFdy(st);
 vec3 a=cross(dy,normal),b=cross(normal,dx);
 vec3 tangent=a*tx.x+b*ty.x,bitangent=a*tx.y+b*ty.y;
 float gain=inversesqrt(max(1e-12,max(dot(tangent,tangent),dot(bitangent,bitangent))));
 vec2 slope=surface.rg*2.-1.;
 normal=normalize(normal+gain*(tangent*slope.x+bitangent*slope.y)*${m===12?'.34':m===8?'.18':'.71'});
 `:''}`)
 .replace('#include <opaque_fragment>',`
 ${m===11?'outgoingLight=diffuseColor.rgb*mix(.83,1.67,clamp(normal.y*.5+.5,0.,1.))*(1.-.94*night)+vec3(.009,.019,.027)*(1.-night);outgoingLight*=.65+.67*texture2D(grain,wp.xz*.00067+wp.y*.00026).r;':''}
 ${m===4?'float patchiness=texture2D(soil,(wp.xz+vec2(32.,-9.))/vec2(64.,32.)).r+.69*(sampleG.r-.8)+.63*(texture2D(grain,wp.xz*.025).r-.8);outgoingLight=mix(vec3(.375,.255,.148)*sampleG.r,diffuseColor.rgb*vec3(.71,.8,.99),smoothstep(.19,.57,patchiness));outgoingLight*=.54+.66*texture2D(grain,wp.xz*.007).r;':''}
 ${bridge?'':`
 ${m===2?'outgoingLight*=.35+.89*pow(abs(dot(normal,normalize(vViewPosition))),.67);':''}
 ${m===5?'if(wp.y>1.43&&wp.y<1.6){vec2 foot=vec2(abs(mod(wp.x,4.)-2.),min(abs(abs(wp.z)-2.),abs(abs(wp.z)-9.)));if(abs(wp.x)>28.)foot.y=min(foot.y,abs(abs(wp.z)-5.5));outgoingLight*=mix(.33,1.,smoothstep(.32,.486,length(foot)));}':''}
 float shelter=(1.-smoothstep(9.,12.,abs(wp.z)))*(1.-smoothstep(30.,33.,abs(wp.x)));
 outgoingLight*=mix(1.,.79,shelter*smoothstep(4.,7.5,wp.y));
 ${m===12?`
 vec2 rc=vec2(abs(mod(wp.x,4.)-2.),min(abs(abs(wp.z)-2.),abs(abs(wp.z)-9.)));
 outgoingLight*=mix(.12,.83,smoothstep(.31,.92,length(rc)));
 vec3 view=normalize(wp-cameraPosition);
 float farEnd=(view.x>0.?30.:-30.)-wp.x;
 float distanceEnd=farEnd/max(.02,abs(view.x))*sign(view.x);
 float openEnd=1.-smoothstep(3.4,8.7,1.45+distanceEnd*(-view.y));
 outgoingLight+=vec3(1.64,1.33,.91)*openEnd*pow(abs(view.x),4.)*pow(1.+view.y,4.)*pow(sampleG.r,2.)*(1.-roughnessFactor)*(.42+.75*pathWear);
 float bounce=exp(-1.49*length(rc));
 outgoingLight+=vec3(.104,.034,.012)*bounce+vec3(.043,.025,.008)*smoothstep(-2.,5.,wp.z)*sampleG.r;
 outgoingLight+=vec3(.12,.102,.079)*pathWear*pow(1.+view.y,5.)*sampleG.r;
 `:''}
 ${m===12?'vec2 baseOffset=vec2(abs(mod(wp.x,4.)-2.),min(abs(abs(wp.z)-2.),abs(abs(wp.z)-9.)));if(abs(wp.x)>28.)baseOffset.y=min(baseOffset.y,abs(abs(wp.z)-5.5));float separation=max(0.,length(baseOffset)-.458);outgoingLight*=1.-.89*exp(-separation*5.2);vec2 vesselOffset=abs(wp.xz-vec2(7.,0.));float footprint=length(max(vec2(0.),vesselOffset-vec2(2.3,.5)));outgoingLight*=1.-.83*exp(-footprint*footprint*1.65);outgoingLight*=1.-.67*exp(-pow(abs(vesselOffset.y-.53)*7.,2.))*(1.-smoothstep(2.08,2.4,vesselOffset.x));':''}
 ${[1,2].includes(m)?'float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=vec3(.069,.045,.019)*rim*smoothstep(4.,6.,wp.y);':''}
 if(uQuality>.5){${shafts}}`}
 ${bevel?`
 // Second-nearest face gives distance to the nearest physical box edge.
 vec3 edges=max(vec3(0.),halfSize-abs(localEdge));
 float distEdge=max(min(edges.x,edges.y),min(max(edges.x,edges.y),edges.z));
 float pixel=max(.0001,fwidth(distEdge));
 float radius=${bridge?'.155':'.026'};
 float bevelMask=1.-smoothstep(0.,radius+pixel*.6,distEdge);
 float glancing=.46+.54*(.5+.5*clamp(dFdy(distEdge)/pixel,-1.,1.));
 if(${bridge?'wp.y>2.':'wp.y<1.6&&halfSize.y>.069'}){
 outgoingLight+=bevelMask*glancing*(radius/(radius+.32*pixel))*mix(vec3(.34,.297,.221),vec3(.056,.163,.192),night);
 outgoingLight*=1.-.081*smoothstep(radius*.52,radius,distEdge)*(1.-smoothstep(radius,2.2*radius,distEdge));
 }`:''}
 ${bridge&&m===0?'if(wp.y>2.75&&wp.y<3.12&&abs(wp.z)>55.&&abs(wp.x)<235.&&diffuseColor.r>.88&&diffuseColor.b<.025)outgoingLight+=night*vec3(2.,.26,.06)*smoothstep(.37,.9,sin(clock*3.15+dot(wp.xz,vec2(.237,.732))));':''}
 float viewDepth=length(vViewPosition);
 vec2 bands=smoothstep(${bridge?'vec2(165.,515.),vec2(495.,1150.)':'vec2(34.,95.),vec2(110.,350.)'},vec2(viewDepth));
 float sceneLuma=dot(outgoingLight,vec3(.2126,.7152,.0722));
 outgoingLight=mix(outgoingLight,vec3(sceneLuma),(.105*bands.x+.38*bands.y)*(1.-.78*night));
 outgoingLight+=night*vec3(.0026,.0062,.015)*(1.-bands.y);
 #include <opaque_fragment>`);

 };
 return mat;
}
// An irregular coastal ridge, with additional high frequency detail in the vertex shader.
const hill=new T.PlaneGeometry(1,1,30,30),hillPos=hill.attributes.position;
for(let i=0;i<hillPos.count;i++){
 const x=hillPos.getX(i),z=hillPos.getY(i),h=Math.max(0,1-4*(x*x+z*z));
 hillPos.setXYZ(i,x,.47*Math.pow(h,1.42)-.03,z);
}
hill.rotateX(Math.PI);for(let i=0;i<hillPos.count;i++)hillPos.setY(i,-hillPos.getY(i));hill.computeVertexNormals();


const nearHill=hill,farHill=new T.PlaneGeometry(1,1,10,10);
const grid=farHill.attributes.position;
for(let j=0;j<grid.count;j++){
 const x=grid.getX(j),z=grid.getY(j);
 grid.setXYZ(j,x,.47*Math.pow(Math.max(0,1-4*(x*x+z*z)),1.42)-.03,-z);
}
farHill.computeVertexNormals();
const simpleRod=new T.CylinderGeometry(.5,.5,1,4,1,true);
const simpleLog=new T.CylinderGeometry(.5,.5,1,8),simpleBall=new T.SphereGeometry(.5,6,4);

const stats={instances:0,vertices:0,triangles:0,columns:0};
for(const [key,items] of Object.entries(groups)){
 const [type,m]=key.split(':').map(Number),g=m===11&&type===4?hill:shapes[type],spans=[];
 // Subdivide only long deck and rail members. Their ends follow the same profile as the driver.
 for(const o of items){
 const segments=bridge&&Math.max(floats[o+9],Math.abs(floats[o+3]-floats[o+6]))>700&&Math.abs(floats[o+5])<10&&floats[o+4]>17?32:1;
 for(let j=0;j<segments;j++)spans.push([o,j,segments]);
 }
 const mesh=new T.InstancedMesh(g,finish(m,type),spans.length);
 if(type===3&&m===11){scatter(items);continue}
 mesh.castShadow=mesh.receiveShadow=true;
 const reduced=g===hill?farHill:type===1?simpleLog:type===2&&m!==14?simpleRod:type===4?simpleBall:null;
 if(reduced)levels.push(q=>{mesh.geometry=q?g:reduced});
 if(bridge&&type===2&&m===0){
 // Remove small distant branches, retaining rail fittings and cables.
 spans.sort(([a],[b])=>Number(Math.abs(floats[a+5])>20)-Number(Math.abs(floats[b+5])>20));
 lod(mesh,spans.filter(([o])=>Math.abs(floats[o+5])<=20).length);
 }
 spans.forEach(([o,j,n],i)=>{
 const a=new V().fromArray(floats,o+3),b=new V().fromArray(floats,o+6),width=floats[o+9]/(type===0?n:1);
 if(n>1){
 const dir=type===0?1:Math.sign(b.x-a.x);
 a.x=dir*(-370+j*740/n);b.x=a.x+dir*740/n;
 }
 if(bridge&&Math.abs(a.z)<10&&Math.abs(b.z)<10&&Math.max(a.y,b.y)>17&&Math.min(a.y,b.y)<33){
 if(a.y>=18)a.y+=deckHeightAt(a.x)-23;
 if(b.y>=18)b.y+=deckHeightAt(b.x)-23;
 }
 const y=b.clone().sub(a);let len=y.length();
 if(type===0&&n>1){
 // The box Y axis is normal to the sloped deck.
 len=b.y-a.y-(deckHeightAt(b.x)-deckHeightAt(a.x));y.set(-(deckHeightAt(b.x)-deckHeightAt(a.x))/width,1,0);
 }
 y.normalize();
 const x=Math.abs(y.x)>.99?new V(0,0,1):new V(1,0,0);
 const z=new V().crossVectors(x,y).normalize();x.crossVectors(y,z);
 const mat=new T.Matrix4().makeBasis(x,y,z).scale(new V(width+(type===0&&n>1?.004:0),len,floats[o+10])).setPosition(a.lerp(b,.5));
 const vessel=boatIndex.get(o);
 if(vessel){
 const local=mat.clone();local.elements[12]-=vessel.x;local.elements[13]-=vessel.y;local.elements[14]-=vessel.z;
 vessel.pieces.push([mesh,i,local]);
 }
 mesh.setMatrixAt(i,mat);mesh.setColorAt(i,new T.Color(ints[o+2]).multiplyScalar(floats[o+11]));
 if(!bridge&&m===5&&type===1&&floats[o+9]===Math.fround(.94)){stats.columns++;columns.push([a.x,a.z])}
 });
 stats.instances+=items.length;stats.vertices+=items.length*g.attributes.position.count;stats.triangles+=items.length*g.index.count/3;
 scene.add(mesh);
}
if(!bridge){scatter([],true);motes()}
console.log(JSON.stringify(stats));
function panel(w,h,x,y,z,flip,draw){
 const c=document.createElement('canvas');c.width=1024;c.height=512;draw(c.getContext('2d'));
 const map=filtered(new T.CanvasTexture(c));map.colorSpace=T.SRGBColorSpace;
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}));
 mesh.position.set(x,y,z);mesh.rotation.y=flip;scene.add(mesh);
}
if(!bridge)panel(3.84,1.18,0,5.84,9.575,0,c=>{
 c.fillStyle='#191916';c.fillRect(0,0,1024,512);c.fillStyle='#ffdf9a';c.textAlign='center';c.font='bold 310px Batang, serif';
 [...'館南鎮'].forEach((v,i)=>c.fillText(v,182+330*i,360));
});
else for(const x of [-140,140])for(const d of [-1,1])panel(3,2.2,x+2.035*d,98,0,d*Math.PI/2,c=>{
 c.fillStyle='#0064bb';c.beginPath();c.ellipse(512,125,310,98,-.14,0,7);c.fill();c.fillStyle='white';c.font='bold 180px sans-serif';c.fillText('~',445,175);c.fillStyle='#0057a4';c.font='bold 184px sans-serif';c.fillText('여수시',250,450);
});


// V8. One atlas and one instance batch for both waterfronts.
// The two rows of the linear-light lookup texture encode the east/west shore lights.
const shorePixels=new Uint8Array(2048*2*4);
const shoreMap=new T.DataTexture(shorePixels,2048,2,T.RGBAFormat);
shoreMap.minFilter=shoreMap.magFilter=T.LinearFilter;
const lights=[0xff394f,0x23bcff,0x12ed9a,0xff9019].map(c=>new T.Color(c));
let shopBatch,flock,wheelShade,beacons=0;
const birdTransform=new T.Object3D();
function waterfront(){
 const names=['낭만포차','바다호텔','항구수산','여수야시장','밤바다','오션뷰','해풍식당','돌산횟집','여수다방','HOTEL','남해마켓','갓김치'];
 const c=document.createElement('canvas');c.width=2048;c.height=1024;
 const ctx=c.getContext('2d');
 names.forEach((name,k)=>{
 ctx.save();ctx.translate((k%3)*672,Math.floor(k/3)*256);
 ctx.fillStyle='#090909';ctx.fillRect(0,0,672,256);
 ctx.strokeStyle='#aaa';ctx.shadowBlur=14;ctx.shadowColor='white';ctx.lineWidth=8;
 if(k%3===0)ctx.strokeRect(15,19,642,218);
 else if(k%3===1){ctx.fillStyle='#b0b0b0';ctx.fillRect(20,200,632,9);ctx.fillRect(20,47,632,6)}
 else{ctx.fillStyle='#505050';ctx.fillRect(8,10,656,236)}
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 139px "Malgun Gothic",sans-serif';
 ctx.fillStyle='white';ctx.fillText(name,336,133,604);ctx.restore();
 });
 const atlas=filtered(new T.CanvasTexture(c));atlas.flipY=false;
 const shops=[];
 function sign(x,y,z,width,height,k,color,roof){
 const side=Math.sign(x);
 shops.push({x,y,z,width,height,k,color});
 halo(x-side*.36,y,z,width*1.76,lights[color],scene,roof?.36:.28);
 const center=Math.round(1024+z*1.6),spread=width*(.36+.21*Math.cos(z*.415)**2);
 for(let i=-30;i<=30;i++){
 const u=center+i;if(u<0||u>=2048)continue;
 const index=4*(u+(side>0?2048:0)),w=Math.exp(-i*i/(spread*spread))*(roof?.92:.43+.46*Math.sin(z*.21)**2);
 const tint=lights[color];
 for(const [j,v] of [tint.r,tint.g,tint.b].entries())
 shorePixels[index+j]=Math.min(255,shorePixels[index+j]+Math.round(255*v*w));
 shorePixels[index+3]=Math.max(shorePixels[index+3],Math.round(255*(.55+.43*Math.sin(.865*z))));
 }
 }
 for(let o=2;o<2+12*ints[1];o+=12){
 const x=floats[o+3],z=floats[o+5],y=floats[o+7],w=floats[o+9],side=Math.sign(x);
 if(ints[o+2]===0xffbf12&&w<1){
 halo(x,y+.16,z,6.6,beacons%2?0xff382c:0x24ffbc,scene,1.5);beacons++;
 }
 if(ints[o+1]!==6)continue;
 if(Math.abs(x)===338&&w===13){
 const j=Math.round(z/15),idx=Math.abs(j*17+47*side);
 if(idx%7===0)continue;
 const roof=idx%5===0,kind=(idx*13+Math.floor(idx/3))%12;
 const color=(kind+Math.floor(idx/4)+Math.floor(idx/7))%4;
 sign(side*331.36,roof?y+2.88:y-2.12,z,roof?14:11.8,roof?4.88:3.39,kind,color,roof);
 }else if(Math.abs(x)<588&&y>52&&w>15&&Math.floor(x*31)%3===0){
 sign(x-side*w*.51,y+2.67,z,w*.92,5.12,idxHotel(z),Math.abs(Math.floor(z))%4,true);
 }
 }
 function idxHotel(z){return Math.sin(z*.28)>0?9:1}
 shoreMap.needsUpdate=true;
 const geo=new T.PlaneGeometry(1,1),cells=new Float32Array(shops.length*2);
 geo.setAttribute('tileID',new T.InstancedBufferAttribute(cells,2));
 const mat=new T.ShaderMaterial({uniforms:{atlas:{value:atlas},night,clock},vertexShader:`
 attribute vec2 tileID;varying vec2 tex;varying vec3 neon;varying float phase;
 void main(){
 tex=(tileID+vec2(8.,8.)+vec2(uv.x,1.-uv.y)*vec2(656.,240.))/vec2(2048.,1024.);
 neon=instanceColor;phase=instanceMatrix[3].z;
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`,fragmentShader:`
 uniform sampler2D atlas;uniform float night,clock;varying vec2 tex;varying vec3 neon;varying float phase;
 void main(){
 float letters=texture2D(atlas,tex).r;
 float shimmer=.97+.03*sin(clock*1.43+phase);
 vec3 light=neon*(.115+letters*1.46)+vec3(.24)*smoothstep(.72,.99,letters);
 gl_FragColor=vec4(mix(vec3(.041)+letters*(neon*.45+.19),light*shimmer,night),1.);
 #include <colorspace_fragment>
 }`});
 shopBatch=new T.InstancedMesh(geo,mat,shops.length);shopBatch.name='Waterfront LED signs';
 const pose=new T.Object3D();
 shops.forEach(({x,y,z,width,height,k,color},i)=>{
 cells.set([(k%3)*672,Math.floor(k/3)*256],i*2);
 pose.position.set(x,y,z);pose.rotation.y=-Math.sign(x)*Math.PI/2;pose.scale.set(width,height,1);pose.updateMatrix();
 shopBatch.setMatrixAt(i,pose.matrix);shopBatch.setColorAt(i,lights[color]);
 });
 scene.add(shopBatch);
}
function gulls(){
 const g=new T.BufferGeometry(),vertices=[],indices=[];
 for(const side of [-1,1]){
 const start=vertices.length/3;
 for(const [z,y,x,w] of [[0,0,0,.21],[.28,.21,.06,.19],[.61,.26,.09,.14],[.99,.085,-.14,.007]]){
 vertices.push(x-w,y,side*z,x+w,y,side*z);
 }
 for(let i=start;i<start+6;i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2);
 }
 vertices.push(-.61,0,0,0,.11,.105,.42,0,0,0,.11,-.105,0,-.09,0);
 indices.push(16,17,18,16,18,19,16,17,20,16,20,19,17,18,20,19,20,18);
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);
 flock=new T.InstancedMesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{clock,night},vertexShader:`
 uniform float clock;varying float feather;
 void main(){vec3 p=position;float a=instanceMatrix[3].y*.71;
 p.y+=abs(p.z)*(.12*sin(clock*5.4+a)*smoothstep(.1,.85,sin(.87*clock+a))-.035);
 feather=1.-smoothstep(.65,.94,abs(p.z));
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,fragmentShader:`
 varying float feather;uniform float night;
 void main(){gl_FragColor=vec4(mix(vec3(.052,.07,.084),vec3(.245,.271,.293),feather)*(1.-.948*night),1.);
 #include <colorspace_fragment>
 }`}),5);
 flock.name='Harbour gulls';flock.frustumCulled=false;scene.add(flock);
}
function flyGulls(t){
 for(let i=0;i<5;i++){
 const a=t*(.107+i*.009)+i*1.136,r=41+6*i;
 birdTransform.position.set(170+r*Math.cos(a),44+i*5.4+3*Math.sin(a*2.1),-27+r*Math.sin(a));
 birdTransform.rotation.set(.15,-a-Math.PI/2,.05*Math.sin(a*2));
 birdTransform.scale.setScalar(1.36+.13*(i%3));birdTransform.updateMatrix();flock.setMatrixAt(i,birdTransform.matrix);
 }
 flock.instanceMatrix.needsUpdate=true;
}
function contactBatch(){
 const g=new T.PlaneGeometry(5.72,3.17);g.rotateX(-Math.PI/2);
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{night},
 vertexShader:`varying vec2 local;
 void main(){
 local=position.xz;vec4 p=instanceMatrix*vec4(position,1.);
 p.y=23.012+.82*max(0.,1.-p.x*p.x/136900.);
 gl_Position=projectionMatrix*modelViewMatrix*p;
 }`,fragmentShader:`varying vec2 local;uniform float night;
 void main(){
 vec2 d=abs(local);
 vec2 tire=(d-vec2(1.36,.836))/vec2(.32,.185);
 float wheel=exp(-dot(tire,tire));
 float body=(1.-smoothstep(1.3,2.68,d.x))*(1.-smoothstep(.48,1.42,d.y));
 gl_FragColor=vec4(.009,.014,.022,min(.91,.55*body+.66*wheel)*(.98-.22*night));
 }`});
 wheelShade=new T.InstancedMesh(g,mat,18);wheelShade.name='Car contact shadows';wheelShade.frustumCulled=false;scene.add(wheelShade);
}


const uniforms={clock,night,sky,mist,sunDir,uQuality,shore:{value:shoreMap}};
function environment(geo,fs,water=false){
 const obj=new T.Mesh(geo,new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:`uniform float clock;varying vec3 p;${waveGLSL}\nvoid main(){p=(modelMatrix*vec4(position,1.)).xyz;${water?'p.y+=swell(p.xz,clock)*(1.-smoothstep(310.,480.,length(p.xz)));':''}gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 p;uniform sampler2D shore;uniform vec3 sky,mist,sunDir;uniform float clock,night,uQuality;\n ${waveGLSL}
 float hash(vec2 q){vec3 a=fract(q.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float fbm(vec2 x){
 float h=0.,amp=.51;
 for(int i=0;i<5;i++){
 if(i>=2&&uQuality<.5)break;
 h+=amp*noise(x);x=mat2(1.63,-1.24,1.24,1.63)*x+12.78;amp*=.497;
 }
 return h;
 }
 vec2 waves(vec2 x){
 vec2 h=vec2(0.);float amp=.49;
 for(int i=0;i<5;i++){
 if(i>=2&&uQuality<.5)break;
 vec2 t=clock*vec2(.23,.39)*float(i+1);
 h+=amp*(vec2(noise(x+t),noise(x.yx-t))-.5);
 x=mat2(1.79,-.95,.95,1.79)*x+4.17;amp*=.63;
 }
 return h;
 }
 void main(){vec3 d=normalize(p-cameraPosition);vec3 col;
 ${fs}
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}));
 scene.add(obj);return obj;
}
environment(new T.SphereGeometry(2200,40,20),`
 vec2 q=d.xz/max(.043,d.y+.09)*vec2(1.29,1.97);
 q+=vec2(.009,-.003)*clock;
 float cloud=fbm(q+fbm(q*.67+clock*.0018));
 float s=max(dot(d,sunDir),0.);
 col=mix(mist,sky,smoothstep(-.035,.58,d.y));
 col=mix(col,mix(mist,vec3(1.42,1.37,1.24),smoothstep(.43,.82,cloud)),smoothstep(.43,.74,cloud)*.82*(1.-night)*smoothstep(.0,.12,d.y));
 col+=(1.-night)*vec3(1.,.85,.61)*(pow(s,13.)*.32+pow(s,170.)*.84+pow(s,9000.)*14.);`);
const seaFine=waterGrid(144),seaCoarse=waterGrid(72);
const sea=environment(seaFine,`
 vec2 uv=p.xz*vec2(.36,.94);
 vec2 chop;
 if(uQuality<.5){chop=waves(uv);}else{
 vec2 drift=vec2(fbm(p.xz*.021+clock*.017),fbm(p.zx*.038-clock*.015));
 chop=waves(uv+drift*2.75);
 chop+=.26*waves(mat2(.68,.73,-.73,.68)*uv*.55+drift);}
 chop*=1.-.75*smoothstep(110.,540.,distance(p,cameraPosition));
 float r=clamp(.49+chop.y*1.17,.01,.99);
 vec2 slope=gradientAt(p.xz,clock);
 vec2 ripple=chop*vec2(.29,.4);
 vec3 N=normalize(vec3(ripple.x-slope.x,1.,ripple.y-slope.y));
 vec3 refl=reflect(d,N);
 float fres=.027+.96*pow(1.-clamp(dot(-d,N),0.,1.),5.);
 vec3 env=mix(mist,sky,smoothstep(-.15,.62,refl.y));
 col=mix(vec3(.006,.052,.079)*(.72+.52*r-1.65*slope.y),env*.24,fres);
 float spec=max(dot(refl,sunDir),0.);
 float dusk=1.-smoothstep(.005,.11,abs(night-.12));
 vec3 glint=mix(vec3(1.,.94,.79),vec3(1.,.44,.105),dusk);
 float width=max(.00007,min(.012,fwidth(spec)*.32));
 float spark=exp((spec-1.)/(.00035+width))*.003/(.00035+width);
 float sunPath=pow(max(0.,dot(normalize(refl.xz),normalize(sunDir.xz))),105.)*exp(-abs(refl.y-sunDir.y)*6.);
 col+=(1.-night)*glint*(spark+pow(spec,235.)*.91+sunPath*(.18+1.43*dusk)*(.18+2.*r*r));
 col+=vec3(.034,.05,.054)*pow(r,7.)*(1.-night);
 ${bridge?`
 float pierDist=length((abs(p.xz)-vec2(140.,0.))/vec2(10.5,17.))-1.;
 float surf=min(abs(pierDist*11.),abs(abs(p.x)-323.));
 surf=min(surf,abs(length((p.xz-vec2(-65.,-378.))*vec2(1.,1.333))-104.));
 col*=.55+.45*smoothstep(1.,23.,surf);
 if(uQuality>.5)col+=vec3(.57,.7,.73)*smoothstep(.47,.89,r)*(1.-smoothstep(.24,2.5,surf+chop.x));
 col*=.58+.42*smoothstep(6.,14.,abs(p.z-23.));
 `:''}
 if(night>0.){
 vec3 glow=vec3(.0);
 for(int i=-1;i<=1;i+=2){
 vec2 v=vec2(float(i)*140.,0.)-cameraPosition.xz;
 vec2 viewDir=normalize(d.xz);
 float along=dot(v,viewDir);
 float dist=abs(dot(v,vec2(-viewDir.y,viewDir.x))+(r-.5)*22.+dot(slope,vec2(96.,-64.)));
 float f=length(p.xz-cameraPosition.xz)/max(1.,along);
 if(f<1.06&&along>0.)glow+=mix(vec3(.055,.22,.93),mix(vec3(.03,.87,.72),vec3(.94,.53,.1),smoothstep(.58,.82,f)*(1.-smoothstep(.84,.94,f))),f)*exp(-dist*.173)*smoothstep(.31,.78,r);
 }
 float line=atan(d.x,d.z)*104.+(r-.5)*1.45+3.2*slope.x;
 float pin=hash(vec2(floor(line),.0));
 glow+=mix(vec3(1.,.44,.11),vec3(.48,.71,1.),step(.84,hash(vec2(floor(line),8.))))*pow(pin,6.)*pow(r,3.6)*.88*smoothstep(70.,300.,length(p.xz-cameraPosition.xz));
 // Project the view ray to its receiving shore. Distort the sample in shoreline metres.
 if(abs(d.x)>.06){
 float side=sign(d.x);
 float reach=(side*331.36-cameraPosition.x)/d.x;
 float u=length(p-cameraPosition)/max(1.,reach);
 float shoreZ=cameraPosition.z+reach*d.z;
 float distortion=(chop.x*27.+slope.y*92.+chop.y*9.)*(1.6-.82*min(1.,u));
 vec2 address=vec2(.5+(shoreZ+distortion)/1280.,.5+.25*side);
 vec4 source=texture2D(shore,address);
 vec3 led=mix(source.rgb,vec3(dot(source.rgb,vec3(.3,.55,.15))),.065);
 if(reach>0.&&abs(shoreZ)<631.){
 float scatter=smoothstep(.24,.855,r)*(.235+.765*pow(r,2.35));
 float streak=smoothstep(.12+.44*source.a,.73+.13*source.a,u)*(1.-smoothstep(.945,1.055,u));
 glow+=led*scatter*streak*(1.42+.095*sin(clock*1.1+shoreZ*.31));
 }
 }
 col=mix(col,vec3(.002,.006,.017)+glow*1.5*(.87+.13*sin(clock*1.6+line)),night);}
 col=mix(col,mix(sky,mist,.56)*.49,smoothstep(${bridge?'450.,1540.':'158.,570.'},distance(cameraPosition,p)));`,true);
levels.push(high=>{sea.geometry=high?seaFine:seaCoarse});
sea.rotation.x=-Math.PI/2;sea.position.y=bridge?0:-7;
const flares=[];
function halo(x,y,z,w,color,parent=scene,scale=1){
 flares.push({x,y:y+(parent===scene&&y<33&&y>20?deckHeightAt(x)-23:0),z,w,color:new T.Color(color).multiplyScalar(scale),parent});
}
if(bridge){
 waterfront();gulls();contactBatch();
 for(let f of [-1,1]){
 for(let x=-370;x<=370;x+=36)halo(x,30.25,f*3,8.6,0xffda96);
 for(let j=0;j<14;j++)for(let side of [-1,1])halo(140*f+2.1,24+j*6,side*(10-j*.72),13,j<4?0xffab38:j<9?0x11ffd6:0x278aff,scene,.2);
 halo(140*f,108.82,0,8,0xff3719);
 for(let i=0;i<52;i++){
 const z=i*19.5-505;
 halo(f*(322+Math.sin(i*146)*1.4),4.6+Math.abs(Math.sin(i*42.7))*11,z,7+6*Math.cos(i*12.3)**2,i%6?0xffbe68:0xa1dfff,scene,.41);
 }
 for(let d of [-1,1])halo(140*f+6.1,4,d*9,8,0x70eeff);
 }
}
const cars=[],head=new T.MeshBasicMaterial({color:0xfffacd}),tail=new T.MeshBasicMaterial({color:0xff2114});
if(bridge)for(let i=0;i<1;i++){
 const car=new T.Group(),dir=i%2?1:-1;
 function part(x,y,z,w,h,d,mat){
 const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat.isMaterial?mat:new T.MeshStandardMaterial({color:mat}));
 mesh.position.set(x,y,z);car.add(mesh);
 }
 const paint=new T.MeshStandardMaterial({color:[0xd6d8d8,0x45474a,0x803025,0x909597,0x24344c][i%5],metalness:.54,roughness:.24});
 const body=loft([[-2.17,.56,.01,.01],[-2.11,.57,.29,.73],[-1.79,.59,.36,.885],[-1.36,.61,.39,.92],[0,.61,.39,.89],[1.32,.59,.37,.915],[1.85,.55,.321,.86],[2.1,.5,.26,.67],[2.16,.53,.01,.01]],.55);
 car.add(new T.Mesh(body,paint));
 const glass=loft([[-1.86,.88,.02,.28],[-1.53,.95,.16,.754],[-.86,1.1,.346,.786],[-.26,1.12,.373,.81],[.18,1.09,.345,.795],[.77,.99,.177,.734],[1.15,.9,.028,.51]],.6);
 car.add(new T.Mesh(glass,new T.MeshStandardMaterial({color:0x192a38,roughness:.13,metalness:.55})));
 const top=loft([[-1.08,1.38,.01,.38],[-.83,1.45,.035,.575],[-.25,1.49,.034,.62],[.13,1.445,.024,.57],[.26,1.41,.008,.47]],.68);
 car.add(new T.Mesh(top,paint));
 part(-2.16,.48,0,.04,.17,.49,0xf1eadb);
 part(2.13,.47,0,.04,.22,.87,0x212224);
 for(let s of [-1,1]){
 part(-.32,1.158,s*.805,.061,.444,.024,0x1a2023);
 part(.85,1.01,s*.91,.21,.12,.23,paint);
 for(let x of [-1.04,.04])part(x,.8,s*.87,.14,.04,.036,0xadacad);
 
 halo(2.3,.76,s*.61,3.65,0xffefcb,car);halo(-2.3,.76,s*.61,2.5,0xff2712,car);
 for(let end of [-1,1]){
 const lens=new T.Mesh(new T.SphereGeometry(1,8,4),end>0?head:tail);
 lens.scale.set(.15,.078,.217);lens.position.set(end*2.01,.7,s*.624);lens.rotation.y=s*end*.51;car.add(lens);
 }
 for(let j of [-1,1]){
 const wheel=new T.Mesh(new T.CylinderGeometry(.35,.35,.24,16),new T.MeshStandardMaterial({color:0x1d2023}));
 wheel.rotation.x=Math.PI/2;wheel.position.set(j*1.36,.35,s*.836);car.add(wheel);const rim=new T.Mesh(new T.CylinderGeometry(.211,.211,.255,12),new T.MeshStandardMaterial({color:0xa9adaf,metalness:.67}));rim.rotation.x=Math.PI/2;rim.position.copy(wheel.position);car.add(rim);
 const hub=new T.Mesh(new T.TorusGeometry(.17,.021,4,12),paint);hub.position.set(j*1.36,.35,s*.968);car.add(hub);
 }
 }
 car.position.set(i*40-350,23,dir*2.1);car.rotation.y=dir>0?0:Math.PI;car.userData.dir=dir;cars.push(car);
}
function mode(i){
 night.value=[0,.12,1][i];
 sky.value.setHex([0x387db9,0x686f9d,0x0c1b34][i]);mist.value.setHex([0xdbeafa,0xffb170,0x1c3050][i]);
 scene.fog=new T.FogExp2(i===0?0x9bb8d0:mist.value,bridge?(i===0?.00086:.00078):.0044);
 sun.position.set(span*(bridge?(i===0?.78:-.75):.68),span*(bridge?(i===1?.18:.66):.31),span*(bridge?(i===0?.39:-.74):1));
 sunDir.value.copy(sun.position).normalize();
 sun.color.setHex([0xfff1d8,0xffab68,0x90b1ef][i]);sun.intensity=[3.45,2.35,.16][i];ambient.intensity=[ .73,.39,.14][i];lightProbe(i);renderer.toneMappingExposure=[1.02,1.015,.91][i];
 
 head.color.setHex(i===2?0xffffde:0xbcbdac);tail.color.setHex(i===2?0xff2214:0x9d2114);
 renderer.shadowMap.needsUpdate=true;
}
mode(bridge?2:0);

let traffic,glowMesh,trafficLights,blueprint;
if(bridge){
 const template=cars.pop();
 const carBody=combine(template.children,new T.MeshStandardMaterial({vertexColors:true,metalness:.34,roughness:.29}));
 traffic=new T.InstancedMesh(carBody.geometry,carBody.material,18);
 traffic.frustumCulled=false;scene.add(traffic);
 for(let i=0;i<18;i++){
 const obj=new T.Object3D(),dir=i%2?1:-1;
 obj.position.set(i*40-350,23,dir*2.1);obj.rotation.y=dir>0?0:Math.PI;obj.userData.dir=dir;cars.push(obj);
 }
 // One camera-facing quad batch for lamps, tower LEDs and moving lights.
 const fixed=flares.filter(f=>f.parent===scene);
 trafficLights=flares.filter(f=>f.parent===template);
 const mat=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,
 uniforms:{night,clock},vertexShader:`uniform float clock;varying vec2 st;varying vec3 tint;
 void main(){st=uv*2.-1.;vec3 center=instanceMatrix[3].xyz;
 float phase=dot(center.xz,vec2(.237,.732));
 float intensity=center.y>105.?(.38+.62*pow(.5+.5*cos(clock*3.7),4.)):(.92+.08*sin(phase+clock*(1.55+.44*cos(phase))));
 if(center.y<3.4)intensity=.04+1.68*smoothstep(.37,.9,sin(clock*3.15+phase));
 tint=instanceColor*intensity;
 vec4 mv=modelViewMatrix*instanceMatrix[3];mv.xy+=position.xy*instanceMatrix[0].x;gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`varying vec2 st;varying vec3 tint;uniform float night;
 void main(){float r=length(st);vec2 a=abs(st);
 float crossGlow=exp(-a.y*54.-a.x*3.1)+.61*exp(-a.x*65.-a.y*4.6);
 float light=.83*exp(-r*r*148.)+.48*exp(-r*5.)+.16*exp(-r*r*3.)+.39*crossGlow;
 gl_FragColor=vec4(tint,night*min(1.,light)*(1.-smoothstep(.7,1.,r)));}`});
 glowMesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,fixed.length+18*trafficLights.length);
 glowMesh.frustumCulled=false;scene.add(glowMesh);
 blueprint=new T.Matrix4();glowMesh.userData.fixed=fixed.length;
 fixed.forEach((f,i)=>{glowMesh.setMatrixAt(i,blueprint.makeScale(f.w,f.w,1).setPosition(f.x,f.y,f.z));glowMesh.setColorAt(i,f.color)});
 for(let j=0;j<18;j++)trafficLights.forEach((f,k)=>glowMesh.setColorAt(fixed.length+j*trafficLights.length+k,f.color));
}
const palettes=[0xe7e8ea,0x565f71,0xa88c82,0x596982,0xe0dbd5].map(c=>new T.Color(c));
function updateTraffic(dt,driving){
 let n=0,g=glowMesh.userData.fixed;glowMesh.visible=!!uQuality.value&&night.value>0;
 for(let i=0;i<cars.length;i++){
 const car=cars[i],d=car.userData.dir;
 car.position.x+=dt*d*9;
 if(Math.abs(car.position.x)>356)car.position.x=-d*355;
 if((driving&&d<0)||(!uQuality.value&&i%4>=2))continue;
 car.position.y=deckHeightAt(car.position.x);car.updateMatrix();
 wheelShade.setMatrixAt(n,car.matrix);traffic.setMatrixAt(n,car.matrix);traffic.setColorAt(n++,palettes[i%5]);
 if(glowMesh.visible)for(const f of trafficLights)glowMesh.setMatrixAt(g++,blueprint.makeScale(f.w,f.w,1).setPosition(car.position.x+d*f.x,car.position.y+f.y,car.position.z+d*f.z));
 }
 wheelShade.count=n;wheelShade.instanceMatrix.needsUpdate=true;
 traffic.count=n;traffic.instanceMatrix.needsUpdate=traffic.instanceColor.needsUpdate=true;
 glowMesh.count=g;glowMesh.instanceMatrix.needsUpdate=true;
}



// Exploration controls. +X runs towards Dolsan. At -X the right lane is -Z.
const spots=bridge?[
 ['보행로 걷기',227,0,6.32,140,39,6.32,70],
 ['드라이브하기',295,0,-2.1,0,34,-2.1,76],
 ['케이블카 시점',0,0,0,0,45,0,69],
 ['돌산공원 전망대',373,59,51,0,47,-20,35]
]:[
 ['앞마당 정면',12,6.85,37.5,2,6.58,8,31.8],
 ['대청마루 내부',-13.4,3.1,0,6,4.31,0,55],
 ['연등천장과 단청',-4,3.1,0,0,7.3,.2,74],
 ['마당과 여수 앞바다',0,3.1,8,0,2.92,65,38]
];
const clamp=T.MathUtils.clamp,keys=new Set(),pointers=new Map();
let active=bridge?3:1,yaw=0,pitch=0,speed=0,stepPhase=0,cableAngle=0,orbitAngle=0,orbitY=0,orbitRadius=0;
const player=camera.position,header=document.querySelector('header');
const quality=document.createElement('div');quality.id='quality';header.append(quality);
const hud=document.createElement('div');hud.id='hud';document.body.append(hud);
const hood=document.createElement('div');hood.id='hood';document.body.append(hood);
const cabin=new T.Group(),track=new T.Group();
const cablePoint=t=>new V(328-662*t,113+31*(1-2*t)**2+8*t,-197-351*t);
if(bridge){
 scene.add(cabin,track);
 const parts=[];
 function bar(x,y,z,w,h,d,color){
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}));m.position.set(x,y,z);parts.push(m);return m;
 }
 for(const a of [-1,1]){
 for(const b of [-1,1]){
 bar(1.19*a,0,.99*b,.075,2.28,.075,0x213747);
 bar(1.12*a,0,.99*b,.02,2.28,.024,0x88a4ae);
 }
 for(const [y,h,c] of [[.73,.13,0x1b3441],[.64,.036,0x90abb1],[-.77,.068,0x637480],[-1.11,.22,0x1f3641]]){
 bar(0,y,.99*a,2.41,h,.049,c);bar(1.19*a,y,0,.049,h,2,c);
 }
 bar(.63*a,1.24,0,.07,1,.08,0x374854);
 }
 bar(0,1.75,0,1.45,.1,.09,0x475569);
 const chassis=combine(parts,new T.MeshBasicMaterial({vertexColors:true}));cabin.add(chassis);
 const glass=new T.Mesh(new T.BoxGeometry(2.38,2.2,1.97),new T.MeshBasicMaterial({side:T.BackSide,color:0x69bad1,transparent:true,opacity:.063,depthWrite:false}));cabin.add(glass);
 const wire=new T.CatmullRomCurve3(Array.from({length:33},(_,i)=>cablePoint(i/32).add(new V(0,1.8,0))));
 track.add(new T.Mesh(new T.TubeGeometry(wire,72,.045,6,false),new T.MeshStandardMaterial({color:0x36434c})));
 // Model coordinates are scaled to the educational harbour panorama.
 cabin.rotation.y=-Math.atan2(351,662);
}
function select(container,i){
 [...document.querySelector(container).children].forEach((el,k)=>{
 el.classList.toggle('active',i===k);el.setAttribute('aria-pressed',String(k===i));
 });
}
function buttons(container,names,fn,index){
 const parent=document.querySelector(container);
 names.forEach((name,i)=>{
 const b=document.createElement('button');b.textContent=name;parent.append(b);
 b.onclick=()=>{select(container,i);fn(i)};
 });select(container,index);
}
function look(){camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateProjectionMatrix()}
function orbit(){
 player.set(orbitRadius*Math.cos(orbitAngle),clamp(orbitY,42,235),orbitRadius*Math.sin(orbitAngle));
 yaw= Math.atan2(player.x,player.z);pitch=Math.atan2(45-player.y,orbitRadius);
}
function setCable(){
 const routeT=.5-.5*Math.cos(cableAngle);
 player.copy(cablePoint(routeT));cabin.position.copy(player);
}
function go(i,instant=false){
 active=i;keys.clear();pointers.clear();stepPhase=0;
 document.body.dataset.mode=bridge?['walk','drive','cable','orbit'][i]:'hall';
 const [,x,y,z,a,b,c,f]=spots[i];
 player.set(x,y,z);speed=0;
 cabin.visible=track.visible=bridge&&i===2;
 if(bridge){
 if(i===0)player.y=deckHeightAt(x)+.245+1.65;
 if(i===1){player.y=deckHeightAt(x)+1.25;speed=12}
 if(i===2){speed=1;cableAngle=1.15;setCable()}
 if(i===3){orbitAngle=Math.atan2(z,x);orbitRadius=Math.hypot(x,z);orbitY=y;orbit()}
 }
 const target=bridge&&i===2?new V(0,39,0):!bridge&&i===0&&camera.aspect<.95?new V(0,6.14,9.58):new V(a,b,c);
 yaw=Math.atan2(player.x-target.x,player.z-target.z);
 pitch=Math.atan2(target.y-player.y,Math.hypot(player.x-target.x,player.z-target.z));
 camera.fov=Math.min(100,f+Math.max(0,1-camera.aspect)*(bridge?(i===3?27:26):58));
 look();select('nav',i);
 // Fade across disconnected walking areas; no inter-mode camera path can enter the road.
 if(!instant)canvas.animate([{opacity:.5},{opacity:1}],{duration:240});
}
buttons('nav',spots.map(a=>a[0]),go,active);
if(bridge)buttons('#times',['낮','노을','야경'],mode,2);
buttons('#quality',['저화질','고화질'],i=>changeQuality(!!i),+highDefault);
changeQuality(highDefault);go(active,true);
onresize=()=>{
 const before=camera.aspect;size();
 if(!bridge&&active===0&&player.y>6&&((before<.95)!==(camera.aspect<.95)))go(0,true);
};
function pinch(){const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)};
canvas.onpointermove=e=>{
 const prev=pointers.get(e.pointerId);if(!prev)return;
 if(pointers.size===2){
 const old=pinch();pointers.set(e.pointerId,e);camera.fov=clamp(camera.fov*old/Math.max(pinch(),1),20,99);
 }else{
 const dx=(e.x-prev.x)*.0037,dy=(e.y-prev.y)*.0037;
 if(bridge&&active===3){orbitAngle-=dx;orbitY=clamp(orbitY-dy*210,42,235);orbit()}
 else{yaw+=dx;pitch=clamp(pitch+dy,-1.54,1.54)}
 pointers.set(e.pointerId,e);
 }look();
};
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
canvas.onwheel=e=>{camera.fov=clamp(camera.fov+e.deltaY*.035,20,99);look()};
const arrows={ArrowUp:'w',ArrowLeft:'a',ArrowDown:'s',ArrowRight:'d'};
onkeydown=e=>{const k=arrows[e.key]||e.key.toLowerCase();if(['a','w','s','d'].includes(k)){keys.add(k);e.preventDefault()}};
onkeyup=e=>keys.delete(arrows[e.key]||e.key.toLowerCase());onblur=()=>keys.clear();
for(const b of document.querySelectorAll('aside button')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.k)};
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>keys.delete(b.dataset.k);
}
hud.onclick=()=>{if(bridge&&active===2)speed=speed?0:1;else if(bridge&&active===1)speed=speed?0:12};
// Integrate in short steps, resolving each axis separately to slide along edges.
function allowed(x,z){
 if(bridge){
 if(Math.abs(x)>345||z<5.32||z>7.52)return false;
 if(Math.abs(Math.abs(x)-140)<2.52&&z>7.27)return false;
 for(const tower of [-140,140]){
 const dist=Math.abs(x-tower);
 if(dist>=29&&dist<=130&&Math.abs(dist-31-12*Math.round((dist-31)/12))<1.42&&z>7.43)return false;
 }
 return true;
 }
 const floor=Math.abs(x)<=29.53&&Math.abs(z)<=8.53;
 const stairs=Math.abs(x)<=1.78&&z>=8.5&&z<=13.6;
 const yard=Math.abs(x)<=35.9&&z>=10.99&&z<=37.68&&(z>=13.56||Math.abs(x)>=2.78);
 if(!floor&&!stairs&&!yard)return false;
 if(x>=2.5&&x<=10.74&&Math.abs(z)<=2.11)return false;
 if(z<10){
 for(const [cx,cz] of columns)if((x-cx)**2+(z-cz)**2<.93**2)return false;
 }else if((Math.abs(x)-2.72)**2+(z-12)**2<.72**2)return false;
 return true;
}
function walk(dx,dz){
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.085));
 const x0=player.x,z0=player.z,y0=player.y;
 for(let k=0;k<steps;k++){
 const x=player.x+dx/steps;
 if(allowed(x,player.z))player.x=x;
 const z=player.z+dz/steps;
 if(allowed(player.x,z))player.z=z;
 }
 const dist=Math.hypot(player.x-x0,player.z-z0);
 if(bridge){
 stepPhase+=dist*2.6;player.y=deckHeightAt(player.x)+.245+1.65;
 }else{
 const ground=1.65+1.45*(Math.abs(player.x)<=1.78?clamp((13.12-player.z)/3.1,0,1):+(player.z<=8.53));
 player.y=player.z>14?Math.max(ground,y0-dist*1.25):ground;
 if(y0>ground&&player.z>14)pitch+=Math.atan2(y0-ground,30)-Math.atan2(player.y-ground,30);
 }
 return dist;
}
function move(dt){
 const f=keys.has('w')-keys.has('s'),r=keys.has('d')-keys.has('a');
 let bob=0;
 if(bridge&&active===1){
 speed=clamp(speed+f*dt*7,0,22);
 player.x-=speed*dt;if(player.x< -345)player.x+=690;
 player.z=clamp(player.z-r*dt*1.12,-2.91,-1.14);
 player.y=deckHeightAt(player.x)+1.25;
 }else if(bridge&&active===2){
 speed=clamp(speed+dt*f,0,2);
 cableAngle=(cableAngle+dt*.037*speed)%(Math.PI*2);setCable();
 }else if(bridge&&active===3){
 if(f||r){orbitRadius=clamp(orbitRadius-f*dt*70,165,440);orbitAngle+=r*dt*.4;orbit()}
 }else if(f||r){
 const v=dt*(bridge?4.4:3.25)/Math.hypot(f,r);
 if(walk(v*(-Math.sin(yaw)*f+Math.cos(yaw)*r),v*(-Math.cos(yaw)*f-Math.sin(yaw)*r))&&bridge)bob=.0019*Math.sin(stepPhase);
 }
 camera.rotation.set(pitch+bob,yaw,0,'YXZ');
 if(bridge){
 beam.value.set(player.x,player.z,+(active===1));
 const label=active===1?Math.round(speed*3.6)+' km/h　'+(speed?'Ⅱ':'▶'):active===2?(speed?'Ⅱ　일시정지':'▶　계속 타기'):'';
 if(hud.textContent!==label)hud.textContent=label;
 }
}
const perf=window.__YEOSU_PERF__={};
let last=performance.now();
function frame(now){
 const dt=clamp((now-last)/1000,0,.12);last=now;clock.value+=dt;
 move(dt);fitBoats(clock.value);
 if(bridge){updateTraffic(dt,active===1);flyGulls(clock.value)}
 renderer.render(scene,camera);
 const {calls,triangles}=renderer.info.render;
 Object.assign(perf,{drawCalls:calls,triangles,quality:uQuality.value?'high':'low',mode:spots[active][0],playerPos:{x:player.x,y:player.y,z:player.z},speed,columns:columns.length,pixelRatio:renderer.getPixelRatio(),frame:renderer.info.render.frame});
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);





