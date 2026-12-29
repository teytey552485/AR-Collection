// One-shot gift reveal; all objects are Three.js scene geometry, including photos.
export async function createGift(THREE,display,data){
 const box=new THREE.Group();display.add(box);box.add(data.scene);
 const mixer=new THREE.AnimationMixer(data.scene),clip=data.animations[0],action=clip?mixer.clipAction(clip):null;
 if(action){action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();mixer.update(0);}
 data.scene.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(data.scene),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
 const norm=2.02/size.y;
 data.scene.scale.setScalar(norm);data.scene.position.set(-center.x*norm,-bounds.min.y*norm,-center.z*norm);
 box.updateMatrixWorld(true);
 data.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 const cardGroup=new THREE.Group();display.add(cardGroup);
 const files=['gift-left.webp','gift-center.webp','gift-right.webp'];
 const textures=await Promise.all(files.map(n=>new THREE.TextureLoader().loadAsync('./assets/photos/'+n)));
 const cardW=.68,cardH=1;
 const cards=textures.map((tex,i)=>{
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const group=new THREE.Group();group.name=['left photo','center photo','right photo'][i];
  const frame=new THREE.Mesh(new THREE.BoxGeometry(cardW,cardH,.012),new THREE.MeshBasicMaterial({color:0xfffdf8}));
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(cardW+.018,cardH+.018),new THREE.MeshBasicMaterial({color:0x9b6757,transparent:true,opacity:.17,depthWrite:false}));
  shade.position.set(.012,-.012,-.009);
  const ratio=tex.image.width/tex.image.height;
  const maxW=.592,maxH=.822,ph=Math.min(maxH,maxW/ratio),pw=ph*ratio;
  const photo=new THREE.Mesh(new THREE.PlaneGeometry(pw,ph),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));
  photo.position.set(0,.035,.009);
  group.add(shade,frame,photo);cardGroup.add(group);
  group.visible=false;return group;
 });
 const sparkleCanvas=document.createElement('canvas');sparkleCanvas.width=sparkleCanvas.height=128;
 const ctx=sparkleCanvas.getContext('2d');const g=ctx.createRadialGradient(64,64,1,64,64,60);g.addColorStop(0,'rgba(255,255,241,0.9)');g.addColorStop(.17,'rgba(255,222,123,0.48)');g.addColorStop(1,'rgba(255,205,100,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 ctx.fillStyle='#fffdf5';ctx.beginPath();ctx.moveTo(64,3);ctx.quadraticCurveTo(68,58,126,64);ctx.quadraticCurveTo(68,68,64,125);ctx.quadraticCurveTo(59,69,2,64);ctx.quadraticCurveTo(59,58,64,3);ctx.fill();
 const starTex=new THREE.CanvasTexture(sparkleCanvas);starTex.colorSpace=THREE.SRGBColorSpace;
 const stars=new THREE.Group();display.add(stars);
 const positions=[[-.88,.68],[-.70,.86],[-.38,.81],[.06,.84],[.45,.83],[.82,.68],[-.91,.18],[.92,.24],[-.88,-.26],[.86,-.24],[-.62,-.48],[.62,-.48],[-.32,-.58],[.34,-.55],[-.10,-.43],[.77,.46],[-.77,.48]];
 const sprites=positions.map((p,i)=>{const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:starTex,color:i%3===0?0xffc2d6:0xffedaa,transparent:true,depthWrite:false,depthTest:false,opacity:0}));sprite.renderOrder=70;stars.add(sprite);return sprite;});
 const clamp=x=>Math.max(0,Math.min(1,x));const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
 let elapsed=0,lastPose=-1;
 // A fixed reference view lays out the reveal once in world space.
 // The interactive camera is never used to orient or position photos.
 const layoutCamera=new THREE.PerspectiveCamera(35,1,.01,100);
 const layoutTarget=new THREE.Vector3(0,.93,0);
 const layoutDirection=new THREE.Vector3(.15,1.75,6.6).normalize();
 function referenceView(viewerCamera){
  layoutCamera.aspect=viewerCamera.aspect;layoutCamera.fov=viewerCamera.fov;
  const vertical=2*Math.tan(THREE.MathUtils.degToRad(layoutCamera.fov/2));
  const dist=Math.max(3.15/vertical,2.15/(vertical*layoutCamera.aspect));
  layoutCamera.position.copy(layoutTarget).addScaledVector(layoutDirection,dist);
  layoutCamera.lookAt(layoutTarget);layoutCamera.updateProjectionMatrix();layoutCamera.updateMatrixWorld(true);
  return layoutCamera;
 }
 function pose(t){
  if(!action)return;
  const at=Math.min(t,Math.max(0,clip.duration-.0001));if(at===lastPose)return;lastPose=at;
  // Set the original clip to a precise time (no looping or snap-back).
  action.reset().play();mixer.setTime(at);action.paused=true;mixer.update(0);
 }
 function reset(){
  elapsed=0;lastPose=-1;box.position.set(0,0,0);box.scale.setScalar(1);pose(0);
  cards.forEach(o=>o.visible=false);stars.visible=false;
 }
 function point(camera,x,y,depth){
  const half=depth*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  return camera.localToWorld(new THREE.Vector3(x*half*camera.aspect,y*half,-depth));
 }
 function update(dt,viewerCamera,open){
  if(!open)return;
  elapsed+=dt;const t=elapsed;
  pose(Math.min(clip?.duration||0,t/3));
  const down=ease((t-4.35)/3.2);
  box.position.y=-.56*down;box.scale.setScalar(1-.36*down);
  box.updateMatrixWorld(true);const camera=referenceView(viewerCamera);
  const rise=ease((t-4.65)/3.15),fan=ease((t-7.8)/1.8),fade=ease((t-4.65)/.6);
  const show=t>4.65;const mouth=new THREE.Vector3(0,1.33,.02).applyMatrix4(box.matrix);
  const projected=mouth.clone().project(camera);
  const eye=camera.getWorldPosition(new THREE.Vector3()),camDir=camera.getWorldDirection(new THREE.Vector3());
  const mouthDepth=Math.max(.6,mouth.clone().sub(eye).dot(camDir));
  const finalDepth=Math.max(.65,mouthDepth*.73);
  const baseDepth=THREE.MathUtils.lerp(mouthDepth,finalDepth,rise);
  const float=t>9.6?Math.sin((t-9.6)*1.4)*.027*ease((t-9.6)/1.2):0;
  const maxH=Math.min(1.16,.76*camera.aspect/cardW),spreadX=Math.min(.52,maxH*cardW/camera.aspect*.80);
  cards.forEach((o,i)=>{
   o.visible=show;if(!show)return;
   const side=i===1?0:(i===0?-1:1);
   const x=THREE.MathUtils.lerp(projected.x,0,rise)+side*(.022*(1-fan)+spreadX*fan);
   const y=THREE.MathUtils.lerp(projected.y-.12,.22,rise)-Math.abs(side)*.055*fan+float;
   const depth=baseDepth+(i===1?-.026:.025+Math.abs(side)*.04*fan);
   o.position.copy(point(camera,x,y,depth));
   o.quaternion.copy(camera.quaternion);o.rotateZ(-side*(.035+.13*fan));
   const heightNDC=maxH*(.13+.87*rise)*(i===1?1:1-.12*fan);
   const heightWorld=heightNDC*depth*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
   o.scale.setScalar(Math.max(.0001,heightWorld));
   // The center photo sits slightly forward in the physical fan.
   // Use normal depth testing from every viewing angle.
  });
  stars.visible=t>3.7;const starFade=ease((t-3.7)/2.4);
  sprites.forEach((o,i)=>{
   const [x,y]=positions[i],wave=.5+.5*Math.sin(t*(.95+i%4*.18)+i*1.89),spread=.33+.67*rise;
   const sx=x*spread,sy=THREE.MathUtils.lerp(projected.y,y,rise)+.028*Math.sin(t*.8+i);
   o.position.copy(point(camera,sx,sy,Math.max(.6,baseDepth-.15)));
   const scale=baseDepth*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*(.045+.037*wave);
   o.scale.setScalar(scale);o.material.opacity=starFade*(.15+.85*wave);
  });
 }
 reset();return {reset,update,box,cards,stars,clip};
}
