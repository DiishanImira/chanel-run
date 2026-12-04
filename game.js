import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';

// ============ constants ============
const LANES=[-1.6,0,1.6];
const CHUNK=24, CHUNKS_AHEAD=8, BLOCK=4; // 4 chunks per city block, intersection in the first 10 units of a block
const XGAP=10; // cross-street width
const START_STREET=37; // Langham sits between 36th & 37th; first cross street is 37th

// ============ renderer / scene ============
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene();window.__scene=scene;
const SKY=0xbcd3ea;scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,55,150);
const camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,300);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
scene.add(new THREE.HemisphereLight(0xdfeeff,0x6b6660,.9));
const sun=new THREE.DirectionalLight(0xfff0d8,1.7);sun.position.set(10,22,8);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-18;sun.shadow.camera.right=18;sun.shadow.camera.top=30;sun.shadow.camera.bottom=-40;sun.shadow.bias=-0.0005;
scene.add(sun);scene.add(sun.target);
const fill=new THREE.PointLight(0xffe8d0,8,9,2);scene.add(fill); // keeps Chanel readable against the sun

// ============ textures ============
const texLoader=new THREE.TextureLoader();
const T={};
function tex(name,{repeat=null,srgb=true}={}){
  if(T[name])return T[name];
  const t=texLoader.load(`assets/tex/${name}.jpg`);
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
  if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;}
  T[name]=t;return t;
}
function texNew(name,rx,ry){const t=texLoader.load(`assets/tex/${name}.jpg`);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);return t;}
const STORES=['store_jewelry','store_department','store_fashion','store_glass','store_shoes','store_pizza','store_zara'];
const UPPERS=['upper_limestone','upper_glass','upper_brick','upper_deco','upper_limestone'];
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.85,metalness:.05,...o});
const box=(w,h,d,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.castShadow=true;m.receiveShadow=true;return m};
const cyl=(rt,rb,h,mat,seg=12)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat);m.castShadow=true;return m};
function textTexture(txt,bg,fg,w=512,h=128,size=64,font='bold {s}px Helvetica,Arial'){
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
  x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle=fg;x.font=font.replace('{s}',size);x.textAlign='center';x.textBaseline='middle';x.fillText(txt,w/2,h/2);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function groundPlane(w,d,name,tile,color=0xffffff){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({map:texNew(name,w/tile,d/tile),roughness:.96,color}));m.rotation.x=-Math.PI/2;m.receiveShadow=true;return m;}

// ============ skyline backdrop ============
const sky=new THREE.Mesh(new THREE.PlaneGeometry(260,146),new THREE.MeshBasicMaterial({map:tex('sky_midtown'),fog:false,depthWrite:false}));
sky.position.set(4,52,-140);scene.add(sky);

// ground catch-all so no sky shows between blocks
const floor=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:0x6e6a63,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.06;floor.receiveShadow=true;scene.add(floor);
// ============ world ============
const world=new THREE.Group();scene.add(world);
const chunks=[];let chunkIndex=0;
let rngStore=0;

