// Haunting Hallway: original FBX camera layout and the two original hound clips.
export async function createHorror(T,root,hall,hound,onEnd){
 const room=hall.scene;room.scale.setScalar(.25);root.add(room);
 const dog=new T.Group();dog.add(hound.scene);root.add(dog);dog.scale.setScalar(1.65);
 const origin=new T.Vector3(.05,0,1.10),eye=new T.Vector3(.20,1.39858,9.375);
 const forward=new T.Vector3(-.105,0,-.9945).normalize(),aim=eye.clone().addScaledVector(forward,20);
 dog.rotation.y=Math.atan2(eye.x-origin.x,eye.z-origin.z);
 const mix=new T.AnimationMixer(hound.scene),tilt=hound.animations.find(c=>c.name==='head_tilt'),attack=hound.animations.find(c=>c.name==='attack');
 if(!tilt||!attack)throw Error('ไม่พบคลิป head_tilt หรือ attack');
 const head=hound.scene.getObjectByName('head_46');
 let action,phase='',elapsed=0,running=false,ctx=null,buffers=[],sources=[],fallback=[];
 const arOrigin=new T.Vector3(0,0,-3.6),arEnd=new T.Vector3(0,0,6.0);
 const cutaway=[],hidden=new Set(['Cube003','Cube005','Cube007','Cube014','Cube015','Plane001','Plane004','Plane006','Plane007','Sphere005','Sphere006','Torus001']),lower=new Set(['Cube001','Cube011','Cube012','Cube013','Plane010','Plane011','Plane012','Plane013','Plane014']);
 room.traverse(o=>{const n=o.name.replace(/[^a-zA-Z0-9]/g,'');if(hidden.has(n)||lower.has(n))cutaway.push({o,hide:hidden.has(n),scale:o.scale.clone(),pos:o.position.clone(),visible:o.visible});});
 let arScene=false;
 function setAR(on){arScene=on;room.scale.setScalar(.25);if(on)room.scale.set(.44,.33,.25);dog.scale.setScalar(on?3.3:1.65);dog.rotation.y=on?0:Math.atan2(eye.x-origin.x,eye.z-origin.z);for(const q of cutaway){q.o.visible=on&&q.hide?false:q.visible;q.o.scale.copy(q.scale);q.o.position.copy(q.pos);if(on&&!q.hide){q.o.scale.y*=.43;q.o.position.y*=.43;}}dog.position.copy(on?arOrigin:origin);}

 const main=new T.SpotLight(0xf5f0e8,48,9,.70,.65,2);main.position.set(0,2.79,2.38);main.target.position.set(0,0,2.38);root.add(main,main.target);main.castShadow=true;main.shadow.mapSize.set(512,512);main.shadow.bias=-.0008;
 const spill=new T.PointLight(0xe2d9d0,7,7,2);spill.position.set(0,2.78,2.38);root.add(spill);
 const near=new T.PointLight(0xaaa0a0,1.8,6,2);near.position.set(0,2.65,6.13);root.add(near);
 const red=new T.PointLight(0xff170a,11,6.5,2);red.position.set(0,2.48,-9.72);root.add(red);
 const redFill=new T.PointLight(0xe32812,2.3,5,2);redFill.position.set(0,2.1,-6.4);root.add(redFill);
 const fill=new T.PointLight(0xf0dedd,0,5,2);fill.position.copy(eye).addScaledVector(forward,-.3);root.add(fill);
 const ambient=new T.AmbientLight(0x85818b,.035);root.add(ambient);
 const lamps=[];
 room.traverse(o=>{if(!o.isMesh)return;o.receiveShadow=true;o.castShadow=!o.material.transparent; if(/Sphere00[1-6]/.test(o.name)){o.material=o.material.clone();const l=o.name==='Sphere001'?'red':o.name==='Sphere004'?'main':'off';o.material.emissive.set(l==='red'?0xff1408:l==='main'?0xfff4dc:0x000000);o.material.emissiveIntensity=0;lamps.push([o.material,l]);o.castShadow=false;}});
 dog.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.emissiveIntensity!==undefined)m.emissiveIntensity=0;}}});
 function lights(w=1,r=1,close=0){main.intensity=48*w;spill.intensity=9*w;near.intensity=1.8*w;red.intensity=11*r;redFill.intensity=2.3*r;ambient.intensity=.035*Math.max(w,r);fill.intensity=close;for(const [m,l] of lamps)m.emissiveIntensity=l==='main'?1.15*w:l==='red'?1.6*r:0;}
 function pose(clip,t=0){if(action?.getClip()!==clip){mix.stopAllAction();action=mix.clipAction(clip);action.reset().setLoop(T.LoopOnce,1).play();action.clampWhenFinished=true;}action.paused=false;action.time=Math.min(t,clip.duration-.001);mix.update(0);action.paused=true;dog.updateMatrixWorld(true);}
 const urls=['./assets/audio/hound-laugh.mp3','./assets/audio/hound-scream.mp3'];
 const downloads=urls.map(u=>fetch(u).then(r=>{if(!r.ok)throw Error(u);return r.arrayBuffer();}).catch(()=>null));
 function unlock(){if(!ctx){const AudioCtx=globalThis.AudioContext||globalThis.webkitAudioContext;if(AudioCtx){try{ctx=new AudioCtx();buffers=downloads.map(async p=>{const b=await p;return b?ctx.decodeAudioData(b).catch(()=>null):null;});}catch{ctx=null;}}}ctx?.resume().catch(()=>{});}
 function quiet(){for(const s of sources){try{s.stop()}catch{}}sources=[];for(const a of fallback){a.pause();a.currentTime=0;}fallback=[];}
 let generation=0;
 function sound(i,vol,maxDuration){const gen=generation;const playFallback=()=>{if(gen!==generation||!running)return;const a=new Audio(urls[i]);a.volume=vol;fallback.push(a);a.play().catch(()=>{});if(maxDuration)setTimeout(()=>a.pause(),maxDuration*1000);};
  if(!ctx){playFallback();return;}Promise.resolve(buffers[i]).then(b=>{if(gen!==generation||!running)return;if(!b){playFallback();return;}const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;s.connect(g);g.connect(ctx.destination);const now=ctx.currentTime,d=Math.min(b.duration,maxDuration||b.duration);g.gain.setValueAtTime(vol,now);g.gain.setValueAtTime(vol,now+Math.max(0,d-.12));g.gain.linearRampToValueAtTime(0,now+d);s.start(now,0,d);sources.push(s);}).catch(playFallback);}
 function cameraView(camera){camera.position.copy(eye);camera.lookAt(aim);camera.updateMatrixWorld(true);}
 function reset(){generation++;quiet();running=false;elapsed=0;phase='ready';dog.position.copy(arScene?arOrigin:origin);dog.visible=false;pose(tilt,0);lights();}
 function start(){reset();unlock();running=true;phase='lit';}
 function update(dt,camera,worldAR=false){if(!running)return;elapsed+=dt;if(!worldAR)cameraView(camera);
 const beginTilt=4.65, endTilt=beginTilt+tilt.duration, beginAttack=endTilt+.28,endAttack=beginAttack+(worldAR?6.4:2.22);
 if(elapsed<3){lights();return;}
 if(elapsed<beginTilt){if(phase!=='blackout'){phase='blackout';sound(0,.24,1.5);}lights(0,1);return;}
 if(elapsed<endTilt){phase='tilt';dog.visible=true;dog.position.copy(arScene?arOrigin:origin);const t=elapsed-beginTilt;pose(tilt,t);let w=(t<.13||t>1.12&&t<1.23)?.42:1;lights(w,1);return;}
 if(elapsed<beginAttack){phase='flicker';lights(.04,1);return;}
 if(elapsed<endAttack){const t=elapsed-beginAttack;if(phase!=='attack'){phase='attack';sound(1,.73,2.22);}dog.visible=true;dog.position.copy(arScene?arOrigin:origin);pose(attack,Math.min(t*1.28,2.55));const progress=T.MathUtils.smoothstep(t,.15,worldAR?1.25:.86);
 // Track the actual animated head so the creature rushes towards the camera without clipping.
 if(worldAR){dog.position.copy(arOrigin).lerp(arEnd,progress);if(t>3.1)dog.position.lerp(arOrigin,T.MathUtils.smoothstep(t,3.1,6.2));}else if(head){const current=root.worldToLocal(head.getWorldPosition(new T.Vector3()));const target=eye.clone().addScaledVector(forward,.62);const delta=target.sub(current);delta.y=Math.max(-.4,Math.min(.7,delta.y));dog.position.addScaledVector(delta,progress);}
 lights(1,1,progress*2.25);if(!worldAR&&t>.34&&t<1.25){camera.position.x+=Math.sin(t*42)*.015;camera.position.y+=Math.cos(t*37)*.013;camera.lookAt(aim);}return;}
 running=false;phase='finished';dog.visible=false;lights(0,0,0);if(!worldAR)cameraView(camera);onEnd();
 }
 reset();
 return {reset,start,update,cameraView,setAR,phase:()=>phase,elapsed:()=>elapsed,dog,lights};
}
