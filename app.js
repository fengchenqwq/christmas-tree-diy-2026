'use strict';

const storageKey = 'christmas-tree-diy-v1';
const defaultState = {
  background: 'village', tree: 'green', lights: 'warm', lightOn: true,
  top: 'star', snow: true, ornaments: [], nextId: 1
};
let state = loadState();
let activeCategory = 'ornament';
let selectedId = null;
const past = [];
let future = [];
let raf;
let drag = null;
let noticeTimer;

const canvas = document.querySelector('#scene');
const ctx = canvas.getContext('2d');
const stage = canvas.parentElement;
const choices = document.querySelector('#choices');
const tabs = document.querySelector('#tabs');
const tools = document.querySelector('#tools');
const saveState = document.querySelector('#saveState');
const hint = document.querySelector('#hint');
const notice = document.querySelector('#notice');
const postcard = document.querySelector('#postcard');

const byId = id => document.getElementById(id);
const workspace = byId('workspace');
const drawer = byId('decorDrawer');
const memoEditor = byId('memoEditor');
const memoViewer = byId('memoViewer');
const cardCanvas = byId('cardCanvas');
const iconPaths = {
  home:'<path d="m3 11 9-8 9 8M5 10v11h5v-7h4v7h5V10"/>',
  sparkle:'<path d="M10 3Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 3ZM18 2v6M15 5h6"/>',
  message:'<path d="M4 4h16v13H10l-6 4zM8 9h8M8 12h5"/>',
  undo:'<path d="M9 7H4V2M4 7a7 7 0 1 1 2 10"/>', redo:'<path d="M15 7h5V2m0 5a7 7 0 1 0-2 10"/>', reset:'<path d="M4 7a8 8 0 1 1-1 7"/><path d="M4 2v5h5"/>', mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>', snow:'<path d="M12 3v18M5 6l14 12M19 6 5 18M3 12h18"/><circle cx="12" cy="12" r="2"/>', bulb:'<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 1-2 2-2 4h-4c0-2-1-3-2-4Z"/>', dice:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="8" cy="8" r=".8" fill="currentColor"/><circle cx="16" cy="16" r=".8" fill="currentColor"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>', minus:'<path d="M5 12h14"/>', plus:'<path d="M12 5v14M5 12h14"/>', rotate:'<path d="M5 8a7 7 0 0 1 12-2l2 2M19 16a7 7 0 0 1-12 2l-2-2M19 8h-4V4M5 16h4v4"/>', duplicate:'<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7l1-3h4l1 3"/>', check:'<path d="m5 12 4 4L19 6"/>', close:'<path d="m6 6 12 12M18 6 6 18"/>', download:'<path d="M12 3v12m0 0 5-5m-5 5-5-5M4 20h16"/>', tree:'<path d="M12 3 6 11h3l-5 6h5l-6 7h18l-6-7h5l-5-6h3z"/>', gift:'<path d="M4 10h16v11H4zM3 7h18v4H3zM12 7v14M12 7C6 7 6 2 9 2c2 0 3 3 3 5Zm0 0c6 0 6-5 3-5-2 0-3 3-3 5Z"/>', star:'<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>', landscape:'<path d="m3 19 6-7 4 4 3-4 5 7M5 5h.01M3 21h18"/>', ball:'<circle cx="12" cy="13" r="8"/><path d="M9 5h6M12 5V2"/>'
};
iconPaths.pine=iconPaths.tree;
function setIcons() {
  document.querySelectorAll('[data-icon]').forEach(button => {
    const name=button.dataset.icon;
    if(!iconPaths[name] || button.querySelector('svg')) return;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','icon');svg.setAttribute('aria-hidden','true');svg.innerHTML=iconPaths[name];
    if(button.childNodes.length && [...button.childNodes].some(node=>node.nodeType===3 && node.textContent.trim())) button.prepend(svg); else button.append(svg);
  });
}
function clone(value){ return JSON.parse(JSON.stringify(value)); }
function loadState(){
  const initial=clone(defaultState);
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey));
    if(saved && Array.isArray(saved.ornaments)) Object.assign(initial,saved);
  } catch { /* 禁用本地存储时，仍可在当前页面制作。 */ }
  for(const item of initial.ornaments) item.memo ??= '';
  initial.nextId=initial.ornaments.reduce((id,item)=>Math.max(id,item.id+1),1);
  return initial;
}
function persist(){
  byId('decorCount').textContent=`已装饰 ${state.ornaments.length} 件`;
  try {
    localStorage.setItem(storageKey,JSON.stringify(state));
    saveState.replaceChildren(icon('check'),'已自动保存');
  } catch { saveState.textContent='仅本次有效'; }
}
function icon(name){ const span=document.createElement('span');span.innerHTML=`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">${iconPaths[name]||''}</svg>`;return span.firstElementChild; }
function refresh(){
  persist(); updateTools(); render();
  if(!drawer.hidden) renderChoices();
}
function commit(){ future=[]; refresh(); }
function remember(){ past.push(clone(state));if(past.length>30)past.shift();future=[]; }
function undo(){if(past.length){future.push(state);state=past.pop();refresh();}}
function redo(){if(future.length){past.push(state);state=future.pop();refresh();}}
function reset(){
  confirmDialog('重新开始？','会清空你现在的装扮，但不会影响已经保存的贺卡。',()=>{remember();state=clone(defaultState);selectedId=null;commit();toast('已经准备好一棵新树');});
}
function confirmDialog(title,text,done){
  document.querySelector('#question').textContent=title;document.querySelector('#confirmText').textContent=text;
  const dialog=byId('confirm');
  dialog.returnValue='';
  dialog.addEventListener('close',()=>{if(dialog.returnValue==='yes')done();},{once:true});
  dialog.showModal();
}
function toast(text){notice.textContent=text;notice.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.hidden=true,1800);}
function addDecoration(category,type,x,y,scale=1,rotation=0){
  remember();
  if(['tree','lights','top','background'].includes(category)){
    state[category]=type;
    if(category==='lights') state.lightOn=type!=='none';
    selectedId=null;
  }else{
    const item={id:state.nextId++,category,type,x,y,scale,rotation,memo:''};
    constrain(item);
    state.ornaments.push(item); selectedId=item.id;
    toast('拖动调整，点「留言」写祝福');
  }
  setDrawer(false); commit();
}
function pointFromEvent(event){
  const rect=canvas.getBoundingClientRect();return {x:event.clientX-rect.left,y:event.clientY-rect.top};
}
function worldTransform(target=canvas){
  const width=target===canvas?target.clientWidth:target.width;
  const height=target===canvas?target.clientHeight:target.height;
  const scale=Math.min(width/554,height/800);
  return {scale,offsetX:width/2,offsetY:(height-800*scale)/2};
}
function constrain(item){
  const radius=32*item.scale;
  item.x=Math.max(-265+radius,Math.min(265-radius,item.x));
  item.y=Math.max(85+radius,Math.min(780-radius,item.y));
}
function worldPoint(point){const t=worldTransform();return {x:(point.x-t.offsetX)/t.scale,y:(point.y-t.offsetY)/t.scale};}
function hitItem(x,y){
  let nearest=null, distance=Infinity;
  for(const item of state.ornaments){
    const d=Math.hypot(x-item.x,y-item.y);
    if(d<=distance && d<Math.max(22/worldTransform().scale,41*item.scale+8)){
      nearest=item; distance=d;
    }
  }
  return nearest;
}
function pointerDown(event){
  if(!drawer.hidden){setDrawer(false);return;}
  if(!event.isPrimary||event.button!==0)return;
  const point=pointFromEvent(event),world=worldPoint(point),item=hitItem(world.x,world.y);
  if(!item){selectedId=null;updateTools();render();return;}
  selectedId=item.id;const before=clone(state);drag={pointerId:event.pointerId,itemId:item.id,startX:world.x,startY:world.y,originX:item.x,originY:item.y,moved:false,before};canvas.setPointerCapture?.(event.pointerId);updateTools();render();
}
function pointerMove(event){
  if(!drag||event.pointerId!==drag.pointerId)return;
  const item=selectedItem();if(!item||item.id!==drag.itemId)return;
  const world=worldPoint(pointFromEvent(event));
  if(!drag.moved && Math.hypot(world.x-drag.startX,world.y-drag.startY)<4)return;
  item.x=drag.originX+world.x-drag.startX;item.y=drag.originY+world.y-drag.startY;
  constrain(item);drag.moved=true;render();
}
function pointerUp(event){
  if(!drag||event.pointerId!==drag.pointerId)return;
  if(drag.moved){past.push(drag.before);if(past.length>30)past.shift();future=[];persist();updateTools();}
  drag=null;
}
function selectedItem(){return state.ornaments.find(entry=>entry.id===selectedId);}
function updateTools(){
  if(!selectedItem())selectedId=null;
  tools.hidden=selectedId===null;
  stage.classList.toggle('editing',!tools.hidden);
  byId('shuffle').hidden=!tools.hidden;
  byId('undo').disabled=!past.length;
  byId('redo').disabled=!future.length;
  byId('snow').setAttribute('aria-pressed',String(state.snow));
  byId('power').setAttribute('aria-pressed',String(state.lightOn));
}
function modify(action){
  const item=state.ornaments.find(entry=>entry.id===selectedId);if(!item)return;
  if(action==='delete'){remember();state.ornaments=state.ornaments.filter(entry=>entry.id!==selectedId);selectedId=null;commit();return;}
  remember();
  if(action==='smaller')item.scale=Math.max(.38,item.scale-.1);
  if(action==='larger')item.scale=Math.min(1.8,item.scale+.1);
  if(action==='rotate')item.rotation+=PI/8;
  if(action==='duplicate'){const copy={...clone(item),id:state.nextId++,x:item.x+25,y:item.y+24,memo:''};constrain(copy);state.ornaments.push(copy);selectedId=copy.id;}
  constrain(selectedItem());commit();
}
function randomize(){
  if(state.ornaments.some(item=>item.memo)){
    confirmDialog('换一套装饰？','随机装扮会替换当前挂件和留言。可以用撤销恢复。',shuffleTree);
  }else shuffleTree();
}
function shuffleTree(){
  remember();const all=Object.keys(categories.ornament[3]);const random=seeded(Date.now()&0xffffffff);
  state.ornaments=Array.from({length:10},(_,index)=>({id:index+1,category:'ornament',type:all[Math.floor(random()*all.length)],x:-150+random()*300,y:230+random()*320,scale:.55+random()*.33,rotation:(random()-.5)*.5,memo:''}));
  state.nextId=11;state.lightOn=true;state.tree=['green','frost','pink','blue','gold'][Math.floor(random()*5)];state.lights=['warm','rainbow','ice','breathe','twinkle'][Math.floor(random()*5)];state.top=['star','bow','crystal','hat','crown'][Math.floor(random()*5)];
  state.ornaments.push({id:state.nextId++,category:'base',type:'box',x:-70,y:704,scale:.8,rotation:-.08,memo:''},{id:state.nextId++,category:'base',type:'snowman',x:72,y:710,scale:.7,rotation:.1,memo:''});selectedId=null;commit();toast('随机装扮完成');}