function storefront(g,side,x,z0,depth,h=4.4){
  const name=STORES[(rngStore++)%STORES.length];
  const m=new THREE.Mesh(new THREE.PlaneGeometry(depth-.2,h),new THREE.MeshStandardMaterial({map:tex(name),roughness:.7,emissive:0xffffff,emissiveMap:tex(name),emissiveIntensity:.18}));
  m.position.set(x-side*3.02,h/2,z0-depth/2);m.rotation.y=-side*Math.PI/2;m.receiveShadow=true;g.add(m);
  // awning / canopy shadow line
  const lip=box(.5,.12,depth-.4,M(0x1a1a1a));lip.position.set(x-side*3.2,h+.05,z0-depth/2);g.add(lip);
  return name;
}
function building(g,side,x,z0,depth,opts={}){
  const h=opts.h??(14+Math.random()*34);
  const up=UPPERS[Math.floor(Math.random()*UPPERS.length)];
  const t=texNew(up,depth/7,(h-4.6)/7);
  const body=new THREE.Mesh(new THREE.BoxGeometry(6,h-4.6,depth),new THREE.MeshStandardMaterial({map:t,roughness:.9}));
  body.position.set(x,4.6+(h-4.6)/2,z0-depth/2);body.castShadow=true;body.receiveShadow=true;g.add(body);
  const base=box(6,4.6,depth,M(0x8f877b));base.position.set(x,2.3,z0-depth/2);g.add(base);
  if(opts.store!==false)storefront(g,side,x,z0,depth);
  const cornice=box(6.4,.4,depth+.2,M(0x5b554d));cornice.position.set(x,h+.2,z0-depth/2);g.add(cornice);
  if(Math.random()<.35){ // water tower
    const wt=new THREE.Group();const tank=cyl(.9,.8,1.8,M(0x6b4a2b));tank.position.y=2.6;wt.add(tank);const cone=new THREE.Mesh(new THREE.ConeGeometry(1,.7,12),M(0x4a3420));cone.position.y=3.85;wt.add(cone);
    for(let i=0;i<4;i++){const l=box(.1,2,.1,M(0x333));l.position.set(Math.cos(i*1.57)*.6,1,Math.sin(i*1.57)*.6);wt.add(l);}
    wt.position.set(x+(Math.random()-.5)*2,h,z0-depth/2+(Math.random()-.5)*(depth-4));g.add(wt);}
}
function langham(g,z0){
  const x=-7.2,side=-1,depth=CHUNK;
  const base=box(6,22,depth,M(0xd8d0bf));base.position.set(x,11,z0-depth/2);g.add(base);
  const t=texNew('upper_glass',2.5,6);
  const tower=new THREE.Mesh(new THREE.BoxGeometry(5,42,depth-4),new THREE.MeshStandardMaterial({map:t,roughness:.4,metalness:.3}));tower.position.set(x,43,z0-depth/2);g.add(tower);
  for(let f=1;f<11;f++)for(let i=0;i<6;i++){const w=box(.1,1.2,1.5,M(0x2a3545,{metalness:.6,roughness:.2}));w.position.set(x-side*3.01,f*2+.8,z0-2-i*3.6);g.add(w);}
  const canopy=box(2.8,.25,10,M(0x1b1b1b));canopy.position.set(x-side*4.3,4.2,z0-depth/2);g.add(canopy);
  for(let i=0;i<9;i++){const b=new THREE.Mesh(new THREE.SphereGeometry(.09,8,8),new THREE.MeshStandardMaterial({color:0xfff1c0,emissive:0xffd27a,emissiveIntensity:2.5}));b.position.set(x-side*5.6,4.05,z0-depth/2-4.4+i*1.1);g.add(b);}
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(8,1),new THREE.MeshBasicMaterial({map:textTexture('THE LANGHAM',"#1b1b1b","#e8dcc0",1024,128,84,'bold {s}px Georgia,serif')}));
  sign.position.set(x-side*5.7,4.9,z0-depth/2);sign.rotation.y=-side*Math.PI/2;g.add(sign);
  [-5,5].forEach(dz=>{const pole=box(.06,3,.06,M(0x222));pole.position.set(x-side*4.5,7.5,z0-depth/2+dz);pole.rotation.z=side*.6;g.add(pole);
    const flag=new THREE.Mesh(new THREE.PlaneGeometry(2.2,.9),new THREE.MeshBasicMaterial({map:textTexture('LANGHAM',"#5a1d2b","#f3e6c8",512,128,70,'bold {s}px Georgia,serif'),side:THREE.DoubleSide}));
    flag.position.set(x-side*5.9,8.2,z0-depth/2+dz);flag.rotation.y=-side*Math.PI/2;g.add(flag);});
  const doors=box(.1,3.2,3,M(0x2b2b2b,{metalness:.7,roughness:.2}));doors.position.set(x-side*3.0,1.6,z0-depth/2);g.add(doors);
  const mat=new THREE.Mesh(new THREE.PlaneGeometry(2.2,3.4),M(0x5a1d2b));mat.rotation.x=-Math.PI/2;mat.position.set(-1.9,.01,z0-depth/2);g.add(mat);
}
function furniture(g,z0,depth,streetNo){
  // curb-side props at x≈2.45 (just outside lane 3), building-side props at x≈-2.55
  for(let z=z0-3;z>z0-depth+2;z-=5.5+Math.random()*3){
    const r=Math.random();
    if(r<.3){ // tree in pit
      const pit=box(1,.1,1,M(0x3b2a1a));pit.position.set(2.45,.05,z);g.add(pit);
      const trunk=cyl(.07,.1,3.4,M(0x4a3522));trunk.position.set(2.45,1.7,z);g.add(trunk);
      const crown=new THREE.Mesh(new THREE.SphereGeometry(.85+Math.random()*.3,10,8),M(0x3f7a3a));crown.position.set(2.45,4.1,z);crown.scale.y=1.25;crown.castShadow=true;g.add(crown);
      [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]].forEach(([dx,dz])=>{const p=box(.04,.5,.04,M(0x222));p.position.set(2.45+dx,.25,z+dz);g.add(p)});
    } else if(r<.5){ // classic street lamp
      const pole=cyl(.05,.08,5,M(0x2b2f33));pole.position.set(2.5,2.5,z);g.add(pole);
      const arm=box(1.4,.06,.06,M(0x2b2f33));arm.position.set(1.85,5,z);g.add(arm);
      const lamp=box(.5,.3,.3,M(0xfff4d6,{emissive:0xfff0c0,emissiveIntensity:.6}));lamp.position.set(1.2,4.95,z);g.add(lamp);
    } else if(r<.62){ const h=cyl(.14,.16,.7,M(0xd33));h.position.set(2.5,.35,z);g.add(h);const cap=cyl(.1,.14,.15,M(0xd33));cap.position.set(2.5,.75,z);g.add(cap);
    } else if(r<.78){ const can=cyl(.3,.26,.9,M(0x3a5f3a));can.position.set(2.5,.45,z);g.add(can);const rim=cyl(.32,.32,.08,M(0x222));rim.position.set(2.5,.9,z);g.add(rim);
    } else if(r<.9){ const mb=box(.5,1.1,.5,M(0x1e3a8a));mb.position.set(-2.6,.55,z);g.add(mb); // USPS box
    } else { const box2=box(.6,1.3,.5,M(0x8a2be2));box2.position.set(-2.6,.65,z);g.add(box2); const np=new THREE.Mesh(new THREE.PlaneGeometry(.5,.7),new THREE.MeshBasicMaterial({map:textTexture('NY POST',"#fff","#111",256,256,46)}));np.position.set(-2.29,.7,z);np.rotation.y=Math.PI/2;g.add(np);}
  }
}
function intersection(g,z0,streetNo){
  // cross street spanning full width, crosswalk across the sidewalk line, traffic lights, street sign
  const road=groundPlane(60,XGAP,'ground_asphalt',6,0xbbbbbb);road.position.set(0,-.01,z0-XGAP/2);g.add(road);
  const bw=groundPlane(1.6,XGAP,'ground_sidewalk',2.8);bw.position.set(-3.6,0,z0-XGAP/2);g.add(bw);
  for(let i=-2;i<=2;i++){const s=box(.7,.012,XGAP-1.5,M(0xeeeeee));s.position.set(i*1.2,.001,z0-XGAP/2);g.add(s);}
  for(const zz of [z0+.05,z0-XGAP-.05]){const line=box(6,.012,.25,M(0xeeeeee));line.position.set(0,.001,zz);g.add(line);}
  // light pole on the near corner
  const pole=cyl(.07,.09,5.2,M(0x2b2f33));pole.position.set(2.6,2.6,z0+.6);g.add(pole);
  const head=box(.35,1,.35,M(0x1a1a1a));head.position.set(2.6,4.4,z0+.6);g.add(head);
  const red=new THREE.Mesh(new THREE.SphereGeometry(.1,8,8),new THREE.MeshStandardMaterial({color:0xff2222,emissive:0xff2222,emissiveIntensity:1.5}));red.position.set(2.6,4.7,z0+.42);g.add(red);
  const signTex=textTexture(`W ${streetNo}${suffix(streetNo)} ST`,"#1f7a3a","#ffffff",512,128,70);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.4),new THREE.MeshBasicMaterial({map:signTex,side:THREE.DoubleSide}));sign.position.set(2.6,3.4,z0+.6);g.add(sign);
  const av=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.4),new THREE.MeshBasicMaterial({map:textTexture('5 AV',"#1f7a3a","#ffffff",512,128,70),side:THREE.DoubleSide}));av.position.set(2.6,3.0,z0+.6);av.rotation.y=Math.PI/2;g.add(av);
  // DON'T WALK sign facing the player
  const dw=new THREE.Mesh(new THREE.PlaneGeometry(.5,.5),new THREE.MeshBasicMaterial({map:textTexture('✋',"#111","#ff5a36",128,128,80)}));dw.position.set(-2.6,2.4,z0-XGAP-.6);g.add(dw);
  const p2=cyl(.05,.06,2.6,M(0x2b2f33));p2.position.set(-2.6,1.3,z0-XGAP-.6);g.add(p2);
}
const suffix=n=>{const t=n%10,h=n%100;return (t===1&&h!==11)?'st':(t===2&&h!==12)?'nd':(t===3&&h!==13)?'rd':'th'};

