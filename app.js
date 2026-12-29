import {createGift} from './gift.js';
import {createHorror} from './horror.js?v=ar2';
import {supportsQuickLook,openQuickLook} from './quick-look.js?v=ar2';
const $=id=>document.getElementById(id);
const models=[{id:'pawtisserie',name:'Meow Sweets',description:'ร้านขนมของเจ้าแมว',image:'./assets/images/pawtisserie.jpg',file:'./assets/models/pawtisserie.glb',audio:'./assets/audio/pawtisserie.mp3'},{id:'penguin-island',name:'Penguin Island',description:'สามแพนกวินนักเต้นบนเกาะโจรสลัด',image:'./assets/images/island.jpg',file:'./assets/models/island.glb',audio:'./assets/audio/island.mp3'},{id:'cat-sofa',name:'Cat Sleep on Sofa',description:'เจ้าแมวนอนหลับบนโซฟา',image:'./assets/images/cat-sofa.jpg',file:'./assets/models/cat-sofa.glb',audio:'./assets/audio/cat-sofa.mp3',song:'ตายทั้งเป็น'},{id:'gift',name:'Surprise Gift',description:'กล่องของขวัญแห่งความทรงจำ',image:'./assets/images/gift.jpg',file:'./assets/models/gift.glb',audio:'./assets/audio/gift.mp3',button:'เปิดกล่องของขวัญ'},{id:'haunting-hallway',name:'Haunting Hallway',description:'ทางเดินหลอน',image:'./assets/images/hallway.jpg',file:'./assets/models/hallway.glb',button:'เริ่มสำรวจ'}];
for(const item of models){
 const card=document.createElement('button');card.className='collection-card';card.innerHTML='<img class="thumbnail" alt="" src="'+item.image+'"><span class="card-bottom"><span><strong>'+item.name+'</strong><small>'+item.description+'</small></span><span class="arrow">›</span></span>';card.onclick=()=>{location.hash=item.id};$('collection').append(card);
}
let THREE,GLTFLoader,OrbitControls,renderer,scene,camera,controls,display,mixer,action,clip,model,stream,active=null,expanded=false,playing=false,loadID=0,photoURL=null,frame=0,clock=0,loaded=false;
let anchor,reticle,xrSession=null,hitSource=null,hit=null,worldAnchor=null,placed=false,xrStarting=false,placementToken=0,floorRef=false,arDelay=0;
let tracks=[],turntableTime=0,giftFX=null,horrorFX=null,ambientLight,mainLight;
const audio=new Audio();audio.preload='none';audio.loop=false;audio.volume=.72;
function status(str){$('status').textContent=str;}
function setPlayUI(){for(const x of ['play','expanded-play']){$(x).textContent=active?.button?(playing?'■ หยุด / เล่นใหม่':'✦ '+active.button):active?.song?(playing?'■ หยุดเพลง':'▶ '+active.song):(playing?'■ หยุดอนิเมชั่น':'▶ เล่นอนิเมชั่น');$(x).disabled=!loaded||!!xrSession;}$('camera').disabled=!loaded;}
function stop(){if(active?.id==='haunting-hallway')horrorFX?.reset();if(active?.id==='gift')giftFX?.reset();if(active?.id==='cat-sofa'&&display)display.rotation.y=0;turntableTime=0;playing=false;audio.pause();audio.currentTime=0;for(const t of tracks){for(const a of t.actions){a.reset().play();a.paused=true;}t.mixer.update(0);}setPlayUI();}
function closeCamera(){stream?.getTracks().forEach(t=>t.stop());stream=null;$('video').srcObject=null;$('viewer').classList.remove('camera');$('mode').textContent='3D';$('camera').innerHTML='เปิดกล้อง AR';$('expanded-camera').textContent='AR';}
async function legacyCamera(){
 if(stream){closeCamera();status('เปิดกล้องเพื่อชมโมเดลในสถานที่จริง');return;}
 if(!navigator.mediaDevices?.getUserMedia){status('เปิดผ่าน HTTPS หรือ localhost เพื่อใช้งานกล้อง');return;}
 try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});$('video').srcObject=stream;await $('video').play();$('viewer').classList.add('camera');$('mode').textContent='AR';$('camera').textContent='ปิดกล้อง AR';$('expanded-camera').textContent='ปิด AR';status('โหมดกล้อง AR · หมุนและซูมโมเดลได้');}catch(e){closeCamera();status('เปิดกล้องไม่ได้ กรุณาอนุญาตกล้องในเบราว์เซอร์');}
}
function arStatus(text){status(text);$('ar-instruction').textContent=text;}
function resetARPlacement(){
 placementToken++;worldAnchor?.delete?.();worldAnchor=null;placed=false;hit=null;arDelay=0;stop();if(anchor)anchor.visible=false;if(reticle)reticle.visible=false;
 arStatus('ขยับโทรศัพท์ช้า ๆ และเล็งพื้นเพื่อสแกน');
}
function placeAR(){
 if(!xrSession||placed||!hit||!loaded)return;
 const token=++placementToken,session=xrSession,currentHit=hit;
 anchor.position.setFromMatrixPosition(reticle.matrix);const dir=renderer.xr.getCamera().getWorldPosition(new THREE.Vector3()).sub(anchor.position);anchor.rotation.set(0,Math.atan2(dir.x,dir.z)+(active.id==='pawtisserie'?Math.PI:0),0);
 const scale={'pawtisserie':.40,'penguin-island':.24,'cat-sofa':.49,'gift':.35,'haunting-hallway':.105}[active.id]||.4;if(active.id==='haunting-hallway')horrorFX?.setAR(true);
 anchor.scale.setScalar(scale);anchor.visible=true;placed=true;reticle.visible=false;arDelay=.25;
 if(currentHit.createAnchor)Promise.resolve(currentHit.createAnchor()).then(a=>{if(xrSession===session&&placed&&token===placementToken)worldAnchor=a;else a.delete?.();}).catch(()=>{});
 arStatus('วางแล้ว · เล่นอนิเมชันอัตโนมัติ · เดินดูได้รอบด้าน');
 // Start inside the placement gesture for browser audio permissions.
 play();
}
function updateAR(f){
 if(!f||!xrSession||!hitSource)return;const ref=renderer.xr.getReferenceSpace();if(!ref)return;
 if(placed){if(worldAnchor){const pose=f.getPose(worldAnchor.anchorSpace,ref);if(pose)anchor.position.setFromMatrixPosition(new THREE.Matrix4().fromArray(pose.transform.matrix));}return;}
 hit=null;reticle.visible=false;
 for(const h of f.getHitTestResults(hitSource)){const p=h.getPose(ref),m=p?.transform.matrix;if(!m||m[5]<.88)continue;hit=h;reticle.matrix.fromArray(m);reticle.visible=true;break;}
 $('ar-instruction').textContent=hit?'พบพื้นแล้ว · แตะเพื่อวางโมเดล':'กำลังสแกนพื้น · ขยับกล้องช้า ๆ';
}
function finishAR(){
 horrorFX?.setAR(false);
 placementToken++;worldAnchor?.delete?.();worldAnchor=null;hitSource?.cancel?.();hitSource=null;hit=null;placed=false;xrSession=null;arDelay=0;
 if(reticle)reticle.visible=false;if(anchor){anchor.visible=true;anchor.position.set(0,0,0);anchor.rotation.set(0,0,0);anchor.scale.setScalar(1);}
 document.body.classList.remove('world-ar');$('ar-overlay').hidden=true;$('mode').textContent='3D';$('camera').textContent='เปิดกล้อง AR';$('expanded-camera').textContent='AR';
 stop();if(renderer){controls.enabled=active?.id!=='haunting-hallway';resize();resetView();}status('เปิดกล้อง AR เพื่อสแกนพื้นจริง');
}
async function enterWorldAR(){
 if(xrStarting)return;xrStarting=true;stop();closeCamera();if(expanded)setExpanded(false);
 try{
 const session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test','dom-overlay'],domOverlay:{root:document.body},optionalFeatures:['local-floor','anchors']});
 xrSession=session;session.addEventListener('end',finishAR,{once:true});floorRef=false;try{await session.requestReferenceSpace('local-floor');floorRef=true;}catch{}
 renderer.xr.setReferenceSpaceType(floorRef?'local-floor':'local');await renderer.xr.setSession(session);controls.enabled=false;
 if(!reticle){reticle=new THREE.Mesh(new THREE.RingGeometry(.095,.12,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xe9a6bc,side:THREE.DoubleSide,depthTest:false}));reticle.matrixAutoUpdate=false;reticle.renderOrder=100;scene.add(reticle);}
 document.body.classList.add('world-ar');$('ar-overlay').hidden=false;$('mode').textContent='AR';$('camera').textContent='ออกจาก AR';resetARPlacement();const ref=await session.requestReferenceSpace('viewer');hitSource=await session.requestHitTestSource({space:ref});session.addEventListener('select',placeAR);
 }catch(e){if(xrSession)await xrSession.end().catch(()=>{});finishAR();status('ไม่สามารถเปิดระบบสแกนพื้นบนเครื่องนี้ได้');}
 finally{xrStarting=false;}
}
async function toggleCamera(){
 if(!loaded)return;
 if(xrSession){await xrSession.end();return;}
 if(stream){closeCamera();return;}
 if(active.id==='haunting-hallway'&&!confirm('ฉากนี้มีท่ากระโจนและเอฟเฟกต์สยองขวัญอัตโนมัติ ต้องการเปิด AR หรือไม่?'))return;
 if(supportsQuickLook()){stop();closeCamera();status('กำลังเปิด AR · ขยับ iPhone เพื่อสแกนพื้น');openQuickLook(active.id);return;}
 if(navigator.xr?.requestSession){await enterWorldAR();return;}
 status('อุปกรณ์นี้ไม่รองรับ AR สแกนพื้นจริง');
}
async function init(){
 if(renderer)return;
 [THREE,{GLTFLoader},{OrbitControls}]=await Promise.all([import('three'),import('three/addons/loaders/GLTFLoader.js'),import('three/addons/controls/OrbitControls.js')]);
 scene=new THREE.Scene();anchor=new THREE.Group();scene.add(anchor);camera=new THREE.PerspectiveCamera(35,1,.01,100);
 renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));renderer.setClearColor(0,0);renderer.xr.enabled=true;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;$('canvas').append(renderer.domElement);
 ambientLight=new THREE.HemisphereLight(0xfffaf3,0xe6adbc,1.15);scene.add(ambientLight);const light=mainLight=new THREE.DirectionalLight(0xfff6e8,1.45);light.position.set(3,6,5);light.castShadow=true;light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:20});light.shadow.bias=-.0005;scene.add(light);
 controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.minDistance=2.0;controls.maxDistance=20;controls.maxPolarAngle=Math.PI*.49;controls.enablePan=true;
 new ResizeObserver(()=>{if(!$('detail').hidden){resize();}}).observe($('viewer'));window.addEventListener('resize',resize);
 renderer.setAnimationLoop((now,frame)=>{if($('detail').hidden)return;const dt=Math.min(.1,Math.max(0,(now-clock)/1000));clock=now;updateAR(frame);if(xrSession&&placed&&!playing){arDelay-=dt;if(arDelay<=0){play();arDelay=1;}}if(playing&&(!xrSession||placed)){for(const t of tracks)t.mixer.update(dt);if(active?.id==='cat-sofa'&&display){turntableTime+=dt;display.rotation.y=Math.sin(turntableTime*Math.PI*2/10)*THREE.MathUtils.degToRad(28);}}if(!xrSession&&active?.id!=='haunting-hallway')controls.update();else if(active?.id==='haunting-hallway'&&playing&&(!xrSession||placed))horrorFX?.update(dt,camera,!!xrSession);if(active?.id==='gift'&&playing&&(!xrSession||placed))giftFX?.update(dt,camera,true,controls.getDistance());renderer.render(scene,camera);});
}
function resize(){if(!renderer||renderer.xr.isPresenting)return;const v=$('viewer');if(v.clientWidth&&v.clientHeight){renderer.setSize(v.clientWidth,v.clientHeight,false);camera.aspect=v.clientWidth/v.clientHeight;camera.fov=active?.id==='haunting-hallway'?Math.min(96,Math.max(37,THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(68/2))/camera.aspect)))):35;camera.updateProjectionMatrix();}}
function box(w,h,d,color,x,y,z){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color}));o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=true;return o;}
function roomFor(b){
 const size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3()),w=size.x+.90,d=size.z+.90,h=Math.max(size.y+.20,2.25),base=.19,pink=0xf0abbf,cream=0xfff8ec;
 const g=new THREE.Group();g.position.set(center.x,b.min.y,center.z);
 g.add(box(w+.07,base,d+.07,0xd98da7,0,-base/2,0));
 const tileW=w/6,tileD=d/6;
 for(let i=0;i<6;i++)for(let j=0;j<6;j++){const tile=box(tileW-.007,.045,tileD-.007,(i+j)%2===0?0xfffcf6:0xf2b1c6,-w/2+tileW*(i+.5),-.022,-d/2+tileD*(j+.5));tile.castShadow=false;g.add(tile);}
 // Open-front, two-wall mini shop, with cream trim and pale pink wall panels.
 g.add(box(w+.07,h,.10,0xf4c2d0,0,h/2,d/2+.04));
 g.add(box(.10,h,d+.07,0xefb5c8,-w/2-.04,h/2,0));
 for(let i=0;i<6;i++){const x=-w/2+(i+.5)*w/6;g.add(box(w/6*.48,h-.18,.009,0xf9d5df,x,h/2,d/2-.014));}
 for(let i=0;i<5;i++){const z=-d/2+(i+.5)*d/5;g.add(box(.009,h-.18,d/5*.48,0xf6cbd7,-w/2+.014,h/2,z));}
 for(const y of [.09,h-.055]){g.add(box(w+.08,.09,.14,cream,0,y,d/2+.02));g.add(box(.14,.09,d+.08,cream,-w/2-.02,y,0));}
 return g;
}
function dispose(o){const textures=new Set();o.traverse(n=>{if(n.isLight)n.shadow?.map?.dispose();if(n.isMesh||n.isSprite){n.geometry?.dispose();for(const m of Array.isArray(n.material)?n.material:[n.material]){for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose();}}});for(const t of textures)t.dispose();}
function resetView(){
 if(!display||xrSession)return;resize();if(active?.id==='haunting-hallway'){horrorFX?.cameraView(camera);return;}
 if(active?.id==='gift'){
  const vertical=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),width=vertical*camera.aspect;
  const dist=Math.max(3.15/vertical,2.15/width);
  controls.target.set(0,.93,0);camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(.15,1.75,6.6).normalize(),dist);controls.update();return;
 }
 if(active?.id==='cat-sofa'){
  const vertical=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),width=vertical*camera.aspect;
  const dist=Math.max(2.15/vertical,2.85/width);
  controls.target.set(0,.60,0);camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(-1.65,2.30,5).normalize(),dist);controls.update();return;
 }
 if(active?.id==='penguin-island'){
  const vertical=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),width=vertical*camera.aspect;
  const dist=Math.max(2.65/vertical,4.65/width);
  controls.target.set(0,.80,0);camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(.15,2.45,6.6).normalize(),dist);controls.update();return;
 }
 const b=new THREE.Box3().setFromObject(display),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());const dir=new THREE.Vector3(5.1,3.2,-7.4).normalize();const vertical=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),width=vertical*camera.aspect;
 const dist=Math.max(size.y/vertical,(Math.hypot(size.x,size.z)*.85)/width)*1.20+size.z*.28;
 controls.target.copy(center).add(new THREE.Vector3(0,-.02,0));camera.position.copy(controls.target).addScaledVector(dir,dist);controls.update();
}
function registerAnimation(data){
 const mx=new THREE.AnimationMixer(data.scene),actions=data.animations.map(c=>mx.clipAction(c));
 for(const a of actions){a.play();a.paused=true;}mx.update(0);tracks.push({mixer:mx,actions});
 return {mixer:mx,actions};
}
async function buildIsland(item,id){
 const loader=new GLTFLoader();
 const names=['private','kowalski','rico'];
 const [island,...penguins]=await Promise.all([loader.loadAsync(item.file),...names.map(n=>loader.loadAsync('./assets/models/'+n+'.glb'))]);
 if(id!==loadID)return false;
 model=island.scene;display.add(model);registerAnimation(island);
 // Authored pose bounds and sand elevations, measured from the actual meshes.
 const placements=[
 {x:.02,y:-.78,z:.6207492948,scale:149.4005617,min:[-.00140722748,-.00222129398,-.00000755437],max:[.00152346282,.00139352051,.00394156063]},
 {x:-.88,y:-.91,z:.4845893979,scale:126.1413848,min:[-.00143144443,-.00298903207,-.00000840378],max:[.00162410038,.00159510330,.00530309649]},
 {x:.87,y:-.83,z:.5031746626,scale:140.4854346,min:[-.00142014236,-.00291244127,-.00000807881],max:[.00159867050,.00142053142,.00454755360]}];
 penguins.forEach((p,i)=>{
  const v=placements[i],g=new THREE.Group();g.name=names[i]+' placement';g.scale.setScalar(v.scale);
  g.position.set(v.x-(v.min[0]+v.max[0])*v.scale/2,v.z-v.min[2]*v.scale,-v.y+(v.min[1]+v.max[1])*v.scale/2);
  display.add(g);g.add(p.scene);registerAnimation(p);
 });
 // Warm lantern and green skull glow as in the source scene.
 const lantern=new THREE.PointLight(0xffb34d,1.1,1.1,2);lantern.position.set(.89,.84,.10);display.add(lantern);
 const skull=new THREE.PointLight(0x7dff46,.6,.75,2);skull.position.set(-.20,.71,-.17);display.add(skull);
 display.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.isSkinnedMesh)o.frustumCulled=false;}});
 return true;
}
async function open(item){
 const id=++loadID;stop();closeCamera();active=item;loaded=false;setPlayUI();$('home').hidden=true;$('detail').hidden=false;$('title').textContent=item.name;$('subtitle').textContent=item.description;$('loading').hidden=false;$('loading').innerHTML='<span class="spinner"></span>กำลังโหลดโมเดล…';$('viewer').classList.toggle('horror',item.id==='haunting-hallway');
 try{await init();resize();if(display){anchor.remove(display);dispose(display);}display=new THREE.Group();anchor.add(display);tracks=[];giftFX=null;horrorFX=null;const isHorror=item.id==='haunting-hallway';controls.enabled=!isHorror;ambientLight.intensity=isHorror?0:1.15;mainLight.intensity=isHorror?0:1.45;if(isHorror){const loader=new GLTFLoader();const [hall,hound]=await Promise.all([loader.loadAsync(item.file),loader.loadAsync('./assets/models/hound.glb')]);if(id!==loadID)return;horrorFX=await createHorror(THREE,display,hall,hound,()=>{playing=false;setPlayUI();if(xrSession){arDelay=2;arStatus('จบแล้ว · จะเล่นใหม่อัตโนมัติ');}else status('จบแล้ว · กดเริ่มสำรวจเพื่อเล่นใหม่');});}else if(item.id==='gift'){const data=await new GLTFLoader().loadAsync(item.file);if(id!==loadID)return;const fx=await createGift(THREE,display,data);if(id!==loadID)return;giftFX=fx;}else if(item.id==='penguin-island'){if(!await buildIsland(item,id))return;}else if(item.id==='cat-sofa'){
  const data=await new GLTFLoader().loadAsync(item.file);if(id!==loadID)return;
  model=data.scene;display.add(model);
  // Preserve sleeping pose shown in the reference, and rotate the whole diorama rather than the rig.
  if(data.animations.length){const poseMixer=new THREE.AnimationMixer(model),pose=poseMixer.clipAction(data.animations[0]);pose.play();poseMixer.setTime(Math.min(6.87,data.animations[0].duration));pose.paused=true;poseMixer.update(0);}
  model.traverse(o=>{if(o.isMesh){o.castShadow=!o.material?.transparent;o.receiveShadow=true;if(o.isSkinnedMesh)o.frustumCulled=false;}});
 }else{const data=await new GLTFLoader().loadAsync(item.file);if(id!==loadID)return;
  model=data.scene;display.add(model);
  // Convert baked illustration textures to unlit materials; preserve alpha and inverted outlines.
  model.traverse(o=>{if(!o.isMesh)return;o.castShadow=!(Array.isArray(o.material)?o.material:[o.material]).some(m=>m.transparent);o.receiveShadow=true;let mats=Array.isArray(o.material)?o.material:[o.material];mats=mats.map(m=>{const q=new THREE.MeshBasicMaterial({map:m.map,color:m.color,side:m.side,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,depthWrite:!m.transparent});q.name=m.name;m.dispose();return q;});o.material=Array.isArray(o.material)?mats:mats[0];});
  const t=registerAnimation(data);mixer=t.mixer;clip=data.animations[0];action=t.actions[0];
  const raw=new THREE.Box3().setFromObject(model),s=raw.getSize(new THREE.Vector3());model.scale.setScalar(2.65/Math.max(s.x,s.z));model.updateMatrixWorld(true);const norm=new THREE.Box3().setFromObject(model),c=norm.getCenter(new THREE.Vector3());model.position.set(-c.x,-norm.min.y,-c.z);model.updateMatrixWorld(true);
  const room=roomFor(new THREE.Box3().setFromObject(model));display.add(room);display.updateMatrixWorld(true);
  const animated=model.getObjectByName('group10');if(animated){animated.attach(room);} // keep the room and shop together during the original turntable clip
  }
  if(item.audio)audio.src=item.audio;else audio.removeAttribute('src');loaded=true;$('loading').hidden=true;setPlayUI();resetView();status(item.id==='haunting-hallway'?'มีเสียงกรี๊ดและไฟกะพริบ · ลดเสียงก่อนเริ่ม':'เปิดกล้องเพื่อชมโมเดลในสถานที่จริง');
 }catch(e){console.error(e);if(id!==loadID)return;$('loading').textContent='โหลดโมเดลไม่สำเร็จ กรุณารีเฟรชแล้วลองใหม่';status(e.message);}
}
function play(){if(!loaded)return;if(playing){stop();return;}playing=true;if(active?.id==='haunting-hallway'){horrorFX.start();setPlayUI();status('กำลังสำรวจทางเดิน…');return;}turntableTime=0;if(active?.id==='gift')giftFX?.reset();for(const t of tracks){for(const a of t.actions){a.reset().play();a.paused=false;}t.mixer.update(0);}audio.currentTime=0;audio.play().catch(()=>status('เพลงเล่นไม่ได้ กรุณากดหยุดแล้วลองอีกครั้ง'));setPlayUI();}
audio.addEventListener('ended',()=>{if(!xrSession)stop();else if(active?.id!=='haunting-hallway'){audio.currentTime=0;audio.play().catch(()=>{});}});
function setExpanded(on){expanded=on;document.body.classList.toggle('expanded',on);$('expanded-controls').hidden=!on;$('expand').ariaLabel=on?'ปิดเต็มจอ':'ขยายเต็มจอ';resize();resetView();}
function back(){if(xrSession)xrSession.end().catch(()=>{});loadID++;stop();closeCamera();if(expanded)setExpanded(false);$('detail').hidden=true;$('home').hidden=false;active=null;loaded=false;}
function route(){const id=location.hash.slice(1),item=models.find(x=>x.id===id);if(item){if(active?.id!==item.id)open(item);}else back();}
$('back').onclick=()=>location.hash='collection';$('reset').onclick=resetView;$('expand').onclick=()=>setExpanded(!expanded);$('close-expanded').onclick=()=>setExpanded(false);
$('play').onclick=$('expanded-play').onclick=play;$('camera').onclick=$('expanded-camera').onclick=toggleCamera;
$('ar-exit').onclick=()=>xrSession?.end();$('ar-bigger').onclick=()=>{if(placed)anchor.scale.multiplyScalar(1.2);};$('ar-smaller').onclick=()=>{if(placed)anchor.scale.multiplyScalar(1/1.2);};$('ar-rescan').onclick=resetARPlacement;document.body.addEventListener('beforexrselect',ev=>{if(ev.target?.closest('button'))ev.preventDefault();});
$('credits').onclick=()=>$('credit-dialog').showModal();document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('photo').onclick=()=>{if(!loaded)return;renderer.render(scene,camera);const src=renderer.domElement,c=document.createElement('canvas');c.width=src.width;c.height=src.height;const ctx=c.getContext('2d');ctx.fillStyle=active?.id==='haunting-hallway'?'#030304':'#f5f1ce';ctx.fillRect(0,0,c.width,c.height);if(stream&&$('video').readyState>=2){const v=$('video'),s=Math.max(c.width/v.videoWidth,c.height/v.videoHeight),w=v.videoWidth*s,h=v.videoHeight*s;ctx.drawImage(v,(c.width-w)/2,(c.height-h)/2,w,h);}ctx.drawImage(src,0,0);c.toBlob(blob=>{if(!blob)return;if(photoURL)URL.revokeObjectURL(photoURL);photoURL=URL.createObjectURL(blob);$('photo-preview').src=photoURL;$('download').href=photoURL;$('photo-dialog').showModal();},'image/png');};
window.addEventListener('hashchange',route);document.addEventListener('visibilitychange',()=>{if(document.hidden&&!xrSession){stop();closeCamera();}});window.addEventListener('pagehide',()=>{audio.pause();closeCamera();});
if(location.hostname==='localhost'||location.hostname==='127.0.0.1'){window.diag=()=>({loaded,playing,time:action?.time,clips:tracks.map(t=>t.actions.map(a=>({name:a.getClip().name,time:a.time,duration:a.getClip().duration}))),horrorPhase:horrorFX?.phase(),horrorTime:horrorFX?.elapsed(),sound:audio.currentTime,draws:renderer?.info.render.calls});window.qa={camera:()=>camera,controls:()=>controls,scene:()=>scene,display:()=>display,render:()=>renderer.render(scene,camera)};}
route();
