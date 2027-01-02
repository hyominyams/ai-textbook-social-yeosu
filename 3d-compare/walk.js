'use strict';
const T=THREE,V=T.Vector3, bridge=document.body.dataset.site==='dolsan';
const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.075,3400);
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
document.body.append(renderer.domElement);
const canvas=renderer.domElement;
function size(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.55));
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
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true;maps.push(tex);
}
const relief=[];
for(let i=0;i<7;i++,off+=16384){
 const t=new T.DataTexture(raw.subarray(off*4,(off+16384)*4),128,128);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;relief.push(t);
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
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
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
 scene.add(new T.Points(geo,mat));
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
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=false;t.anisotropy=8;return t;
}
const beamMap=bridge?null:makeDancheong();
// Sweep an elliptical section along the longitudinal axis.
function loft(profile,exponent=.68){
 const verts=[],faces=[],uv=[],n=36;
 const curve=new T.CatmullRomCurve3(profile.map(([x,y])=>new V(x,y,0)),false,'catmullrom',.32);
 const radii=new T.CatmullRomCurve3(profile.map(([x,y,h,w])=>new V(h,w,0)),false,'catmullrom',.32);
 const signed=a=>Math.sign(a)*Math.pow(Math.abs(a),exponent);
 const rows=(profile.length-1)*5;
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
if(!bridge)buildVessel();
function finish(m){
 const mat=new T.MeshStandardMaterial({roughness:m===14?.34:m===12?.47:m===4?1:.78,metalness:m===14?.76:0});
 mat.customProgramCacheKey=()=>String(m);
 mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{night,soil:{value:soil},detail:{value:relief[({1:0,2:1,3:2,4:3,5:3,8:5,9:5,10:4,12:6})[m]??3]},grain:{value:m===2?beamMap:maps[[1,12].includes(m)?0:m===2?1:m===3?2:3]}});
 s.vertexShader='varying vec3 wp; varying vec2 st;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 wp=(instanceMatrix*vec4(position,1.)).xyz;
 ${m===11?'transformed.y+=.043*sin(wp.x*.014+sin(wp.z*.021))*sin(wp.z*.016)+.021*cos(wp.z*.032+wp.x*.026)+.006*sin(wp.z*.044-wp.x*.05);':''}
 st=uv; vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 ${m===2?'st=vec2(uv.y*(dims.y>10.?15.:1.),uv.x*2.);if(dims.y<1.)st=vec2(uv.x*3.,uv.y);':m===3&&!bridge?'if(wp.y>7.5&&abs(wp.x)<33.5&&abs(wp.z)<12.3)st=vec2(wp.x*.5,wp.z*.30);else st*=vec2(dims.x*.51,dims.y*.35);':m===3?'st*=vec2(dims.x*.51,dims.y*.35);':m===12?'st=(dims.x>2.?wp.zx:wp.xz)*vec2(.64,.72)+fract(sin(instanceMatrix[3].x*7.+instanceMatrix[3].z)*33.);':m===1?'st=vec2(uv.x*2.,wp.y*.41);':m===9||m===8?'st=vec2(wp.x+wp.z,wp.y)*.17;':m===10?'st=wp.xz*.29;':'st=(wp.xz+wp.y*vec2(.31,1.))*.63;'}`);
 s.fragmentShader='uniform sampler2D grain,detail,soil;uniform float night;varying vec3 wp;varying vec2 st;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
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
 float lit=step(.48,fract(sin(dot(floor(win),vec2(51.3,76.9)))*4375.3));
 if(abs(normalize(cross(dFdx(wp),dFdy(wp))).y)<.5&&all(lessThan(fract(win),vec2(.61,.5)))){
 vec2 pane=fract(win);
 float frame=step(.028,min(abs(pane.x-.31),abs(pane.y-.44)));
 diffuseColor.rgb*=mix(vec3(.78),mix(vec3(.045,.085,.13),vec3(.37,.49,.6),smoothstep(.09,.6,pane.y)),frame);totalEmissiveRadiance+=night*lit*vec3(1.,.58,.21);
 }`:m===7?'totalEmissiveRadiance+=diffuseColor.rgb*(.45+night*3.);':m===8?`
 float h=smoothstep(23.,107.,wp.y);
 vec3 led=mix(vec3(1.,.44,.018),vec3(.02,.92,.38),smoothstep(.12,.48,h));
 totalEmissiveRadiance+=night*mix(led,vec3(.015,.16,1.),smoothstep(.56,.95,h))*(.75+.24*cos(wp.z*1.4));
 `:m===9?'totalEmissiveRadiance+=night*vec3(.01,.55,1.)*(.11+pow(abs(cos(wp.z*.6)),8.))*smoothstep(2.4,4.8,wp.y)*(1.-wp.y*.029);':m===0?'':'diffuseColor.rgb*=pow(sampleG.rgb,vec3(1.55));'}
 ${m===11?'diffuseColor.rgb*=.19+1.07*texture2D(grain,st*.036).r*texture2D(grain,st*.33).r;diffuseColor.rgb*=.29+1.05*texture2D(grain,st*.0042).r;':''}
 ${m===1?'diffuseColor.rgb*=vec3(2.44,1.86,1.34)*(.7+.38*smoothstep(1.5,2.,wp.y));':''}
 ${m===2?'diffuseColor.rgb*=.87+.16*surface.a;':''}
 ${m===12?'diffuseColor.rgb*=.075+.97*smoothstep(.21,1.18,length(vec2(mod(wp.x,4.)-2.,min(abs(abs(wp.z)-2.),abs(abs(wp.z)-9.)))));':''}
 ${m===4?'diffuseColor.rgb*=vec3(.8,.9,.65)*(.52+.63*texture2D(grain,st*.015).r)*(.5+.61*texture2D(grain,st*.047).r);':''}
 ${m===5?'diffuseColor.rgb*=.46+.65*texture2D(grain,st*.037).r;':''}
 ${m===10?'totalEmissiveRadiance+=night*vec3(.95,.54,.18)*(.04+.42*pow(abs(cos((wp.x+370.)*.087266)),12.));':''}
 ${m===12?'totalEmissiveRadiance+=vec3(1.,.81,.56)*pow(1.-abs(normalize(cameraPosition-wp).y),8.)*sampleG.r*(.04+.67*pow(abs(normalize(cameraPosition-wp).z),3.));':''}
 `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 roughnessFactor=${[1,2,3,5,8,9,10,12].includes(m)?'surface.b':m===14?'.3':m===4?'1.':m===6?'.55':'.67'};`)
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
 float shelter=(1.-smoothstep(9.,12.,abs(wp.z)))*(1.-smoothstep(30.,33.,abs(wp.x)));
 outgoingLight*=mix(1.,.79,shelter*smoothstep(4.,7.5,wp.y));
 ${m===12?`
 vec2 rc=vec2(abs(mod(wp.x,4.)-2.),min(abs(abs(wp.z)-2.),abs(abs(wp.z)-9.)));
 outgoingLight*=mix(.12,.83,smoothstep(.31,.92,length(rc)));
 vec3 view=normalize(wp-cameraPosition);
 float farEnd=(view.x>0.?30.:-30.)-wp.x;
 float distanceEnd=farEnd/max(.02,abs(view.x))*sign(view.x);
 float openEnd=1.-smoothstep(3.4,8.7,1.45+distanceEnd*(-view.y));
 outgoingLight+=vec3(1.64,1.33,.91)*openEnd*pow(abs(view.x),4.)*pow(1.+view.y,4.)*pow(sampleG.r,2.)*(1.-surface.b);
 `:''}
 ${m===12?'outgoingLight*=1.-.85*exp(-pow(length((wp.xz-vec2(7.,0.))/vec2(3.4,1.15)),2.));':''}
 ${shafts}`}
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


const stats={instances:0,vertices:0,triangles:0,columns:0};
for(const [key,items] of Object.entries(groups)){
 const [type,m]=key.split(':').map(Number),g=m===11&&type===4?hill:shapes[type],mesh=new T.InstancedMesh(g,finish(m),items.length);
 if(type===3&&m===11){scatter(items);continue}
 mesh.castShadow=mesh.receiveShadow=true;
 items.forEach((o,i)=>{
 const a=new V().fromArray(floats,o+3),b=new V().fromArray(floats,o+6),y=b.clone().sub(a),len=y.length();y.normalize();
 const x=Math.abs(y.x)>.99?new V(0,0,1):new V(1,0,0);
 const z=new V().crossVectors(x,y).normalize();x.crossVectors(y,z);
 const mat=new T.Matrix4().makeBasis(x,y,z).scale(new V(floats[o+9],len,floats[o+10])).setPosition(a.lerp(b,.5));
 mesh.setMatrixAt(i,mat);mesh.setColorAt(i,new T.Color(ints[o+2]).multiplyScalar(floats[o+11]));
 if(!bridge&&m===5&&type===1&&floats[o+9]===Math.fround(.94))stats.columns++;
 });
 stats.instances+=items.length;stats.vertices+=items.length*g.attributes.position.count;stats.triangles+=items.length*g.index.count/3;
 scene.add(mesh);
}
if(!bridge){scatter([],true);motes()}
console.log(JSON.stringify(stats));
function panel(w,h,x,y,z,flip,draw){
 const c=document.createElement('canvas');c.width=1024;c.height=512;draw(c.getContext('2d'));
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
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
const uniforms={clock,night,sky,mist,sunDir};
function environment(geo,fs){
 const obj=new T.Mesh(geo,new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 p;uniform vec3 sky,mist,sunDir;uniform float clock,night;
 float hash(vec2 q){vec3 a=fract(q.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float fbm(vec2 x){
 float h=0.,amp=.51;
 for(int i=0;i<5;i++){
 h+=amp*noise(x);x=mat2(1.63,-1.24,1.24,1.63)*x+12.78;amp*=.497;
 }
 return h;
 }
 vec2 waves(vec2 x){
 vec2 h=vec2(0.);float amp=.49;
 for(int i=0;i<5;i++){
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
 float cloud=fbm(q+fbm(q*.67));
 float s=max(dot(d,sunDir),0.);
 col=mix(mist,sky,smoothstep(-.035,.58,d.y));
 col=mix(col,mix(mist,vec3(1.42,1.37,1.24),smoothstep(.43,.82,cloud)),smoothstep(.43,.74,cloud)*.82*(1.-night)*smoothstep(.0,.12,d.y));
 col+=(1.-night)*vec3(1.,.85,.61)*(pow(s,13.)*.32+pow(s,170.)*.84+pow(s,9000.)*14.);`);