function makeChunk(z,first,grace=0){
  const g=new THREE.Group();
  const idx=chunkIndex++;
  const isX=!first&&(idx%BLOCK===1); // intersection at start of this chunk
  const streetNo=START_STREET+Math.floor((idx-1)/BLOCK);
  const zTop=isX?z-XGAP:z, depth=isX?CHUNK-XGAP:CHUNK;
  // ground: sidewalk + road + far sidewalk
  const walk=groundPlane(7.2,depth,'ground_sidewalk',2.8);walk.position.set(-.8,0,zTop-depth/2);g.add(walk);
  const curb=box(.3,.18,depth,M(0xd4d4d4));curb.position.set(2.95,.09,zTop-depth/2);g.add(curb);
  const road=groundPlane(9.2,depth,'ground_asphalt',6,0xbbbbbb);road.position.set(7.7,-.02,zTop-depth/2);g.add(road);
  for(let i=0;i<depth/3;i++){const d=box(.12,.01,1.4,M(0xf2c94c));d.position.set(7.7,0,zTop-i*3-1);g.add(d);}
  const fwalk=groundPlane(3,depth,'ground_sidewalk',2.8);fwalk.position.set(13.4,0,zTop-depth/2);g.add(fwalk);
  const fcurb=box(.3,.18,depth,M(0xd4d4d4));fcurb.position.set(12.0,.09,zTop-depth/2);g.add(fcurb);
  if(isX){intersection(g,z,streetNo);}
  // buildings
  if(first){langham(g,z);}
  else{
    const n=depth>16?2:1;let zz=zTop;const d=depth/n;
    for(let k=0;k<n;k++){building(g,-1,-7.2,zz,d);zz-=d;}
    zz=zTop;for(let k=0;k<n;k++){building(g,1,16.9,zz,d,{store:true});zz-=d;}
    furniture(g,zTop,depth,streetNo);
  }
  world.add(g);
  const c={g,z,zTop,depth,isX,streetNo,obstacles:[],items:[],taxis:[],cross:[],nextCross:1+Math.random()*2};
  if(!first)populate(c,grace);
  chunks.push(c);
}

