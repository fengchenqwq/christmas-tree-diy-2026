'use strict';
// 所有图像先在浏览器缩小并重新编码，不读取远程图片或保留相册元数据。
const photoCache=new Map();
let paintMode=false,paintStroke=null,paintSettings={color:'#de668c',size:38,opacity:.7,erase:false};
const foliageCanvas=document.createElement('canvas');foliageCanvas.width=554;foliageCanvas.height=800;
const paintCanvas=document.createElement('canvas');paintCanvas.width=554;paintCanvas.height=800;
let foliageKey='';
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
  stage.insertAdjacentHTML('beforeend','<div id="paintBar" hidden><span>只为树叶添一点颜色</span><button id="paintUndo" data-icon="undo" aria-label="撤销涂色"></button><button id="paintOptions">画笔设置</button><button id="paintDone">完成涂色</button></div>');
  byId('paintUndo').onclick=undo;byId('paintDone').onclick=endPainting;byId('paintOptions').onclick=()=>{endPainting();activeCategory='paint';setDrawer(true);};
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
    choices.innerHTML=`<div class="studio-controls"><p class="photo-intro">把一张照片，变成树上的小纪念。</p><label class="file-button">＋ 从相册选择图片<input id="photoFile" type="file" accept="image/jpeg,image/png,image/webp"></label><label class="frame-label">相框样式<select id="photoFrame"><option value="circle">圆形金边</option><option value="heart">爱心相框</option><option value="polaroid">拍立得</option><option value="star">星星相框</option><option value="original">原图比例</option></select></label><p id="photoStatus" class="studio-note" role="status">支持 JPG、PNG、WebP，单张不超过 10MB，每棵树最多 10 张。图片会自动缩小后保存。</p><p class="studio-note">照片支持旋转和留言。分享时会将缩略图放进链接，照片越多，链接越长。</p></div>`;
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