const sea=environment(new T.PlaneGeometry(3500,3500),`
 vec2 uv=p.xz*vec2(.36,.94);
 vec2 drift=vec2(fbm(p.xz*.021+clock*.017),fbm(p.zx*.038-clock*.015));
 vec2 chop=waves(uv+drift*2.75);
 chop+=.26*waves(mat2(.68,.73,-.73,.68)*uv*.55+drift);
 chop*=1.-.75*smoothstep(110.,540.,distance(p,cameraPosition));
 float r=clamp(.49+chop.y*1.17,.01,.99);
 vec3 N=normalize(vec3(chop.x*.18,1.,chop.y*.27));
 vec3 refl=reflect(d,N);
 float fres=.027+.96*pow(1.-clamp(dot(-d,N),0.,1.),5.);
 vec3 env=mix(mist,sky,smoothstep(-.15,.62,refl.y));
 col=mix(vec3(.007,.046,.065)*(.64+.46*r),env*.24,fres);
 float spec=max(dot(refl,sunDir),0.);
 col+=vec3(1.,.81,.52)*(pow(spec,370.)*2.8+pow(spec,3400.)*22.);
 ${bridge?`
 float pierDist=length((abs(p.xz)-vec2(140.,0.))/vec2(10.5,17.))-1.;
 float surf=min(abs(pierDist*11.),abs(abs(p.x)-323.));
 surf=min(surf,abs(length((p.xz-vec2(-65.,-378.))*vec2(1.,1.333))-104.));
 col*=.55+.45*smoothstep(1.,23.,surf);
 col+=vec3(.57,.7,.73)*smoothstep(.47,.89,r)*(1.-smoothstep(.24,2.5,surf+chop.x));
 col*=.58+.42*smoothstep(6.,14.,abs(p.z-23.));
 `:''}
 vec3 glow=vec3(.0);
 for(int i=-1;i<=1;i+=2){
 vec2 v=vec2(float(i)*140.,0.)-cameraPosition.xz;
 vec2 viewDir=normalize(d.xz);
 float along=dot(v,viewDir);
 float dist=abs(dot(v,vec2(-viewDir.y,viewDir.x))+(r-.5)*27.);
 float f=length(p.xz-cameraPosition.xz)/max(1.,along);
 if(f<1.06&&along>0.)glow+=mix(vec3(.055,.22,.93),mix(vec3(.03,.87,.72),vec3(.94,.53,.1),smoothstep(.58,.82,f)*(1.-smoothstep(.84,.94,f))),f)*exp(-dist*.173)*smoothstep(.31,.78,r);
 }
 float line=atan(d.x,d.z)*104.+(r-.5)*1.45;
 glow+=vec3(1.,.45,.11)*pow(hash(vec2(floor(line),.0)),6.)*pow(r,3.6)*1.48*smoothstep(70.,300.,length(p.xz-cameraPosition.xz));
 col=mix(col,vec3(.0004,.0015,.004)+glow*1.38,night);
 col=mix(col,mix(sky,mist,.56)*.49,smoothstep(${bridge?'450.,1540.':'158.,570.'},distance(cameraPosition,p)));`);