// ============ pedestrians / obstacles ============
const OB={
  walker:{kind:'full',reason:['Stuck behind a slow walker.','Boxed in by a guy reading his phone.','Two people walking side by side at 1 mph.']},
  oncoming:{kind:'full',reason:['Head-on with a tourist who would not yield.']},
  phone:{kind:'full',reason:['A guy stopped dead to answer a text.','A tourist stopped dead for a selfie.']},
  tourists:{kind:'full',wide:true,reason:['Three-wide tourist family. Impassable.']},
  cart:{kind:'full',reason:['Halal cart line. You waited. You never wait.']},
  newsstand:{kind:'full',reason:['Walked into a newsstand. Literally.']},
  barrier:{kind:'jump',h:.95,reason:['Clipped a construction barrier.']},
  cellar:{kind:'jump',h:.6,reason:['Fell into a sidewalk cellar. Classic.']},
  scaffold:{kind:'duck',reason:['Headfirst into scaffolding.']},
  leash:{kind:'duck',reason:['Tripped on a dog leash. The dog was cute though.']},
};
const SKINS=[0x8d5524,0xc68642,0xe0ac69,0xf1c27d,0x5c3a21,0x3b2a1a,0xd9a37a];
const TOPS=[0x1e3a8a,0x374151,0x7c2d12,0x111827,0xb91c1c,0xf3f4f6,0x0f766e,0xca8a04,0x6d28d9];
function person(g,dx,opts={}){
  const skin=M(SKINS[Math.floor(Math.random()*SKINS.length)]);const topM=M(TOPS[Math.floor(Math.random()*TOPS.length)]);
  const p=new THREE.Group();p.position.x=dx;
  const torso=box(.46,.62,.26,topM);torso.position.y=1.12;p.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.17,12,12),skin);head.position.y=1.63;head.castShadow=true;p.add(head);
  if(Math.random()<.5){const hair=new THREE.Mesh(new THREE.SphereGeometry(.19,12,12,0,Math.PI*2,0,Math.PI/1.8),M([0x1a110a,0x3b2a1a,0x8a6a3a,0x222][Math.floor(Math.random()*4)]));hair.position.y=1.66;p.add(hair);}
  else if(Math.random()<.4){const cap=cyl(.19,.19,.12,M(0x222));cap.position.y=1.76;p.add(cap);const brim=box(.3,.03,.22,M(0x222));brim.position.set(0,1.71,.16);p.add(brim);}
  const legM=M([0x1f2937,0x334155,0x111,0x5b4636][Math.floor(Math.random()*4)]);
  const lL=box(.17,.62,.2,legM);lL.position.set(-.12,.5,0);lL.geometry.translate(0,-.31,0);lL.position.y=.81;p.add(lL);
  const lR=box(.17,.62,.2,legM);lR.geometry.translate(0,-.31,0);lR.position.set(.12,.81,0);p.add(lR);
  const aL=box(.11,.55,.12,topM);aL.geometry.translate(0,-.27,0);aL.position.set(-.3,1.4,0);p.add(aL);
  const aR=box(.11,.55,.12,topM);aR.geometry.translate(0,-.27,0);aR.position.set(.3,1.4,0);p.add(aR);
  if(opts.bag||Math.random()<.35){const bag=box(.26,.3,.1,M([0xf5f5f0,0x111,0x7ac7e8,0xe0b0c0][Math.floor(Math.random()*4)]));bag.position.set(.38,.75,0);p.add(bag);}
  if(opts.phone){aR.rotation.x=-1.9;const ph=box(.08,.14,.02,M(0x111));ph.position.set(.3,1.5,.25);p.add(ph);}
  g.add(p);return {p,lL,lR,aL,aR,phase:Math.random()*6};
}
function makeObstacle(type,lane,z){
  const g=new THREE.Group();g.position.set(LANES[lane],0,z);
  const o={g,type,lane,z,alive:true,kind:OB[type].kind,h:OB[type].h||1.8,reason:OB[type].reason,people:[],vz:0};
  if(type==='walker'){o.people.push(person(g,0,{bag:true}));o.vz=2.2+Math.random()*1.4;}
  if(type==='oncoming'){o.people.push(person(g,0));o.vz=-(2.5+Math.random()*1.5);g.rotation.y=Math.PI;}
  if(type==='phone'){o.people.push(person(g,0,{phone:true}));}
  if(type==='tourists'){o.people.push(person(g,-.55),person(g,0),person(g,.55));const map=box(.6,.4,.02,M(0xfef3c7));map.position.set(0,1.25,.3);g.add(map);}
  if(type==='cart'){const c=box(1.2,1,1.4,M(0xd1d5db,{metalness:.5,roughness:.4}));c.position.y=.8;g.add(c);const um=new THREE.Mesh(new THREE.ConeGeometry(1.15,.5,8),M(0xf59e0b));um.position.y=2.3;g.add(um);const pole=box(.05,1,.05,M(0x444));pole.position.y=1.6;g.add(pole);
    const s=new THREE.Mesh(new THREE.PlaneGeometry(1,.3),new THREE.MeshBasicMaterial({map:textTexture('HALAL',"#f59e0b","#111",256,80,56)}));s.position.set(0,1.1,.71);g.add(s);}
  if(type==='newsstand'){const b=box(1.4,2.1,1.2,M(0x2f6b3a));b.position.y=1.05;g.add(b);const r=box(1.6,.1,1.4,M(0x1f4d28));r.position.y=2.15;g.add(r);
    const s=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.35),new THREE.MeshBasicMaterial({map:textTexture('NEWS · LOTTO',"#ffd400","#111",512,128,64)}));s.position.set(0,1.85,.61);g.add(s);}
  if(type==='barrier'){const b=box(1.3,.5,.2,M(0xf97316));b.position.y=.65;g.add(b);for(let i=0;i<3;i++){const s=box(.25,.5,.22,M(0xffffff));s.position.set(-.45+i*.45,.65,0);g.add(s);}[-.5,.5].forEach(dx=>{const l=box(.08,.9,.08,M(0x333));l.position.set(dx,.45,0);g.add(l)});}
  if(type==='cellar'){const hole=box(1.3,.02,1.6,M(0x050505));hole.position.y=.005;g.add(hole);[-.68,.68].forEach(dx=>{const d=box(.08,1.0,1.6,M(0x6b7280,{metalness:.6}));d.position.set(dx,.5,0);d.rotation.z=dx>0?-.6:.6;g.add(d)});}
  if(type==='scaffold'){const beam=box(1.5,.25,.3,M(0x15803d));beam.position.y=1.08;g.add(beam);[-.7,.7].forEach(dx=>{const p=box(.08,3.2,.08,M(0x166534));p.position.set(dx,1.6,0);g.add(p)});const plank=box(1.5,.08,.5,M(0x92400e));plank.position.y=3.1;g.add(plank);}
  if(type==='leash'){o.people.push(person(g,-1.1));const dog=box(.35,.25,.5,M(0x6b4a2b));dog.position.set(.9,.2,0);g.add(dog);const dh=new THREE.Mesh(new THREE.SphereGeometry(.13,8,8),M(0x6b4a2b));dh.position.set(.9,.4,.25);g.add(dh);
    const line=new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,2,6),M(0xdc2626));line.rotation.z=Math.PI/2;line.position.set(-.1,.9,0);g.add(line);}
  world.add(g);return o;
}
const ITEM={espresso:{pts:10},pizza:{pts:25},heels:{pts:50}};
function makeItem(type,lane,z){
  const g=new THREE.Group();g.position.set(LANES[lane],1.1,z);
  if(type==='espresso'){const cup=cyl(.18,.13,.3,M(0xf8f4ec),16);g.add(cup);const whip=new THREE.Mesh(new THREE.ConeGeometry(.17,.24,16),M(0xffffff,{roughness:.6}));whip.position.y=.26;g.add(whip);const cof=cyl(.17,.17,.02,M(0x3b1f0e),16);cof.position.y=.15;g.add(cof);const sl=cyl(.19,.19,.02,M(0xf8f4ec),16);sl.position.y=-.16;g.add(sl);}
  if(type==='pizza'){const s=new THREE.Shape();s.moveTo(0,.42);s.lineTo(-.3,-.25);s.quadraticCurveTo(0,-.38,.3,-.25);s.lineTo(0,.42);
    const slice=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.05,bevelEnabled:false}),M(0xf6c453));slice.rotation.x=-.6;slice.position.y=-.1;g.add(slice);
    const crust=new THREE.Mesh(new THREE.TorusGeometry(.3,.05,8,16,Math.PI),M(0xc97d3b));crust.rotation.x=-.6;crust.rotation.z=Math.PI;crust.position.set(0,-.35,.03);g.add(crust);
    const tip=new THREE.Mesh(new THREE.ConeGeometry(.17,.42,3),M(0xf6c453));tip.rotation.x=Math.PI/2+.6;tip.position.set(0,-.05,.3);g.add(tip);
    for(let i=0;i<4;i++){const pep=cyl(.06,.06,.02,M(0xb91c1c),10);pep.rotation.x=-.6+Math.PI/2;pep.position.set(-.12+(i%2)*.24,-.2+Math.floor(i/2)*.2,.08);g.add(pep);}}
  if(type==='heels'){[-.22,.22].forEach(dx=>{const sole=box(.16,.05,.5,M(0xdc2626,{roughness:.3}));sole.position.set(dx,0,0);g.add(sole);const upper=box(.16,.2,.22,M(0x111111,{roughness:.25,metalness:.2}));upper.position.set(dx,.12,-.1);g.add(upper);
      const heel=box(.05,.4,.05,M(0x111111));heel.position.set(dx,-.18,-.22);g.add(heel);const back=box(.16,.3,.05,M(0x111111));back.position.set(dx,.15,-.24);g.add(back);});
    const glow=new THREE.PointLight(0xff4d6d,1.5,2.5);g.add(glow);}
  world.add(g);return {g,type,lane,z,alive:true,...ITEM[type]};
}
function makeTaxi(x,z,dir){
  const g=new THREE.Group();const yellow=M(0xfacc15,{roughness:.4,metalness:.2});
  const body=box(1.8,.7,4,yellow);body.position.y=.65;g.add(body);const top=box(1.6,.55,2,yellow);top.position.set(0,1.25,-.2);g.add(top);
  const win=box(1.62,.4,1.9,M(0x111827,{metalness:.6,roughness:.2}));win.position.set(0,1.3,-.2);g.add(win);const light=box(.6,.2,.3,M(0xffffff,{emissive:0xffffaa,emissiveIntensity:.8}));light.position.set(0,1.62,-.2);g.add(light);
  const chk=new THREE.Mesh(new THREE.PlaneGeometry(3.6,.18),new THREE.MeshBasicMaterial({map:textTexture('■ □ ■ □ ■ □ ■ □ ■ □ ■ □ ■ □',"#facc15","#111",1024,48,40)}));chk.position.set(.91,.75,0);chk.rotation.y=Math.PI/2;g.add(chk);
  [[-.9,1.3],[.9,1.3],[-.9,-1.3],[.9,-1.3]].forEach(([wx,wz])=>{const w=cyl(.33,.33,.25,M(0x111));w.rotation.z=Math.PI/2;w.position.set(wx,.33,wz);g.add(w)});
  g.position.set(x,0,z);g.rotation.y=dir>0?0:Math.PI;world.add(g);return {g,speed:dir*(7+Math.random()*6)};
}
let difficulty=0;
function populate(c,grace=0){
  const z0=c.zTop;let z=z0-4-grace;const types=Object.keys(OB);
  while(z>z0-c.depth+2){
    const roll=Math.random();
    if(roll<.74){
      let t=types[Math.floor(Math.random()*types.length)];
      if(difficulty<.6&&(t==='tourists'||t==='oncoming'))t='walker';
      const lane=Math.floor(Math.random()*3);
      if(OB[t].wide){const open=Math.floor(Math.random()*3);for(let l=0;l<3;l++)if(l!==open)c.obstacles.push(makeObstacle(l===(open+1)%3?'tourists':'phone',l,z));}
      else{c.obstacles.push(makeObstacle(t,lane,z));
        if(Math.random()<.22+difficulty*.12){const l2=(lane+1+Math.floor(Math.random()*2))%3;let t2=types[Math.floor(Math.random()*types.length)];if(!OB[t2].wide&&t2!=='oncoming')c.obstacles.push(makeObstacle(t2,l2,z));}}
      if(Math.random()<.7){const il=(lane+1+Math.floor(Math.random()*2))%3;const r=Math.random();const it=r<.62?'espresso':r<.9?'pizza':'heels';for(let k=0;k<(it==='espresso'?3:1);k++)c.items.push(makeItem(it,il,z-2.2-k*1.4));}
    } else {const il=Math.floor(Math.random()*3);for(let k=0;k<4;k++)c.items.push(makeItem('espresso',il,z-k*1.4));}
    z-=6+Math.random()*3-Math.min(difficulty,2.2);
  }
  if(Math.random()<.7)c.taxis.push(makeTaxi(5.6+Math.random()*1.2,z0-Math.random()*c.depth,1));
  if(Math.random()<.5)c.taxis.push(makeTaxi(9+Math.random()*1.5,z0-Math.random()*c.depth,-1));
}