// v3 将作品参数和缩略图分段编码，避免对图片进行两次 Base64 编码。
const maxFragment=65536, maxSceneBytes=240000;
function url64(raw){return raw.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function fromUrl64(encoded){
  if(!/^[a-z\d_-]+$/i.test(encoded))throw new Error('链接不完整');
  return atob(encoded.replace(/-/g,'+').replace(/_/g,'/'));
}
function asBytes(encoded){return Uint8Array.from(fromUrl64(encoded),c=>c.charCodeAt(0));}
function encodeBytes(bytes){
  let raw='';
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return url64(btoa(raw));
}
function packScene({scene,recipient,wish,sender},photos){
  const ornaments=scene.ornaments.map(item=>{
    const {category,type,x,y,scale,rotation,memo,image,frame}=item;
    const code=category==='photo'?'p':category==='base'?'b':'o';
    const values=[code,type,Math.round(x*10),Math.round(y*10),Math.round(scale*100),Math.round(rotation*1e6),memo];
    if(code==='p'){
      if(!photos.includes(image))photos.push(image);
      values.push(photos.indexOf(image),frame);
    }
    return values;
  });
  const strokes=scene.strokes.map(s=>[s.color,s.size,s.opacity,s.erase,s.points]);
  const settings=[scene.tree,scene.background,scene.lights,scene.top,scene.lightOn,scene.snow,scene.tint,scene.snowSize,scene.snowDensity,scene.snowSpeed];
  return new TextEncoder().encode(JSON.stringify([settings,recipient,wish,sender,ornaments,strokes]));
}
function unpackScene(values,photos){
  const [settings,recipient,wish,sender,items,brushes]=values;
  const [tree,background,lights,top,lightOn,snow,tint,snowSize,snowDensity,snowSpeed]=settings;
  if(!Array.isArray(items)||items.length>300||!Array.isArray(brushes)||brushes.length>250)throw new Error('作品内容过多');
  const ornaments=items.map(([code,type,x,y,scale,angle,memo,photo,frame])=>{
    const category={p:'photo',o:'ornament',b:'base'}[code];
    const item={category,type,x:x/10,y:y/10,scale:scale/100,rotation:angle/1e6,memo};
    if(code==='p'){
      if(!Number.isInteger(photo)||!photos[photo])throw new Error('照片不完整');
      item.image=photos[photo];item.frame=frame;
    }
    return item;
  });
  const strokes=brushes.map(([color,size,opacity,erase,points])=>({color,size,opacity,erase,points}));
  return validateGift({recipient,wish,sender,scene:{tree,background,lights,top,lightOn,snow,tint,snowSize,snowDensity,snowSpeed,ornaments,strokes}});
}
async function compressScene(bytes){
  if(bytes.length>maxSceneBytes)throw new Error('内容过多，请减少部分涂色或挂件再试。');
  if(typeof CompressionStream==='function'&&typeof DecompressionStream==='function'){
    const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    const compressed=new Uint8Array(await new Response(stream).arrayBuffer());
    if(compressed.length<bytes.length)return 'z'+encodeBytes(compressed);
  }
  return 'u'+encodeBytes(bytes);
}
async function restoreScene(part){
  const bytes=asBytes(part.slice(1));
  if(part[0]==='u')return bytes;
  if(part[0]!=='z')throw new Error('未知的链接格式');
  if(typeof DecompressionStream!=='function'){
    const error=new Error('当前浏览器无法解压这份贺卡，请复制完整链接到新版系统浏览器中打开。');
    error.name='UnsupportedFormat';throw error;
  }
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const result=new Uint8Array(maxSceneBytes);let used=0;
  while(true){
    const {done,value}=await reader.read();if(done)break;
    if(used+value.length>maxSceneBytes){await reader.cancel();throw new Error('内容过多');}
    result.set(value,used);used+=value.length;
  }
  return result.subarray(0,used);
}
async function thumbnail(source,budget){
  const image=photoImage(source);if(!image.complete||!image.naturalWidth)await image.decode();
  const canvas=document.createElement('canvas');let best;
  for(const [edge,quality] of [[112,.74],[88,.62],[72,.52],[56,.46],[44,.42],[36,.38]]){
    const ratio=Math.min(1,edge/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
    const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,canvas.width,canvas.height);
    let data=canvas.toDataURL('image/webp',quality);
    if(!data.startsWith('data:image/webp;'))data=canvas.toDataURL('image/jpeg',quality);
    const encoded=(data.startsWith('data:image/webp;')?'w':'j')+url64(data.split(',')[1]);
    if(!best||encoded.length<best.length)best=encoded;
    if(best.length<=budget)break;
  }
  return best;
}
function restoreThumbnail(part){
  const type={w:'webp',j:'jpeg'}[part[0]];
  if(!type||part.length>12000)throw new Error('照片内容不完整');
  const raw=fromUrl64(part.slice(1));
  if(type==='webp'?(raw.slice(0,4)!=='RIFF'||raw.slice(8,12)!=='WEBP'):!raw.startsWith('\xff\xd8\xff'))throw new Error('照片格式不正确');
  return `data:image/${type};base64,${btoa(raw)}`;
}
// 检查复制过程中是否漏掉一段，尤其是链接末尾的照片。
function checksum(text){
  let sum=2166136261;
  for(let i=0;i<text.length;i++)sum=Math.imul(sum^text.charCodeAt(i),16777619);
  return (sum>>>0).toString(36);
}
async function publishGift(){
  const photos=[],settings=await compressScene(packScene(snapshotGift(),photos));
  const base=pageBase()+'#tree=';
  const parts=['v3',settings];
  const budget=Math.max(640,Math.floor((1780-base.length-settings.length)/Math.max(1,photos.length)));
  for(const source of photos)parts.push(await thumbnail(source,budget));
  const payload=parts.join('.');
  const fragment=payload+'.'+checksum(payload);
  if(fragment.length>maxFragment)throw new Error('链接内容太多，请减少部分涂色或照片后重新分享。');
  return base+fragment;
}
async function loadGift(){
  const data=location.hash.slice(6);
  const decode=bytes=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(data.startsWith('v3.')){
    if(data.length>maxFragment)throw new Error('链接过长');
    const end=data.lastIndexOf('.'),payload=data.slice(0,end);
    if(checksum(payload)!==data.slice(end+1))throw new Error('请复制完整链接');
    const [,settings,...images]=payload.split('.');
    if(images.length>10)throw new Error('照片过多');
    return unpackScene(decode(await restoreScene(settings)),images.map(restoreThumbnail));
  }
  if(data.startsWith('v2.')){
    if(data.length>56003)throw new Error('链接过长');
    return validateGift(decode(asBytes(data.slice(3))));
  }
  return readShare(data);
}