function clearOrnaments(){if(!state.ornaments.length)return;confirmDialog('清空挂件？','挂件和留言将一起移除，树型、灯光和背景会保留。',()=>{remember();state.ornaments=[];selectedId=null;commit();});}

let paletteDrag=null;
let suppressChoiceClick=null;
function palettePoint(event){const rect=canvas.getBoundingClientRect();return {x:event.clientX-rect.left,y:event.clientY-rect.top,inside:event.clientX>=rect.left&&event.clientX<=rect.right&&event.clientY>=rect.top&&event.clientY<=rect.bottom};}
choices.addEventListener('pointerdown',event=>{
  // 触屏在装饰盒里上下滑动只滚动列表，轻点添加后再到树上拖动。
  if(event.pointerType==='touch')return;
  const button=event.target.closest('.choice[data-drag="true"]');if(!button||event.button!==0)return;
  paletteDrag={button,type:button.dataset.type,category:activeCategory,startX:event.clientX,startY:event.clientY,moved:false};
  window.addEventListener('pointermove',movePalette,{passive:false});
  window.addEventListener('pointerup',dropPalette);
  window.addEventListener('pointercancel',dropPalette);
});
function movePalette(event){if(!paletteDrag)return;if(!paletteDrag.moved&&Math.hypot(event.clientX-paletteDrag.startX,event.clientY-paletteDrag.startY)<8)return;
  paletteDrag.moved=true;event.preventDefault();let preview=document.querySelector('.drag-preview');
  if(!preview){preview=document.createElement('canvas');preview.className='drag-preview';preview.width=100;preview.height=100;document.body.append(preview);}
  preview.style.left=event.clientX+'px';preview.style.top=event.clientY+'px';const c=preview.getContext('2d');c.clearRect(0,0,100,100);ornament(c,paletteDrag.type,50,50,.88,0);
}
function dropPalette(event){
  window.removeEventListener('pointerup',dropPalette);
  window.removeEventListener('pointercancel',dropPalette);
  window.removeEventListener('pointermove',movePalette);document.querySelector('.drag-preview')?.remove();if(!paletteDrag)return;
  const source=paletteDrag;paletteDrag=null;if(!source.moved)return;suppressChoiceClick=source.button;setTimeout(()=>{if(suppressChoiceClick===source.button)suppressChoiceClick=null;},0);
  const point=palettePoint(event);if(!point.inside||event.type==='pointercancel'||drawer.contains(document.elementFromPoint(event.clientX,event.clientY)))return;
  const world=worldPoint(point);addDecoration(source.category,source.type,Math.max(-215,Math.min(215,world.x)),Math.max(155,Math.min(735,world.y)),.8,(Math.random()-.5)*.18);
}