// ============ Chanel ============
const player=new THREE.Group();scene.add(player);
const hair={off:new THREE.Vector3(),vel:new THREE.Vector3(),u:{value:new THREE.Vector3()},neck:{value:0},headXZ:{value:new THREE.Vector2()},rad:{value:0.1}};
let avatar=null,prevVel=new THREE.Vector3(),prevPos=new THREE.Vector3();
let mixer=null,clips={},current=null,rigged=false;
const stand=box(.5,1.7,.3,M(0x111));stand.position.y=.85;player.add(stand); // tiny stand-in while the model streams
function installHairShader(root,bb){
  const H=bb.max.y-bb.min.y,ce=bb.getCenter(new THREE.Vector3());
  hair.neck.value=bb.min.y+H*0.78;hair.headXZ.value.set(ce.x,ce.z);hair.rad.value=H*0.055;
  root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false;const mats=Array.isArray(o.material)?o.material:[o.material];
    mats.forEach(mat=>{mat.roughness=Math.min(mat.roughness??.8,.8);mat.metalness=0;
      mat.onBeforeCompile=sh=>{sh.uniforms.uHair=hair.u;sh.uniforms.uNeck=hair.neck;sh.uniforms.uHeadXZ=hair.headXZ;sh.uniforms.uRad=hair.rad;
        sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uHair;uniform float uNeck;uniform vec2 uHeadXZ;uniform float uRad;')
          .replace('#include <begin_vertex>','#include <begin_vertex>\nfloat hy=smoothstep(uNeck,uNeck+uRad*1.5,position.y);float hr=smoothstep(uRad*1.6,uRad*2.6,length(position.xz-uHeadXZ));float hm=max(hy*hr,hy*smoothstep(uNeck+uRad*4.0,uNeck+uRad*6.0,position.y));transformed+=uHair*hm;');};
      mat.needsUpdate=true;});}});
}
function mountAvatar(m,bb,faceZ){
  const sz=bb.getSize(new THREE.Vector3()),ce=bb.getCenter(new THREE.Vector3());const scale=1.72/sz.y;
  const wrap=new THREE.Group();wrap.add(m);m.position.set(-ce.x,-bb.min.y,-ce.z);wrap.scale.setScalar(scale);wrap.rotation.y=faceZ>0?Math.PI:0;
  if(avatar)player.remove(avatar);player.remove(stand);player.add(wrap);avatar=wrap;
}
// 1) rigged + animated version (Mixamo FBX). Falls back to the static GLB if the files are not there yet.
const ANIMS={run:'run.fbx',jump:'jump.fbx',slide:'slide.fbx',stumble:'stumble.fbx',idle:'idle.fbx'};
function stripRoot(clip){clip.tracks=clip.tracks.filter(t=>!/Hips\.position$/.test(t.name));return clip;}
function play(name,{loop=true,fade=.12,speed=1,clamp=false}={}){
  if(!mixer||!clips[name])return null;const a=clips[name];
  if(current===a&&loop)return a;
  a.reset();a.setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,Infinity);a.clampWhenFinished=clamp;a.timeScale=speed;a.enabled=true;
  if(current&&current!==a){a.crossFadeFrom(current,fade,true);}a.play();current=a;return a;
}
const fbx=new FBXLoader();
fbx.load('assets/anim/'+ANIMS.run,obj=>{
  obj.traverse(o=>{if(o.isSkinnedMesh){let map=o.material.map;if(!map){map=texLoader.load('assets/model/mixamo/PBR_Material.jpeg');map.flipY=false;}map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;o.material=new THREE.MeshStandardMaterial({map,roughness:.75,metalness:0});}});
  const bb=new THREE.Box3().setFromObject(obj);installHairShader(obj,bb);mountAvatar(obj,bb,1);rigged=true;
  mixer=new THREE.AnimationMixer(obj);
  if(obj.animations[0])clips.run=mixer.clipAction(stripRoot(obj.animations[0]));
  Object.entries(ANIMS).forEach(([k,f])=>{if(k==='run')return;fbx.load('assets/anim/'+f,a=>{if(a.animations[0])clips[k]=mixer.clipAction(stripRoot(a.animations[0]));if(k==='idle'&&!state.running)play('idle');},undefined,()=>{});});
  play(state.running?'run':'idle');
  mixer.addEventListener('finished',e=>{if(state.running&&!state.crashing)play('run',{speed:state.speed/9});});
},undefined,()=>{
  // 2) static fallback
  new GLTFLoader().load('assets/model/chanel.glb',g=>{const m=g.scene;const bb=new THREE.Box3().setFromObject(m);installHairShader(m,bb);mountAvatar(m,bb,1);},undefined,e=>console.warn('avatar load failed',e));
});
function updateHair(dt,vel,ph,ducking){
  const dv=vel.clone().sub(prevVel);prevVel.copy(vel);
  const imp=new THREE.Vector3(-dv.x*0.9,-dv.y*0.6,0);imp.y+=Math.sin(ph*2)*0.9*dt*(ducking?0:1);
  hair.vel.addScaledVector(hair.off,-90*dt).addScaledVector(hair.vel,-9*dt).add(imp);hair.off.addScaledVector(hair.vel,dt);
  if(hair.off.length()>.22)hair.off.setLength(.22);
  const H=avatar?(1.72/avatar.scale.x):1;hair.u.value.set(-hair.off.x*H,hair.off.y*H,-hair.off.z*H);
}

