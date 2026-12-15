'use strict';
// 所有图像先在浏览器缩小并重新编码，不读取远程图片或保留相册元数据。
const photoCache=new Map();
let paintMode=false,paintStroke=null,paintSettings={color:'#de668c',size:38,opacity:.7,erase:false};
let viewingGift=null,replyItem=null,replyLoad=0;
const foliageCanvas=document.createElement('canvas');foliageCanvas.width=554;foliageCanvas.height=800;
const paintCanvas=document.createElement('canvas');paintCanvas.width=554;paintCanvas.height=800;
let foliageKey='';
const apiRoot=(()=>{
  const configured=document.querySelector('meta[name="christmas-api"]')?.content.trim();
  if(configured)return configured.replace(/\/$/,'');
  return ['localhost','127.0.0.1'].includes(location.hostname)?location.origin+'/api':'';
})();
function cloudEnabled(){return Boolean(apiRoot);}
async function api(path,options={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{
    const response=await fetch(apiRoot+path,{...options,signal:controller.signal,headers:{'Content-Type':'application/json',...options.headers}});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||'服务暂时不可用，请稍后重试');
    return data;
  }catch(error){
    if(error.name==='AbortError')throw new Error('请求超时，作品还在本机，请稍后重试');
    if(error instanceof TypeError)throw new Error('无法连接云端服务，请检查网络后重试');
    throw error;
  }finally{clearTimeout(timer);}
}
function leafPalette(hex){
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  return [.25,.46,.68,.88,1.12,1.42].map(f=>'#'+rgb.map(c=>Math.round(f<=1?c*f:c+(255-c)*(f-1)).toString(16).padStart(2,'0')).join(''));
}
function drawPaintedFir(g,scene){
  if(!scene.strokes?.length){drawFir(g,scene.tree,scene.tint);return;}
  const key=JSON.stringify([scene.tree,scene.tint,scene.strokes]);
  if(key!==foliageKey){
    foliageKey=key;
    const f=foliageCanvas.getContext('2d'),p=paintCanvas.getContext('2d');
    f.clearRect(0,0,554,800);f.save();f.translate(277,0);drawFir(f,scene.tree,scene.tint,true);f.restore();
    p.clearRect(0,0,554,800);
    for(const stroke of scene.strokes||[]){
      p.globalCompositeOperation=stroke.erase?'destination-out':'source-over';p.globalAlpha=stroke.opacity;
      p.lineWidth=stroke.size;p.strokeStyle=p.fillStyle=stroke.color;p.lineCap=p.lineJoin='round';
      p.beginPath();const pts=stroke.points;
      if(pts.length===2){p.arc(pts[0]+277,pts[1],stroke.size/2,0,TAU);p.fill();}
      else{for(let i=0;i<pts.length;i+=2){if(!i)p.moveTo(pts[i]+277,pts[i+1]);else p.lineTo(pts[i]+277,pts[i+1]);}p.stroke();}
    }
    p.globalAlpha=1;p.globalCompositeOperation='destination-in';p.drawImage(foliageCanvas,0,0);p.globalCompositeOperation='source-over';
    // 色彩混合保留针叶的明暗；alpha 蒙版确保不会涂到背景或树干。
    f.globalCompositeOperation='color';f.drawImage(paintCanvas,0,0);f.globalCompositeOperation='source-over';
  }
  drawFir(g,scene.tree,scene.tint,false,true);g.drawImage(foliageCanvas,-277,0);
}
function photoImage(data){
  if(photoCache.has(data))return photoCache.get(data);
  const image=new Image();image.src=data;photoCache.set(data,image);return image;
}
async function preloadPhotos(scene){
  await Promise.all(scene.ornaments.filter(i=>i.category==='photo').map(async item=>{
    const image=photoImage(item.image);if(!image.complete||!image.naturalWidth)await image.decode();
  }));
}
function drawItem(g,item){
  if(item.category!=='photo'){ornament(g,item.type,item.x,item.y,item.scale,item.rotation);return;}
  const image=photoImage(item.image);if(!image.complete||!image.naturalWidth)return;
  const frame=item.frame||'circle',ratio=image.naturalWidth/image.naturalHeight;
  const w=frame==='original'?Math.min(64,64*ratio):64,h=frame==='original'?Math.min(64,64/ratio):64;
  g.save();g.translate(item.x,item.y);g.rotate(item.rotation);g.scale(item.scale,item.scale);
  g.strokeStyle='#e6ba73';g.lineWidth=2;g.beginPath();g.moveTo(0,-h/2);g.lineTo(0,-h/2-10);g.stroke();
  const shape=new Path2D();
  if(frame==='circle')shape.arc(0,0,32,0,TAU);
  else if(frame==='heart'){shape.moveTo(0,29);shape.bezierCurveTo(-65,-8,-25,-49,0,-20);shape.bezierCurveTo(25,-49,65,-8,0,29);}
  else if(frame==='star'){for(let n=0;n<10;n++){const r=n%2?17:35,a=n*PI/5-PI/2;shape.lineTo(Math.cos(a)*r,Math.sin(a)*r);}shape.closePath();}
  else shape.rect(-w/2,-h/2,w,h);
  if(frame==='polaroid'){g.fillStyle='#fffbeb';g.fillRect(-37,-37,74,85);g.fillStyle='#bc8070';g.fillRect(-10,39,20,2);}
  g.save();g.clip(shape);
  const factor=Math.max(w/image.naturalWidth,h/image.naturalHeight),iw=image.naturalWidth*factor,ih=image.naturalHeight*factor;
  g.drawImage(image,-iw/2,-ih/2,iw,ih);g.restore();g.strokeStyle=frame==='original'?'#fff5de':'#edc880';g.lineWidth=3;g.stroke(shape);g.restore();
}
function createPanel(id,title,content){
  document.body.insertAdjacentHTML('beforeend',`<dialog id="${id}" class="studio-dialog" aria-labelledby="${id}Title"><form method="dialog" class="dialog-head"><h2 id="${id}Title">${title}</h2><button class="icon-button" data-icon="close" aria-label="关闭"></button></form>${content}</dialog>`);
  return byId(id);
}
function rangeField(id,label,min,max,step,value,suffix=''){
  return `<label class="range-field" for="${id}"><span>${label}</span><output id="${id}Value">${value}${suffix}</output><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
}
function initStudio(){
  categories.paint=['涂色','sparkle','让树叶拥有你的颜色',{}];categories.photo=['照片','landscape','把回忆挂在树上',{}];
  createPanel('snowDialog','一场刚刚好的雪',`<label class="check-row">开启飘雪<input id="snowEnabled" type="checkbox"></label>${rangeField('snowSize','雪花大小',.25,3,.05,1,' 倍')}${rangeField('snowDensity','飘雪密度',.2,2,.1,1,' 倍')}${rangeField('snowSpeed','下落速度',.2,2,.1,1,' 倍')}<div class="preset-row" id="snowPresets"><button data-snow="0.4,0.5,0.7">细雪</button><button data-snow="1,1,1">小雪</button><button data-snow="1.8,1.4,0.8">大雪</button><button data-snow="2.8,0.7,0.5">鹅毛大雪</button></div>`);
  createPanel('rotateDialog','转到喜欢的角度',`${rangeField('angle','旋转角度',0,360,1,0,'°')}<label class="angle-number">精确角度<input id="angleNumber" type="number" min="0" max="360" step="1" value="0">°</label><div class="preset-row" id="anglePresets"><button>0°</button><button>90°</button><button>180°</button><button>270°</button></div><p>移动滑块或输入角度，实时查看挂件效果。</p>`);
  createPanel('worksDialog','我的冬日来信','<p>这里记录本浏览器寄出的云端作品。打开作品，点挂件查看收到的回复。</p><div id="worksList"></div><p class="studio-note">清理浏览器数据会移除这份列表，请另外保存重要作品的链接。</p>');
  byId('headerNote').textContent='';const mine=document.createElement('button');mine.id='myWorks';mine.textContent='我的作品';byId('headerNote').append(mine);mine.onclick=openWorks;
  stage.insertAdjacentHTML('beforeend','<div id="paintBar" hidden><span>只为树叶添一点颜色</span><button id="paintUndo" data-icon="undo" aria-label="撤销涂色"></button><button id="paintOptions">画笔设置</button><button id="paintDone">完成涂色</button></div>');
  byId('paintUndo').onclick=undo;byId('paintDone').onclick=endPainting;byId('paintOptions').onclick=()=>{endPainting();activeCategory='paint';setDrawer(true);};
  memoViewer.insertAdjacentHTML('beforeend',`<section id="replies"><h3>回一封小小的信</h3><p id="replyStatus" role="status"></p><div id="replyList"></div><form id="replyForm" hidden><label>你的昵称<input id="replyName" maxlength="18" required placeholder="留个名字吧" autocomplete="nickname"></label><label>给这件挂饰的回复<textarea id="replyText" maxlength="300" rows="3" required placeholder="想说的话，都会被好好收下"></textarea></label><button id="sendReply" class="primary">发送回复</button></form><button id="refreshReplies" hidden>刷新回复</button></section>`);
  byId('replyForm').onsubmit=sendReply;byId('refreshReplies').onclick=()=>showReplies(replyItem);
  if(!shared)preloadPhotos(state).then(render).catch(()=>toast('部分照片无法读取，请重新添加'));
  if(!shared){for(const key of ['recipient','wish','sender'])byId(key).value=state.letter?.[key]||'';}
  byId('snowEnabled').onchange=()=>{remember();state.snow=byId('snowEnabled').checked;commit();};
  for(const key of ['snowSize','snowDensity','snowSpeed']){
    const input=byId(key);let changing=false;
    input.oninput=()=>{if(!changing){remember();changing=true;}state[key]=Number(input.value);byId(key+'Value').textContent=input.value+' 倍';render();};
    input.onchange=()=>{changing=false;commit();};
  }
  byId('snowPresets').onclick=event=>{const button=event.target.closest('[data-snow]');if(!button)return;remember();[state.snowSize,state.snowDensity,state.snowSpeed]=button.dataset.snow.split(',').map(Number);state.snow=true;commit();syncSnow();};
}
function saveLetter(){state.letter=Object.fromEntries(['recipient','wish','sender'].map(k=>[k,byId(k).value]));persist();}
function openSnow(){syncSnow();byId('snowDialog').showModal();}
function syncSnow(){byId('snowEnabled').checked=state.snow;for(const key of ['snowSize','snowDensity','snowSpeed']){byId(key).value=state[key]??1;byId(key+'Value').textContent=(state[key]??1)+' 倍';}}
function openRotation(item){
  const range=byId('angle'),number=byId('angleNumber');let changed=false;
  function setAngle(value){range.value=number.value=value;byId('angleValue').textContent=value+'°';}
  setAngle(Math.round((item.rotation*180/PI%360+360)%360));
  function apply(value){if(value===''||!Number.isFinite(+value))return;value=Math.max(0,Math.min(360,Math.round(+value)));if(!changed){remember();changed=true;}item.rotation=value*PI/180;setAngle(value);render();}
  range.oninput=()=>apply(range.value);number.oninput=()=>apply(number.value);
  byId('anglePresets').onclick=event=>{if(event.target.tagName==='BUTTON')apply(parseInt(event.target.textContent));};
  byId('rotateDialog').onclose=()=>{if(changed)commit();};byId('rotateDialog').showModal();
}
function renderStudioChoices(){
  if(!['paint','photo'].includes(activeCategory)){byId('clear').hidden=false;return false;}
  choices.dataset.category=activeCategory;hint.textContent=categories[activeCategory][2];byId('clear').hidden=true;
  if(activeCategory==='paint'){
    choices.innerHTML=`<div class="studio-controls"><div class="color-picker"><label for="leafColor">自由色盘</label><input type="color" id="leafColor" value="${paintSettings.color}"><input id="colorHex" aria-label="十六进制色值" maxlength="7" value="${paintSettings.color}" spellcheck="false"></div><div id="swatches" class="swatches"></div><div class="preset-row"><button id="tintTree" class="primary">整树染色</button><button id="resetTint">恢复树色</button></div>${rangeField('brushSize','画笔粗细',8,100,1,paintSettings.size)}${rangeField('brushOpacity','颜色浓度',.1,1,.05,paintSettings.opacity)}<div class="preset-row"><button id="startPaint" class="primary">开始涂色</button><button id="startErase">橡皮擦</button><button id="clearPaint">清除涂色</button></div><p class="studio-note">拖动手指给局部树叶上色。涂色不会遮住挂件，也不会画到天空。</p></div>`;
    const choose=color=>{paintSettings.color=color;byId('leafColor').value=byId('colorHex').value=color;};
    byId('leafColor').oninput=()=>choose(byId('leafColor').value);
    byId('colorHex').onchange=()=>{const value=byId('colorHex').value;if(/^#[a-f\d]{6}$/i.test(value))choose(value);else byId('colorHex').value=paintSettings.color;};
    for(const color of ['#de668c','#7eb7db','#a58acb','#d6b26d','#2c916c','#f1e8db','#ef5555','#303c54']){const b=document.createElement('button');b.style.background=color;b.setAttribute('aria-label','选择颜色 '+color);b.onclick=()=>choose(color);byId('swatches').append(b);}
    byId('tintTree').onclick=()=>{remember();state.tint=paintSettings.color;commit();};byId('resetTint').onclick=()=>{remember();state.tint=null;commit();};
    byId('brushSize').oninput=()=>{paintSettings.size=+byId('brushSize').value;byId('brushSizeValue').textContent=paintSettings.size;};
    byId('brushOpacity').oninput=()=>{paintSettings.opacity=+byId('brushOpacity').value;byId('brushOpacityValue').textContent=paintSettings.opacity;};
    byId('startPaint').onclick=()=>startPainting(false);byId('startErase').onclick=()=>startPainting(true);
    byId('clearPaint').onclick=()=>{if(!state.strokes.length)return;confirmDialog('清除局部涂色？','整树底色和挂件会保留，可以撤销恢复。',()=>{remember();state.strokes=[];commit();});};
  }else{
    choices.innerHTML=`<div class="studio-controls"><p class="photo-intro">把一张照片，变成树上的小纪念。</p><label class="file-button">＋ 从相册选择图片<input id="photoFile" type="file" accept="image/jpeg,image/png,image/webp"></label><label class="frame-label">相框样式<select id="photoFrame"><option value="circle">圆形金边</option><option value="heart">爱心相框</option><option value="polaroid">拍立得</option><option value="star">星星相框</option><option value="original">原图比例</option></select></label><p id="photoStatus" class="studio-note" role="status">支持 JPG、PNG、WebP，单张不超过 10MB，每棵树最多 10 张。图片会自动缩小后保存。</p><p class="studio-note">照片可以拖动、缩放、旋转和留言。跨设备分享照片需要云端服务。</p></div>`;
    byId('photoFile').onchange=uploadPhoto;
  }
  return true;
}
function startPainting(erase){selectedId=null;paintSettings.erase=erase;setDrawer(false);paintMode=true;stage.classList.add('painting');byId('paintBar').hidden=false;updateTools();render();}
function endPainting(){if(paintStroke)paintUp({pointerId:paintStroke.pointerId});paintMode=false;byId('paintBar').hidden=true;stage.classList.remove('painting');render();}
function paintDown(event){
  if(!event.isPrimary||event.button!==0)return;
  if(state.strokes.length>=250||state.strokes.reduce((n,s)=>n+s.points.length,0)>=20000){toast('涂色已达容量上限，可撤销或清除部分涂色');return;}
  const point=worldPoint(pointFromEvent(event));point.x=Math.max(-1000,Math.min(1000,point.x));point.y=Math.max(-1000,Math.min(1800,point.y));remember();const stroke={color:paintSettings.color,size:paintSettings.size,opacity:paintSettings.opacity,erase:paintSettings.erase,points:[Math.round(point.x),Math.round(point.y)]};
  state.strokes.push(stroke);paintStroke={pointerId:event.pointerId,stroke};canvas.setPointerCapture(event.pointerId);render();
}
function paintMove(event){
  if(!paintStroke||paintStroke.pointerId!==event.pointerId)return;
  const p=worldPoint(pointFromEvent(event)),points=paintStroke.stroke.points;
  if(points.length>=800||state.strokes.reduce((n,s)=>n+s.points.length,0)>=20000)return;
  if(Math.hypot(points.at(-2)-p.x,points.at(-1)-p.y)<3)return;
  points.push(Math.round(Math.max(-1000,Math.min(1000,p.x))),Math.round(Math.max(-1000,Math.min(1800,p.y))));render();
}
function paintUp(event){if(!paintStroke||paintStroke.pointerId!==event.pointerId)return;paintStroke=null;commit();}
async function uploadPhoto(){
  const input=byId('photoFile'),file=input.files[0],status=byId('photoStatus'),frame=byId('photoFrame').value;
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){status.textContent='请选择 10MB 以内的 JPG、PNG 或 WebP 图片。';return;}
  if(state.ornaments.filter(i=>i.category==='photo').length>=10){status.textContent='这棵树已有 10 张照片，请先移除一张。';return;}
  input.disabled=true;status.textContent='正在整理这张小小的回忆…';const url=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=url;await image.decode();
    if(image.width*image.height>50000000)throw new Error('图片尺寸太大，请先缩小到 5000 万像素以内');
    const out=document.createElement('canvas'),ratio=Math.min(1,320/Math.max(image.width,image.height));out.width=Math.max(1,Math.round(image.width*ratio));out.height=Math.max(1,Math.round(image.height*ratio));
    out.getContext('2d').drawImage(image,0,0,out.width,out.height);const data=out.toDataURL('image/webp',.8);
    if(data.length>240000)throw new Error('图片内容过大，请换一张小一些的图片');
    const decoded=photoImage(data);await decoded.decode();remember();const id=state.nextId++;
    state.ornaments.push({id,category:'photo',type:'photo',image:data,frame,x:0,y:350,scale:1,rotation:0,memo:''});selectedId=id;setDrawer(false);commit();toast('照片已挂好，点「留言」写下故事');
  }catch(error){status.textContent=error.message||'无法读取图片，请换一张再试。';input.disabled=false;}finally{URL.revokeObjectURL(url);}
}

function validateGift(gift){
  const fail=()=>{throw new Error('作品数据不完整或超出容量，请让朋友重新分享');};
  const text=(v,max)=>{if(typeof v!=='string'||v.length>max)fail();return v;};
  const number=(v,min,max)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)fail();return v;};
  if(!gift||typeof gift!=='object'||!gift.scene)fail();
  const raw=gift.scene,scene={};
  for(const key of ['tree','lights','top','background']){if(!Object.hasOwn(categories[key][3],raw[key]))fail();scene[key]=raw[key];}
  for(const key of ['snow','lightOn']){if(typeof raw[key]!=='boolean')fail();scene[key]=raw[key];}
  scene.tint=raw.tint??null;if(scene.tint!==null&&!/^#[\da-f]{6}$/i.test(scene.tint))fail();
  scene.snowSize=number(raw.snowSize??1,.25,3);scene.snowDensity=number(raw.snowDensity??1,.2,2);scene.snowSpeed=number(raw.snowSpeed??1,.2,2);
  if(!Array.isArray(raw.ornaments)||raw.ornaments.length>300)fail();
  let photos=0;
  scene.ornaments=raw.ornaments.map((o,index)=>{
    if(!o||!['ornament','base','photo'].includes(o.category))fail();
    if(o.category!=='photo'&&!Object.hasOwn(categories[o.category][3],o.type))fail();
    const item={id:index+1,category:o.category,type:o.type,x:number(o.x,-265,265),y:number(o.y,85,780),scale:number(o.scale,.38,1.8),rotation:number(o.rotation,-1e6,1e6),memo:text(o.memo??'',60)};
    if(o.category==='photo'){
      if(++photos>10||!['circle','heart','polaroid','star','original'].includes(o.frame))fail();
      if(typeof o.image!=='string'||o.image.length>240000||!/^data:image\/(?:webp|png|jpeg);base64,[a-z\d+/]+={0,2}$/i.test(o.image))fail();
      item.frame=o.frame;item.image=o.image;
    }
    return item;
  });
  let points=0;const strokes=raw.strokes??[];if(!Array.isArray(strokes)||strokes.length>250)fail();
  scene.strokes=strokes.map(s=>{
    if(!s||!/^#[\da-f]{6}$/i.test(s.color)||typeof s.erase!=='boolean'||!Array.isArray(s.points)||s.points.length<2||s.points.length%2||s.points.length>800)fail();
    points+=s.points.length;if(points>20000)fail();
    return {color:s.color,erase:s.erase,size:number(s.size,8,100),opacity:number(s.opacity,.1,1),points:s.points.map((v,i)=>number(v,-1000,i%2?1800:1000))};
  });
  return {scene,recipient:text(gift.recipient??'',18),wish:text(gift.wish??'',72),sender:text(gift.sender??'',18)};
}
function snapshotGift(){return validateGift({scene:state,...Object.fromEntries(['recipient','wish','sender'].map(k=>[k,byId(k).value.trim()]))});}
function pageBase(){return location.protocol==='file:'?'https://fengchenqwq.github.io/christmas-tree-diy-2026/':location.origin+location.pathname;}
function encodeGift(gift){
  const bytes=new TextEncoder().encode(JSON.stringify(gift));
  if(bytes.length>42000)throw new Error('作品内容较多，需要云端保存后分享。你的草稿仍保留在本机。');
  return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
async function publishGift(){
  const gift=snapshotGift();
  if(cloudEnabled()){
    const result=await api('/gifts',{method:'POST',body:JSON.stringify(gift)});
    const url=pageBase()+'#gift='+result.id;
    let saved=true;
    try{const works=readWorks();works.unshift({id:result.id,url,title:gift.recipient?'送给 '+gift.recipient:'一棵冬日圣诞树',date:Date.now()});localStorage.setItem('christmas-works-v1',JSON.stringify(works.slice(0,100)));}catch{saved=false;}
    if(!saved)toast('作品已寄出，但本机记录保存失败，请务必复制链接');
    return url;
  }
  if(gift.scene.ornaments.some(o=>o.category==='photo'))throw new Error('照片已保存在本机。跨设备照片分享需要先开通云端服务，暂时可以保存贺卡图片。');
  return pageBase()+'#tree=v2.'+encodeGift(gift);
}
async function loadGift(){
  if(location.hash.startsWith('#gift=')){
    const id=location.hash.slice(6);
    if(!/^[a-f\d]{32}$/.test(id))throw new Error('作品地址不完整，请重新复制完整链接');
    if(!cloudEnabled())throw new Error('云端作品服务尚未配置，请联系网站维护者');
    const gift=validateGift(await api('/gifts/'+id));viewingGift={id};return gift;
  }
  const data=location.hash.slice(6);
  if(data.startsWith('v2.')){
    const encoded=data.slice(3);if(encoded.length>56000||!/^[a-z\d_-]+$/i.test(encoded))throw new Error('链接内容不完整，请重新复制');
    const bytes=Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    return validateGift(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
  }
  const legacy=readShare(data);legacy.scene.ornaments.forEach((o,i)=>o.id=i+1);return legacy;
}
function readWorks(){try{const value=JSON.parse(localStorage.getItem('christmas-works-v1'));return Array.isArray(value)?value:[];}catch{return [];}}
function openWorks(){
  const list=byId('worksList');list.replaceChildren();
  for(const work of readWorks()){
    if(!/^[a-f\d]{32}$/.test(work.id))continue;
    const link=document.createElement('a');link.className='work-entry';link.href=pageBase()+'#gift='+work.id;link.target='_blank';link.rel='noopener';
    const title=document.createElement('strong');title.textContent=work.title;const date=document.createElement('span');date.textContent=new Date(work.date).toLocaleDateString('zh-CN')+' · 查看作品与回复';link.append(title,date);list.append(link);
  }
  if(!list.children.length)list.textContent=cloudEnabled()?'还没有寄出的作品，完成一棵树后试试分享吧。':'云端服务尚未开通，暂时没有可接收回复的云端作品。';
  byId('worksDialog').showModal();
}
async function showReplies(item){
  replyItem=item;const version=++replyLoad;
  const form=byId('replyForm'),status=byId('replyStatus'),list=byId('replyList'),refresh=byId('refreshReplies');
  form.hidden=refresh.hidden=true;list.replaceChildren();
  if(!viewingGift){status.textContent=shared?'这是一份只读贺卡，原链接不支持回复。制作人需要重新发布云端作品。':'发布云端作品后，朋友可以在这里留下回复。';return;}
  form.hidden=refresh.hidden=false;byId('replyText').value='';status.textContent='正在收取回复…';
  try{
    const result=await api('/gifts/'+viewingGift.id+'/replies?item='+item.id);
    if(version!==replyLoad)return;
    renderReplies(result.replies);status.textContent=result.replies.length?'拿到作品链接的人都能看到这里的回复。':'第一封回信，留给你来写。拿到链接的人都能看到回复。';
  }catch(error){if(version===replyLoad)status.textContent=error.message;}
}
function renderReplies(replies){
  const list=byId('replyList');list.replaceChildren();
  for(const reply of replies){
    const row=document.createElement('article'),head=document.createElement('strong'),time=document.createElement('time'),text=document.createElement('p');
    head.textContent=reply.name;time.dateTime=reply.created;time.textContent=new Date(reply.created).toLocaleString('zh-CN');text.textContent=reply.text;
    row.append(head,time,text);list.append(row);
  }
}
async function sendReply(event){
  event.preventDefault();if(!viewingGift||!replyItem)return;
  const name=byId('replyName').value.trim(),text=byId('replyText').value.trim();
  if(!name||!text){byId('replyStatus').textContent='请填写昵称和回复内容';return;}
  const button=byId('sendReply'),item=replyItem,version=replyLoad;let sent=false;button.disabled=true;byId('replyStatus').textContent='正在寄出回复…';
  try{
    await api('/gifts/'+viewingGift.id+'/replies',{method:'POST',body:JSON.stringify({item:item.id,name,text})});
    sent=true;
    if(version!==replyLoad)return;
    byId('replyText').value='';byId('replyStatus').textContent='回复已保存，制作人重新打开这件挂饰就能看到。';
    const result=await api('/gifts/'+viewingGift.id+'/replies?item='+item.id);
    if(version===replyLoad)renderReplies(result.replies);
  }catch(error){if(version===replyLoad)byId('replyStatus').textContent=sent?'回复已经发送，暂时无法刷新列表，请稍后点「刷新回复」。':error.message;}
  finally{button.disabled=false;}
}