sea.rotation.x=-Math.PI/2;sea.position.y=bridge?0:-7;
const flares=[];let halo;
if(bridge){
 const c=document.createElement('canvas');c.width=c.height=96;
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
 for(const [t,a] of [[0,1],[.09,.93],[.24,.34],[.5,.1],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
 const map=new T.CanvasTexture(c);
 halo=function(x,y,z,w,color,parent=scene,scale=1){
 const mat=new T.SpriteMaterial({map,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
 const sprite=new T.Sprite(mat);sprite.position.set(x,y,z);sprite.scale.set(w,w,1);parent.add(sprite);sprite.userData.scale=scale;flares.push(sprite);
 }
 for(let f of [-1,1]){
 for(let x=-370;x<=370;x+=36)halo(x,30.25,f*3,7,0xffda96);
 for(let j=0;j<14;j++)for(let side of [-1,1])halo(140*f+2.1,24+j*6,side*(10-j*.72),13,j<4?0xffab38:j<9?0x11ffd6:0x278aff,scene,.2);
 halo(140*f,108.6,0,4,0xff2808);
 for(let d of [-1,1])halo(140*f+6.1,4,d*9,8,0x70eeff);
 }
}
const cars=[],head=new T.MeshBasicMaterial({color:0xfffacd}),tail=new T.MeshBasicMaterial({color:0xff2114});
if(bridge)for(let i=0;i<18;i++){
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
 const lens=new T.Mesh(new T.SphereGeometry(1,16,8),end>0?head:tail);
 lens.scale.set(.15,.078,.217);lens.position.set(end*2.01,.7,s*.624);lens.rotation.y=s*end*.51;car.add(lens);
 }
 for(let j of [-1,1]){
 const wheel=new T.Mesh(new T.CylinderGeometry(.35,.35,.24,32),new T.MeshStandardMaterial({color:0x1d2023}));
 wheel.rotation.x=Math.PI/2;wheel.position.set(j*1.36,.35,s*.836);car.add(wheel);const rim=new T.Mesh(new T.CylinderGeometry(.211,.211,.255,24),new T.MeshStandardMaterial({color:0xa9adaf,metalness:.67}));rim.rotation.x=Math.PI/2;rim.position.copy(wheel.position);car.add(rim);
 const hub=new T.Mesh(new T.TorusGeometry(.17,.021,6,24),paint);hub.position.set(j*1.36,.35,s*.968);car.add(hub);
 }
 }
 car.position.set(i*40-350,23,dir*2.1);car.rotation.y=dir>0?0:Math.PI;car.userData.dir=dir;cars.push(car);scene.add(car);
}
function mode(i){
 night.value=[0,.12,1][i];
 sky.value.setHex([0x327fc2,0x6c739f,0x020612][i]);mist.value.setHex([0xe1eff9,0xffad72,0x101b31][i]);
 scene.fog=new T.FogExp2(i===0?0x98afc1:mist.value,bridge?(i===0?.00086:.00078):.0044);
 sun.position.set(span*(bridge?(i===0?.78:-.75):.68),span*(bridge?(i===1?.18:.66):.31),span*(bridge?(i===0?.39:-.74):1));
 sunDir.value.copy(sun.position).normalize();
 sun.color.setHex([0xfff4de,0xffad6e,0x849cff][i]);sun.intensity=[3.45,2.35,.16][i];ambient.intensity=[ .71,.36,.09][i];lightProbe(i);renderer.toneMappingExposure=[1.05,1.08,.89][i];
 for(const f of flares)f.material.opacity=night.value*f.userData.scale;
 head.color.setHex(i===2?0xffffde:0xbcbdac);tail.color.setHex(i===2?0xff2214:0x9d2114);
 renderer.shadowMap.needsUpdate=true;
}
mode(bridge?2:0);
const spots=bridge?[
 ['해상 전체 조망',335,110,171,46,54,-17,45],
 ['다리 보행로 걷기',227,24.94,6.3,140,43,4,72],
 ['돌산공원 전망대',373,59,51,0,47,-20,35],
 ['주탑과 케이블',183,79,46,140,74,0,71]
]:[
 ['앞마당 정면',12,6.85,37.5,2,6.58,8,31.8],
 ['대청마루 내부',-13.4,2.75,0,6,4.31,0,55],
 ['연등천장과 단청',-4,3.11,0,0,7.3,.2,74],
 ['마당과 여수 앞바다',0,3.1,8,0,2.92,65,38]
];
let fly,yaw,pitch;
const keys=new Set(),clamp=T.MathUtils.clamp;
function look(){camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateProjectionMatrix()}
function go(i,instant=false){
 const [,x,y,z,a,b,c,f]=spots[i],pos=new V(x,y,z);
 const targetYaw=Math.atan2(x-a,z-c),targetPitch=Math.atan2(b-y,Math.hypot(x-a,z-c));
 const fov=Math.min(102,f+Math.max(0,1-camera.aspect)*(bridge?(i===2?27:90):58));
 if(instant){camera.position.copy(pos);yaw=targetYaw;pitch=targetPitch;camera.fov=fov;look();return}
 fly={start:performance.now(),from:camera.position.clone(),pos,yaw,pitch,f:camera.fov,fov,dy:Math.atan2(Math.sin(targetYaw-yaw),Math.cos(targetYaw-yaw)),targetPitch};
}
function buttons(container,names,fn){
 const parent=document.querySelector(container);
 names.forEach((name,i)=>{
 const b=document.createElement('button');b.textContent=name;parent.append(b);
 if(i===(bridge?2:1))b.className='active';
 b.onclick=()=>{for(const el of parent.children)el.classList.toggle('active',el===b);fn(i)};
 });
}
buttons('nav',spots.map(a=>a[0]),go);
if(bridge)buttons('#times',['낮','노을','야경'],mode);
go(bridge?2:1,true);
const pointers=new Map();
function pinch(){const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{fly=null;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)};
canvas.onpointermove=e=>{
 const prev=pointers.get(e.pointerId);if(!prev)return;
 if(pointers.size===2){
 const old=pinch();pointers.set(e.pointerId,e);camera.fov=clamp(camera.fov*old/Math.max(pinch(),1),20,99);
 }else{
 yaw+=(e.x-prev.x)*.0037;pitch=clamp(pitch+(e.y-prev.y)*.0037,-1.54,1.54);pointers.set(e.pointerId,e);
 }look();
};
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
canvas.onwheel=e=>{fly=null;camera.fov=clamp(camera.fov+e.deltaY*.035,20,99);look()};
onkeydown=e=>keys.add(e.key.toLowerCase());onkeyup=e=>keys.delete(e.key.toLowerCase());onblur=()=>keys.clear();
for(const b of document.querySelectorAll('aside button')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.k)};
 b.onlostpointercapture=()=>keys.delete(b.dataset.k);
}
function move(dt){
 const f=keys.has('w')-keys.has('s'),r=keys.has('d')-keys.has('a');
 if(!f&&!r)return;
 fly=null;
 const p=camera.position,v=dt*(bridge?(p.y<26?5:28):3.5),nx=p.x+v*(-Math.sin(yaw)*f+Math.cos(yaw)*r),nz=p.z+v*(-Math.cos(yaw)*f-Math.sin(yaw)*r);
 if(bridge){
 p.x=clamp(nx,-520,520);p.z=clamp(nz,-470,470);
 if(p.y<26){p.z=clamp(nz,-7.8,7.8);p.x=clamp(nx,-349,349)}
 }else{
 const x=clamp(nx,-37,37),z=clamp(nz,-18,38);
 if(Math.hypot(x-(Math.round((x+30)/4)*4-30),Math.min(Math.abs(Math.abs(z)-2),Math.abs(Math.abs(z)-9)))<.59&&Math.abs(x)<31)return;
 if(Math.abs(Math.abs(x)-30)<.55&&Math.abs(Math.abs(z)-5.5)<.55)return;
 if(x>3&&x<10.4&&Math.abs(z)<1.72)return;
 const descent=Math.max(0,p.y-4*dt);
 p.set(x,1.65+1.45*clamp(Math.min((31.8-Math.abs(x))*1.5,(10.6-Math.abs(z))*1.5,Math.abs(x)<2.4?(13.14-z)/3.1:1),0,1),z);
 if(z>14&&descent>p.y){pitch+=Math.atan2(descent+4*dt-1.65,30)-Math.atan2(descent-1.65,30);p.y=descent;look()}
 if(Math.abs(x)<2.4&&z>10)p.y=1.65+1.45*clamp((13.14-z)/3.1,0,1);
 }
}
let last=performance.now();
function frame(now){
 const dt=Math.min(.07,(now-last)/1000);last=now;clock.value+=dt;
 if(fly){
 const a=fly,t=clamp((now-a.start)/1250,0,1),k=t*t*(3-2*t);
 camera.position.lerpVectors(a.from,a.pos,k);yaw=a.yaw+a.dy*k;pitch=T.MathUtils.lerp(a.pitch,a.targetPitch,k);camera.fov=T.MathUtils.lerp(a.f,a.fov,k);look();if(t===1)fly=null;
 }
 move(dt);
 for(const car of cars){car.position.x+=dt*car.userData.dir*9;if(Math.abs(car.position.x)>356)car.position.x*=-.999}
 renderer.render(scene,camera);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);