// ============ audio (tiny synth, no files) ============
const MUTE=new URLSearchParams(location.search).has('mute');
let AC=null;function audio(){if(MUTE)return null;if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();}if(AC.state==='suspended')AC.resume();return AC;}
function blip(f=880,d=.12,type='sine',vol=.18){try{const a=audio();if(!a)return;const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,a.currentTime);o.frequency.exponentialRampToValueAtTime(f*1.5,a.currentTime+d);g.gain.setValueAtTime(vol,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+d);o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+d);}catch{}}
function thud(){try{const a=audio();if(!a)return;const b=a.createBuffer(1,a.sampleRate*.35,a.sampleRate);const d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2.5);const s=a.createBufferSource();s.buffer=b;const f=a.createBiquadFilter();f.type='lowpass';f.frequency.value=320;const g=a.createGain();g.gain.value=.7;s.connect(f).connect(g).connect(a.destination);s.start();}catch{}}
function step(){try{const a=audio();if(!a)return;const b=a.createBuffer(1,a.sampleRate*.05,a.sampleRate);const d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);const s=a.createBufferSource();s.buffer=b;const f=a.createBiquadFilter();f.type='bandpass';f.frequency.value=1800;const g=a.createGain();g.gain.value=.05;s.connect(f).connect(g).connect(a.destination);s.start();}catch{}}
function honk(){blip(330,.25,'square',.05);setTimeout(()=>blip(330,.3,'square',.05),300);}