function renderTabs(){
  tabs.innerHTML='';Object.entries(categories).forEach(([key,[label,iconName]])=>{const button=document.createElement('button');button.type='button';button.dataset.category=key;button.setAttribute('aria-pressed',String(key===activeCategory));button.append(icon(iconName),label);button.addEventListener('click',()=>{activeCategory=key;choices.scrollTop=0;renderTabs();renderChoices();});tabs.append(button);});
}
function renderChoices(){
  const config=categories[activeCategory];choices.dataset.category=activeCategory;choices.innerHTML='';hint.textContent=config[2];
  Object.entries(config[3]).forEach(([type,label])=>{
    const button=document.createElement('button');button.type='button';button.className='choice';button.dataset.type=type;button.dataset.drag=activeCategory==='ornament'||activeCategory==='base';
    button.setAttribute('aria-pressed',String(state[activeCategory]===type));
    const thumb=document.createElement('canvas');button.append(thumb,label);choices.append(button);paintThumbnail(thumb,activeCategory,type);
    button.addEventListener('click',event=>{
      if(suppressChoiceClick===button){event.preventDefault();event.stopImmediatePropagation();suppressChoiceClick=null;return;}
      if(button.dataset.drag==='false')addDecoration(activeCategory,type,0,0);
      else {const random=seeded(Date.now()+type.length);addDecoration(activeCategory,type,(random()-.5)*220,activeCategory==='base'?710:220+random()*335,.65+(random()*.25),(random()-.5)*.3);}
    });
  });
}
const staticCanvas=document.createElement('canvas');
let cachedArtwork='';
function drawScene(target,time=0){
  const width=target===canvas?target.clientWidth:target.width;
  const height=target===canvas?target.clientHeight:target.height;
  const isStage=target===canvas;
  if(!width||!height)return;
  const ratio=isStage?Math.min(2,Math.max(1,window.devicePixelRatio||1)):1;
  if(isStage){const w=Math.floor(width*ratio),h=Math.floor(height*ratio);if(target.width!==w||target.height!==h){target.width=w;target.height=h;}ctx.setTransform(ratio,0,0,ratio,0,0);}
  const g=isStage?ctx:target.getContext('2d');g.clearRect(0,0,width,height);
  const artworkKey=JSON.stringify([width,height,ratio,state.background,state.tree,state.top]);
  if(cachedArtwork!==artworkKey||!staticCanvas.width||!staticCanvas.height){
    const pixelRatio=isStage?Math.min(ratio,2):1;
    staticCanvas.width=Math.max(1,Math.floor(width*pixelRatio));staticCanvas.height=Math.max(1,Math.floor(height*pixelRatio));
    const base=staticCanvas.getContext('2d');base.setTransform(pixelRatio,0,0,pixelRatio,0,0);
    const t=worldTransform(target);base.save();base.translate(t.offsetX,t.offsetY);base.scale(t.scale,t.scale);
    // 在长屏上只延伸天空和地面的底色，保持月亮、树影和树使用相同的比例。
    if(t.offsetY>0){
      const [sky,ground]={
        village:['#0c1b37','#829ec2'],aurora:['#081632','#5c94ab'],
        rose:['#73577b','#daa3ad'],fire:['#472731','#39242c']
      }[state.background];
      const top=t.offsetY/t.scale,half=width/(2*t.scale)+1;
      base.fillStyle=sky;base.fillRect(-half,-top,half*2,top+2);
      base.fillStyle=ground;base.fillRect(-half,798,half*2,top+2);
    }
    backdrop(base,state.background,width/(2*t.scale)+10);
    drawFir(base,state.tree);
    if(state.top!=='none')ornament(base,state.top,0,92,1.03,-.05);
    base.restore();
    cachedArtwork=artworkKey;
  }
  g.drawImage(staticCanvas,0,0,width,height);
  const t=worldTransform(target);g.save();g.translate(t.offsetX,t.offsetY);g.scale(t.scale,t.scale);
  const half=width/(2*t.scale)+10;
  lightTrail(g,state.lights,state.lightOn,state.lightOn?time:0,1,false);
  for(const item of state.ornaments)ornament(g,item.type,item.x,item.y,item.scale,item.rotation);
  if(state.snow){
    g.save();g.translate(0,-t.offsetY/t.scale);g.scale(1,height/(800*t.scale));
    snowflakes(g,half,time);g.restore();
  }
  if(isStage)for(const item of state.ornaments){
    if(!item.memo)continue;
    g.save();g.translate(item.x+24*item.scale,item.y-24*item.scale);
    g.scale(1/t.scale,1/t.scale);circle(g,0,0,10,'#fff3d5');
    g.fillStyle='#ac4239';g.font='bold 13px serif';g.textAlign='center';g.fillText('♥',0,5);g.restore();
  }
  if(isStage&&selectedId!==null){const item=state.ornaments.find(entry=>entry.id===selectedId);if(item){g.save();g.translate(item.x,item.y);g.rotate(item.rotation);g.scale(item.scale,item.scale);g.strokeStyle='#ffe9a6';g.lineWidth=2/t.scale;g.setLineDash([6,4]);g.strokeRect(-36,-36,72,72);g.restore();}}
  g.restore();
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function render(){
  cancelAnimationFrame(raf);
  if(workspace.hidden||postcard.open)return;
  let last=-Infinity;
  function frame(time){
    if(time-last>=32){drawScene(canvas,time/1000);last=time;}
    if(!reducedMotion.matches && (state.snow||state.lightOn)) raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
}
function setDrawer(open){
  drawer.hidden=!open;
  stage.classList.toggle('choosing',open);
  if(open)drawer.scrollTop=0;
  byId('openDecor').setAttribute('aria-expanded',String(open));
  byId('decorLabel').textContent=open?'收起装饰盒':'打开装饰盒';
  if(open){
    selectedId=null;updateTools();renderTabs();renderChoices();
    byId('closeDecor').focus({preventScroll:true});
  }else if(drawer.contains(document.activeElement)) byId('openDecor').focus({preventScroll:true});
  render();
}
function showWorkspace(open){
  document.body.classList.toggle('in-editor',open);
  byId('welcome').hidden=byId('headerNote').hidden=open;
  workspace.hidden=byId('editorNav').hidden=!open;
  selectedId=null;setDrawer(false);updateTools();render();
  byId(open?'openDecor':'start').focus({preventScroll:true,focusVisible:false});
}
function itemName(item){return categories[item.category][3][item.type]||'小挂件';}
function editMemo(item){
  byId('memoTitle').textContent=`给${itemName(item)}留言`;
  byId('memoText').value=item.memo||'';
  memoEditor.showModal();
}
byId('memoForm').addEventListener('submit',event=>{
  const item=selectedItem();
  if(!item||event.submitter?.value!=='save')return;
  const memo=byId('memoText').value.trim();
  if(memo===(item.memo||''))return;
  remember();item.memo=memo;commit();
  toast(memo?'留言已藏好，完成作品后点挂件查看':'已移除留言');
});
function viewMemo(item){
  byId('viewerDecoration').textContent=`✦  ${itemName(item)}  ✦`;
  byId('viewerMessage').textContent=item.memo;
  memoViewer.showModal();
}

// 预览与下载共用同一张高分辨率贺卡，交互按钮在单独的图层。
const art=document.createElement('canvas');
art.width=900;art.height=810;
function drawPostcard(){
  const g=cardCanvas.getContext('2d');
  g.fillStyle='#fffcf3';g.fillRect(0,0,1000,1300);
  g.strokeStyle='#dbc8a2';g.lineWidth=2;g.strokeRect(20,20,960,1260);
  g.fillStyle='#214c3e';g.font='bold 39px SimSun, serif';g.textAlign='center';
  g.fillText('一棵为你装饰的圣诞树',500,83);
  g.drawImage(art,50,120);
  g.fillStyle='#29463e';g.font='34px SimSun, serif';g.textAlign='left';
  const recipient=byId('recipient').value.trim(),sender=byId('sender').value.trim();
  const wish=byId('wish').value.trim()||'愿你被冬日的温柔和所有美好围绕。';
  if(recipient)g.fillText(`To：${recipient}`,78,994,840);
  const lines=[];
  let line='';
  for(const char of wish.replace(/\s+/g,' ')){
    if(g.measureText(line+char).width>845){lines.push(line);line='';}
    line+=char;
  }
  lines.push(line);
  lines.forEach((text,i)=>g.fillText(text,78,1050+i*45,845));
  g.textAlign='right';if(sender)g.fillText(`—— ${sender}`,920,1201,840);
  g.textAlign='center';g.fillStyle='#a37858';g.font='22px Georgia, serif';
  g.fillText('M E R R Y   C H R I S T M A S',500,1251);
}
function openPostcard(){
  setDrawer(false);cancelAnimationFrame(raf);
  drawScene(art,1);drawPostcard();
  const pins=byId('memoPins');pins.replaceChildren();
  const t=worldTransform(art);
  const messages=state.ornaments.filter(item=>item.memo);
  postcard.querySelector('.preview-hint').textContent=messages.length
    ?`藏着 ${messages.length} 条留言，点带爱心的挂件读一读。`
    :'想藏一句话？返回编辑，选中挂件后点「留言」。';
  messages.forEach((item,index)=>{
    const pin=document.createElement('button');
    pin.type='button';pin.className='memo-pin';
    pin.setAttribute('aria-label',`阅读${itemName(item)}的留言 ${index+1}`);
    pin.style.left=`${(50+t.offsetX+item.x*t.scale)/10}%`;
    pin.style.top=`${(120+t.offsetY+item.y*t.scale)/13}%`;
    pin.addEventListener('click',()=>viewMemo(item));
    pins.append(pin);
  });
  postcard.showModal();postcard.scrollTop=0;
}
setIcons();persist();updateTools();
byId('start').onclick=()=>showWorkspace(true);
byId('home').onclick=()=>showWorkspace(false);
byId('brand').onclick=event=>{event.preventDefault();showWorkspace(false);};
byId('openDecor').onclick=()=>setDrawer(drawer.hidden);
byId('closeDecor').onclick=()=>setDrawer(false);
window.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!drawer.hidden&&!document.querySelector('dialog[open]'))setDrawer(false);
});
// 屏幕旋转、浏览器地址栏和装饰盒都会改变画布可用尺寸。
if('ResizeObserver' in window){
  new ResizeObserver(render).observe(canvas);
}else window.addEventListener('resize',render);

