const files={
 'pawtisserie':'pawtisserie.usdz',
 'penguin-island':'penguin-island.usdz',
 'cat-sofa':'cat-sofa.usdz',
 'gift':'gift.usdz',
 'haunting-hallway':'haunting-hallway.usdz'
};
export function supportsQuickLook(){try{return document.createElement('a').relList.supports('ar');}catch{return false;}}
export function openQuickLook(key){
 const file=files[key];if(!file)return false;
 const a=document.createElement('a');a.rel='ar';a.href=new URL('assets/ar/'+file+'?v=ar2',document.baseURI).href;
 const img=document.createElement('img');img.alt='AR';img.src='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD+wAAAAASUVORK5CYII=';
 a.append(img);a.style.cssText='position:fixed;width:1px;height:1px;left:0;top:0;opacity:0;pointer-events:none';document.body.append(a);a.click();setTimeout(()=>a.remove(),3000);return true;
}