// ============ state / input ============
const state={running:false,crashing:0,lane:1,x:0,y:0,vy:0,z:0,speed:9,duck:0,score:0,passed:0,items:0,streets:0,t:0,espresso:0,pizza:0,heels:0,lastStep:0,street:36};
const GRAV=-28,JUMPV=9.6;
const $=id=>document.getElementById(id);
function act(a){
  if(!state.running)return;
  if(a==='left')state.lane=Math.max(0,state.lane-1);
  if(a==='right')state.lane=Math.min(2,state.lane+1);
  if(a==='jump'&&state.y<=0.01&&state.duck<=0){state.vy=JUMPV;}
  if(a==='duck'){if(state.y>0.05)state.vy=-16;state.duck=.7;}
}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(k==='arrowleft'||k==='a')act('left');if(k==='arrowright'||k==='d')act('right');if(k==='arrowup'||k==='w'||k===' ')act('jump');if(k==='arrowdown'||k==='s')act('duck');});
let tx=0,ty=0;addEventListener('touchstart',e=>{const t=e.changedTouches[0];tx=t.clientX;ty=t.clientY;},{passive:true});
addEventListener('touchend',e=>{const t=e.changedTouches[0];const dx=t.clientX-tx,dy=t.clientY-ty;if(Math.hypot(dx,dy)<24)return;if(Math.abs(dx)>Math.abs(dy))act(dx>0?'right':'left');else act(dy<0?'jump':'duck');},{passive:true});
let mx=0,my=0,md=false;addEventListener('mousedown',e=>{md=true;mx=e.clientX;my=e.clientY});
addEventListener('mouseup',e=>{if(!md)return;md=false;const dx=e.clientX-mx,dy=e.clientY-my;if(Math.hypot(dx,dy)<24)return;if(Math.abs(dx)>Math.abs(dy))act(dx>0?'right':'left');else act(dy<0?'jump':'duck');});

function resetWorld(){
  while(world.children.length)world.remove(world.children[0]);
  chunks.length=0;chunkIndex=0;difficulty=0;rngStore=Math.floor(Math.random()*STORES.length);
  Object.assign(state,{running:true,crashing:0,lane:1,x:0,y:0,vy:0,z:0,speed:9,duck:0,score:0,passed:0,items:0,streets:0,t:0,espresso:0,pizza:0,heels:0,lastStep:0,street:36});
  makeChunk(6,true);for(let i=1;i<CHUNKS_AHEAD;i++)makeChunk(6-i*CHUNK,false,i===1?12:0);
  player.position.set(0,0,0);player.rotation.set(0,0,0);if(avatar){avatar.rotation.set(0,0,0);avatar.position.set(0,0,0);}
  hair.off.set(0,0,0);hair.vel.set(0,0,0);prevPos.set(0,0,0);prevVel.set(0,0,0);
  $('hud').classList.remove('hidden');
}
let crashReason='';
function crash(reason){
  if(state.crashing)return;state.crashing=1e-4;crashReason=reason;thud();if(rigged)play('stumble',{loop:false,clamp:true,fade:.05});
  hair.vel.add(new THREE.Vector3(0,2.5,-4));
}
function crossingZ(k){return k<=0?0:6-(4*k-3)*CHUNK-XGAP/2;} // z of the k-th cross street (37th = 1)
function blockProgress(){const n=state.streets;const a=crossingZ(n),b=crossingZ(n+1);return Math.max(0,Math.min(1,(a-state.z)/(a-b)));}
function finish(){
  state.running=false;$('hud').classList.add('hidden');
  const total=Math.floor(state.score);let best=0,bestStreet=0;
  try{best=Math.max(total,+(localStorage.getItem('chanelrun_best')||0));localStorage.setItem('chanelrun_best',best);
      bestStreet=Math.max(state.street,+(localStorage.getItem('chanelrun_beststreet')||0));localStorage.setItem('chanelrun_beststreet',bestStreet);}catch{}
  const next=state.street+1,frac=blockProgress();
  const along=frac>.72?`almost at ${next}${suffix(next)}`:frac>.38?`halfway to ${next}${suffix(next)}`:`just past ${state.street}${suffix(state.street)}`;
  $('overReason').textContent=crashReason;
  $('overStreet').textContent=`W ${state.street}${suffix(state.street)} St`;
  $('overAlong').textContent=`${along} · ${state.streets} block${state.streets===1?'':'s'} up Fifth from the Langham`;
  $('overScore').textContent=total.toLocaleString();
  $('overStats').innerHTML=`${state.passed} people passed &nbsp;·&nbsp; ☕ ${state.espresso} &nbsp; 🍕 ${state.pizza} &nbsp; 👠 ${state.heels}`;
  $('overBest').textContent=`Best: W ${bestStreet}${suffix(bestStreet)} St · ${best.toLocaleString()} pts`;
  $('over').classList.remove('hidden');
}
$('startBtn').onclick=()=>{audio();$('start').classList.add('hidden');resetWorld();};
$('againBtn').onclick=()=>{audio();$('over').classList.add('hidden');resetWorld();};