const viewport=window.visualViewport;
function fitDialogs(){
  const root=document.documentElement.style;
  root.setProperty('--view-height',`${viewport?.height??window.innerHeight}px`);
  root.setProperty('--view-top',`${viewport?.offsetTop??0}px`);
  const field=document.activeElement;
  if(field.matches('dialog input,dialog textarea')){
    const dialog=field.closest('dialog');
    const bounds=dialog.getBoundingClientRect(),box=field.getBoundingClientRect();
    if(box.bottom>bounds.bottom-12)dialog.scrollTop+=box.bottom-bounds.bottom+12;
    else if(box.top<bounds.top+52)dialog.scrollTop+=box.top-bounds.top-52;
  }
}
fitDialogs();
(viewport??window).addEventListener('resize',fitDialogs);
viewport?.addEventListener('scroll',fitDialogs);
document.addEventListener('focusin',event=>{
  if(event.target.matches('dialog input,dialog textarea'))requestAnimationFrame(fitDialogs);
});
reducedMotion.addEventListener('change',render);
canvas.addEventListener('pointerdown',pointerDown);
canvas.addEventListener('pointermove',pointerMove);
canvas.addEventListener('pointerup',pointerUp);
canvas.addEventListener('pointercancel',pointerUp);
canvas.addEventListener('keydown',event=>{
  const item=selectedItem();if(!item)return;
  const step=event.shiftKey?10:3;
  const moves={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
  if(moves[event.key]){
    event.preventDefault();remember();item.x+=moves[event.key][0];item.y+=moves[event.key][1];constrain(item);commit();
  }
  if(event.key==='Delete'||event.key==='Backspace')modify('delete');
  if(event.key==='Enter')editMemo(item);
});
byId('undo').onclick=undo;byId('redo').onclick=redo;byId('reset').onclick=reset;
byId('shuffle').onclick=randomize;byId('clear').onclick=clearOrnaments;
byId('snow').onclick=()=>{remember();state.snow=!state.snow;commit();};
byId('power').onclick=()=>{
  remember();state.lightOn=!state.lightOn;
  if(state.lightOn&&state.lights==='none')state.lights='warm';commit();
};
tools.addEventListener('click',event=>{
  const action=event.target.closest('[data-action]')?.dataset.action;
  if(action==='done'){selectedId=null;updateTools();render();}
  else if(action==='message')editMemo(selectedItem());
  else if(action)modify(action);
});
byId('finish').onclick=openPostcard;
byId('close').onclick=()=>postcard.close();
postcard.addEventListener('close',render);
for(const id of ['recipient','wish','sender'])byId(id).addEventListener('input',drawPostcard);
byId('download').onclick=()=>{
  const link=document.createElement('a');link.download='我的圣诞树.png';
  link.href=cardCanvas.toDataURL('image/png');link.click();
};
for(const dialog of document.querySelectorAll('dialog')){
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
  });
}