// ============ loop ============
const clock=new THREE.Clock();let camShake=0;
function tick(){
  requestAnimationFrame(tick);
  const dt=Math.min(clock.getDelta(),.05);
  if(state.running&&!state.crashing){
    state.t+=dt;state.speed=9+Math.min(state.t*.17,9.5);difficulty=Math.min(state.t/40,3);
    state.z-=state.speed*dt;
    const targetX=LANES[state.lane];state.x+=(targetX-state.x)*Math.min(1,dt*14);
    if(state.y>0||state.vy>0){state.vy+=GRAV*dt;state.y+=state.vy*dt;if(state.y<0){state.y=0;state.vy=0;blip(140,.06,'triangle',.08);}}
    if(state.duck>0)state.duck-=dt;
    const ducking=state.duck>0;const ph=state.t*state.speed*1.6;
    if(state.y<=0&&!ducking){const s=Math.floor(ph/Math.PI);if(s!==state.lastStep){state.lastStep=s;step();}}
    player.position.set(state.x,state.y,state.z);player.rotation.z=(targetX-state.x)*-.25;
    if(rigged){
      avatar.rotation.x=-0.06;avatar.position.y=0;avatar.rotation.z=(targetX-state.x)*.15;
      if(ducking&&clips.slide&&current!==clips.slide)play('slide',{loop:false,clamp:true,speed:1.3});
      else if(state.y>0.05&&state.vy>0&&clips.jump&&current!==clips.jump)play('jump',{loop:false,clamp:true,speed:1.15});
      else if(!ducking&&state.y<=0.05&&current!==clips.run&&(!current||!current.isRunning()||current===clips.idle))play('run');
      if(current===clips.run)current.timeScale=0.75+state.speed/14;
      mixer.update(dt);
    } else if(avatar){avatar.rotation.x=ducking?-0.95:-0.14;avatar.position.y=(ducking?-0.38:0)+Math.abs(Math.sin(ph))*.045;avatar.rotation.z=(targetX-state.x)*.15;
      const vel=new THREE.Vector3(state.x,state.y,state.z).sub(prevPos).multiplyScalar(1/Math.max(dt,1e-3));prevPos.set(state.x,state.y,state.z);updateHair(dt,vel,ph,ducking);}
    // recycle / spawn chunks
    while(chunks.length&&chunks[0].z-CHUNK>state.z+10){const c=chunks.shift();world.remove(c.g);[...c.obstacles,...c.items,...c.taxis,...c.cross].forEach(o=>world.remove(o.g));}
    while(chunks.length<CHUNKS_AHEAD){const last=chunks[chunks.length-1];makeChunk(last.z-CHUNK,false);}
    for(const c of chunks){
      // intersections: street counter + cross traffic
      if(c.isX){
        if(!c.counted&&state.z<c.z-XGAP/2){c.counted=true;state.streets++;state.street=c.streetNo;state.score+=5;blip(660,.1,'sine',.1);}
        if(c.z-state.z<70){c.nextCross-=dt;if(c.nextCross<=0){c.nextCross=2.4+Math.random()*2.2-Math.min(difficulty*.3,1);const dir=Math.random()<.5?1:-1;const t=makeTaxi(dir>0?-26:26,c.z-XGAP/2-(dir>0?1.5:-1.5),1);t.g.rotation.y=dir>0?Math.PI/2:-Math.PI/2;t.vx=dir*13;t.cross=true;c.cross.push(t);if(Math.abs(c.z-state.z)<40)honk();}}
        for(const t of c.cross){t.g.position.x+=t.vx*dt;
          if(Math.abs(t.g.position.z-state.z)<1.3&&Math.abs(t.g.position.x-state.x)<2.2&&state.y<1.2)crash('Clipped by a cab running the light.');}
      }
      for(const o of c.obstacles){
        if(!o.alive)continue;
        if(o.vz){o.z-=o.vz*dt;o.g.position.z=o.z;}
        for(const pp of o.people){if(o.vz||o.type==='tourists'){const w=state.t*6+pp.phase;const amp=o.vz?.7:.0;pp.lL.rotation.x=Math.sin(w)*amp;pp.lR.rotation.x=-Math.sin(w)*amp;pp.aL.rotation.x=-Math.sin(w)*amp*.8;pp.aR.rotation.x=Math.sin(w)*amp*.8;}}
        const dz=o.z-state.z;
        if(o.lane===state.lane&&Math.abs(dz)<.6){
          let hit=true;if(o.kind==='jump'&&state.y>o.h)hit=false;if(o.kind==='duck'&&ducking)hit=false;
          if(hit){crash(o.reason[Math.floor(Math.random()*o.reason.length)]);break;}
        }
        if(dz>.7&&!o.passed){o.passed=true;if(o.type!=='barrier'&&o.type!=='cellar'&&o.type!=='scaffold'){state.passed++;state.score+=1;}}
      }
      for(const it of c.items){
        if(!it.alive)continue;it.g.rotation.y+=dt*3;it.g.position.y=1.1+Math.sin(state.t*4+it.z)*.08;
        if(it.lane===state.lane&&Math.abs(it.z-state.z)<.75&&state.y<1.5){it.alive=false;world.remove(it.g);state.items++;state[it.type]++;state.score+=it.pts;blip(it.type==='heels'?1320:it.type==='pizza'?990:880,.12,'sine',.14);}
      }
      for(const t of c.taxis){t.g.position.z+=t.speed*dt;}
    }
    $('score').textContent=Math.floor(state.score).toLocaleString();$('street').textContent=`W ${state.street}${suffix(state.street)}`;
    $('counts').textContent=`☕ ${state.espresso}   🍕 ${state.pizza}   👠 ${state.heels}`;
  } else if(state.crashing){
    // 1.1 s crash beat: she stops short, stumbles, camera swings around to her face
    state.crashing+=dt;const k=Math.min(state.crashing/1.1,1);
    if(rigged){mixer.update(dt);} else if(avatar){avatar.rotation.x=-0.14-Math.sin(k*Math.PI)*.55;avatar.position.y=-k*.12;}
    player.rotation.y=k*.6;camShake=(1-k)*.08;
    const H=avatar?(1.72/avatar.scale.x):1;hair.vel.addScaledVector(hair.off,-90*dt).addScaledVector(hair.vel,-9*dt);hair.off.addScaledVector(hair.vel,dt);hair.u.value.set(-hair.off.x*H,hair.off.y*H,-hair.off.z*H);
    if(state.crashing>1.1){state.crashing=0;finish();if(rigged)play('idle');}
  }
  if(!state.running&&rigged&&mixer)mixer.update(dt);
  // camera
  const crashK=state.crashing?Math.min(state.crashing/1.1,1):0;
  const ang=crashK*2.4;
  const camTarget=new THREE.Vector3(state.x*.5+Math.sin(ang)*5.5,state.y*.3+2.5-crashK*.9,state.z+Math.cos(ang)*5.5);
  camera.position.lerp(camTarget,state.running?.2:.05);
  camera.position.x+=(Math.random()-.5)*camShake;camera.position.y+=(Math.random()-.5)*camShake;
  camera.lookAt(state.x*.5,1.4+crashK*.2,state.z-6+crashK*6);
  sun.position.set(state.x+10,22,state.z+8);sun.target.position.set(state.x,0,state.z-6);
  fill.position.set(state.x+1.5,2.6,state.z+2.2);
  sky.position.z=state.z-140;floor.position.z=state.z-120;
  renderer.render(scene,camera);
}
makeChunk(6,true);for(let i=1;i<CHUNKS_AHEAD;i++)makeChunk(6-i*CHUNK,false,i===1?12:0);
camera.position.set(0,2.5,5.5);
tick();
