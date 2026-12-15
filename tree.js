'use strict';
const firColors={
  green:['#062e32','#0a4641','#19614b','#307955','#539366','#90b67c'],
  frost:['#36607c','#6593aa','#94bacb','#b9d5d9','#d8e6de','#f7fff3'],
  pink:['#853654','#b75675','#d98196','#ec9ca5','#ffbbbc','#ffe3ce'],
  blue:['#102a50','#214674','#34659c','#4785ac','#78b5cb','#aed9db'],
  gold:['#734126','#996239','#c38a4e','#dda866','#ecc385','#ffedbb']
};
const widths={green:1,frost:1.06,pink:.96,blue:.94,gold:1.03};
const wireColors={warm:['#ffce65','#fff0a1','#ffb34d'],rainbow:['#ff5b63','#59ffc6','#ffdc5e','#70b5ff','#ff95cf'],ice:['#afeeff','#7faeff','#eeffff'],breathe:['#ffde86','#ffb387'],twinkle:['#fbd184','#fff8be']};
function seeded(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function backdrop(ctx,kind,half) {
  const rand=seeded(202612);
  if(kind==='fire'){
    ctx.fillStyle=gradient(ctx,0,0,0,800,'#472731','#874339','#492433');ctx.fillRect(-half,0,2*half,800);
    for(let x=0;x<half+90;x+=85){
      for(const side of [-1,1]){ctx.fillStyle='#30162a42';ctx.fillRect(x*side,0,4,800);ctx.fillStyle='#ffdfaf18';ctx.fillRect(x*side+4,0,2,800);}
    }
    for(const side of [-1,1]){
      position(ctx,side*Math.max(245,half*.77),450);
      draw(ctx,'M-131-36V204H131V-36Z','#ae6649','#713738',5);
      for(let i=0;i<8;i++)for(let j=-2;j<3;j++){
        ctx.fillStyle=i%3?'#e686562e':'#7430264d';ctx.fillRect(-22+j*50+i%2*6,i*28-24,46,25);
      }
      draw(ctx,'M-100 199V93A100 100 0 0 1 100 93V199Z','#311b28','#773736',8);
      draw(ctx,'M-153-37H153V-13H-153Z','#693639','#371c29',4);
      glow(ctx,0,131,165,'#ff954cce');
      for(let i=0;i<7;i++){
        position(ctx,-58+i*19,173,.43+rand()*.68);
        draw(ctx,'M-18 0Q-39-26 0-98Q-6-61 17-45Q35-10 0 0',gradient(ctx,0,-83,0,0,'#ff7737','#ffe474'));ctx.restore();
      }
      draw(ctx,'M-70 157L76 188M-70 188L76 157',null,'#753d32',16);
      for(let i=-1;i<=1;i++)ornament(ctx,'sock',70*i,0,1.08,.13*i);
      ctx.restore();
    }
    ctx.fillStyle=gradient(ctx,0,650,0,800,'#86513c','#39242c');ctx.fillRect(-half,650,half*2,150);
    circle(ctx,0,703,340,'#ac3c38',51);circle(ctx,0,703,319,'#d08653',45);circle(ctx,0,703,307,'#943537',41);
  }else{
    const palette={
      village:['#0c1b37','#234370','#6485a3','#294a68','#163550','#cbd9eb','#829ec2'],
      aurora:['#081632','#17335a','#3c8b92','#244c64','#15394e','#a5d8e2','#5c94ab'],
      rose:['#73577b','#c8899a','#ffc9ac','#ad7689','#704b72','#ffe8e3','#daa3ad']
    }[kind];
    ctx.fillStyle=gradient(ctx,0,0,0,630,...palette.slice(0,3));ctx.fillRect(-half,0,half*2,800);
    if(kind==='aurora'){
      for(let x=-half;x<=half;x+=4){
        const y=265+85*Math.sin(x/161)+42*Math.sin(x/86);
        const length=225+rand()*85;
        const veil=gradient(ctx,x,y-length,x,y,'#45cab100','#29ccba27','#65e7bc74','#85efce00');
        draw(ctx,`M${x} ${y}l65 -${length}`,null,veil,5);
      }
    }
    const moonX=Math.min(half-72,Math.max(213,half*.65));
    glow(ctx,moonX,139,125,'#ffe6b344');circle(ctx,moonX,139,36,'#fff3ce');
    circle(ctx,moonX-9,129,7,'#ffe4af55');circle(ctx,moonX+13,150,12,'#ffd79740');
    for(let i=0;i<half*.58;i++){
      const x=(2*rand()-1)*half,y=rand()*515;
      if(i%17===0){position(ctx,x,y,rand()*.6+.5);draw(ctx,starShape(6,.21,4),'#fffce3df');ctx.restore();}
      else circle(ctx,x,y,.45+rand()*1.6,'#e2f3ff9e');
    }
    for(let i=0;i<3;i++){
      const hills=new Path2D();hills.moveTo(-half,800);
      for(let x=-half;x<half+40;x+=40)hills.lineTo(x,453+57*i+52*Math.sin(x/116+i*1.65)+rand()*28);
      hills.lineTo(half+40,800);ctx.globalAlpha=.44+i*.21;draw(ctx,hills,palette[i===0?3:4]);
    }
    ctx.globalAlpha=1;
    function pine(x,y,s,color){
      position(ctx,x,y,s);
      draw(ctx,'M-5 2V-28H5V2M0-162L-23-103H-16L-36-64H-25L-49-15Q0-7 49-15L25-64H36L16-103H23Z',color);
      draw(ctx,'M0-162L-23-103L-6-125L1-116L5-130L17-120Z','#dbeaf782');ctx.restore();
    }
    for(let x=-half-30;x<half+40;x+=22+rand()*19)pine(x,585+21*rand(),.44+rand()*.76,palette[3]);
    function house(x,y,s,tone){
      position(ctx,x,y,s);
      ctx.fillStyle=tone;ctx.fillRect(-47,-67,94,67);ctx.fillRect(24,-107,13,56);
      draw(ctx,'M-49-66L-2-110L49-66Z',tone);
      draw(ctx,'M-58-60L-2-114L58-60',null,'#20314b',13);
      draw(ctx,'M-58-66L-2-118L58-66',null,'#edf3ff',10);
      for(const u of [-28,0,28]){
        const v=u===0?-72:-37;
        glow(ctx,u,v,27,'#ffa23b99');ctx.fillStyle='#ffdd81';ctx.fillRect(u-7,v-10,14,20);
        draw(ctx,`M${u} ${v-10}v20M${u-7} ${v}h14`,null,'#9d5440',1.8);
      }
      ctx.fillStyle='#392941';ctx.fillRect(-9,-37,18,37);ctx.restore();
    }
    for(let side of [-1,1]){
      const cluster=side*Math.max(244,half*.7);
      if(kind!=='aurora'){
        house(cluster+side*75,609,.84,'#895257');house(cluster-side*65,618,.82,'#614659');house(cluster,635,1.12,side===1?'#925647':'#664055');
      }
      for(let i=0;i<5;i++)pine(side*(half-40+rand()*65),642+rand()*15,1.1+rand()*1.2,palette[4]);
    }
    for(let i=0;i<3;i++){
      const y=603+36*i;
      const p=new Path2D();p.moveTo(-half,800);
      for(let x=-half;x<half+17;x+=17)p.lineTo(x,y+Math.sin(x/136+3*i)*17+Math.sin(x/62+2*i)*5);
      p.lineTo(half+18,800);draw(ctx,p,gradient(ctx,0,y-16,0,y+112,palette[5],palette[6]));
    }
    for(let i=0;i<half*.45;i++)circle(ctx,(2*rand()-1)*half,635+rand()*165,rand()*2.8+.5,'#ffffff75',.8);
  }
  glow(ctx,0,400,369,'#ffe49d24');circle(ctx,0,690,222,'#27334a39',22);circle(ctx,0,682,132,'#172b453b',14);
}

// All scene coordinates use a height of 800 with the tree centered at x = 0.
function drawFir(ctx,kind,tint=null,foliageOnly=false,trunkOnly=false) {
  const rand=seeded(813), colors=tint?leafPalette(tint):firColors[kind];
  position(ctx,0,0);ctx.scale(widths[kind],1);
  if(!foliageOnly){
  draw(ctx,'M-21 670L-15 565H15L20 670Z',gradient(ctx,-20,0,21,0,'#5b3024','#a36037','#603627'));
  draw(ctx,'M-51 629L-43 685Q0 694 43 685L51 629Z',gradient(ctx,-50,0,50,0,'#723522','#bf6d3f','#8c4229'));
  draw(ctx,'M-55 627H55V644H-55Z','#e1a255','#884627',2);
  for(let i=-3;i<=3;i++)draw(ctx,`M${i*13} 646l${-i*1.4} 39`,null,'#52282068',2);
  }
  if(trunkOnly){ctx.restore();return;}
  const tiers=[[586,234],[508,206],[438,183],[370,151],[307,125],[249,94],[194,68],[148,42]];
  for(const [y,spread] of tiers){
    const rise=spread*.32+54;
    const tip=y-rise;
    const canopy=new Path2D();canopy.moveTo(0,tip);
    canopy.quadraticCurveTo(spread*.7,y-8,spread,y);
    canopy.quadraticCurveTo(0,y+spread*.44+22,-spread,y);
    canopy.quadraticCurveTo(-spread*.63,y-9,0,tip);draw(ctx,canopy,colors[0]);
    const count=Math.ceil(spread/13);
    for(let band=0;band<3;band++){
      for(let j=count;j>=0;j--) for(let side of [-1,1]){
        if(!j && side===1)continue;
        const u=(j+rand()*.5)/(count+.6), v=u*side;
        const endX=v*spread*(1-band*.12);
        const endY=y+(.95-u*u)*(.16*spread+19)-band*(rise*.21)+rand()*9;
        const startX=endX*.46, startY=tip+rise*(.39-.15*band);
        const len=Math.hypot(endX-startX,endY-startY);
        const angle=Math.atan2(startX-endX,endY-startY);
        position(ctx,startX,startY,1,angle);
        const k=13+rand()*9;
        const leaf=new Path2D();leaf.moveTo(0,0);
        leaf.quadraticCurveTo(-k*1.5,len*.65,0,len+6);leaf.quadraticCurveTo(k*1.4,len*.69,0,0);
        const tone=Math.min(4,band+1+Math.floor(rand()*1.7));
        draw(ctx,leaf,gradient(ctx,0,0,0,len,colors[0],colors[tone-1],colors[tone]));
        for(let n=0;n<13;n++){
          const t=.24+n*.056;
          for(let d of [-1,1]){
            const w=d*(k*.56+rand()*6)*(1.55-t), h=len*t, l=(len-h)*.32+3;
            const tint=Math.max(0,Math.min(5,tone+Math.floor(rand()*3)-1));
            const sprig=new Path2D();sprig.moveTo(0,h-4);sprig.quadraticCurveTo(w,h+l*.3,w,h+l);sprig.quadraticCurveTo(w*.35,h+l*.79,0,h+4);
            draw(ctx,sprig,colors[tint]);
          }
        }
        if(rand()<.48 || kind==='frost'){
          ctx.globalAlpha=kind==='frost'?.67:.32;
          const dust=new Path2D();dust.moveTo(-k*.59,len*.67);dust.quadraticCurveTo(-k*.39,len*.92,0,len+5);dust.quadraticCurveTo(-k*.71,len*.94,-k*.59,len*.67);
          draw(ctx,dust,'#e9f6f5');ctx.globalAlpha=1;
        }
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
function lightTrail(ctx,mode,enabled,time,scaleX=1,mini=false) {
  if(mode==='none')return;
  const colors=wireColors[mode];
  const paths=mini?[[0,32,5]]:[[165,43,23],[226,78,43],[290,108,50],[366,142,57],[446,172,56],[525,206,66]];
  let index=0;
  for(const [height,w,dip] of paths){
    const wire=new Path2D(), bulbs=[];
    const count=mini?5:Math.round(w/10)+1;
    for(let i=0;i<=count;i++){
      const u=2*i/count-1;
      const x=u*w*scaleX, y=height+(1-u*u)*dip+u*(mini?4:13*(height%3-1));
      wire.lineTo(x,y);bulbs.push([x,y]);
    }
    draw(ctx,wire,null,'#a37535',mini?1.3:2.5);
    for(const [x,y] of bulbs){
      const color=colors[index%colors.length];
      const light=mode==='breathe'?.64+Math.sin(time*2)*.34:mode==='twinkle'?.64+Math.sin(time*3+index*5)*.36:.9+.1*Math.sin(time*1.8+index*7);
      ctx.save();ctx.globalAlpha=enabled?light:.38;
      if(enabled){glow(ctx,x,y,mini?10:17,color+'bf');glow(ctx,x,y,mini?6:10,color);}
      circle(ctx,x,y,mini?3:4.2,color);if(enabled)circle(ctx,x-.4,y-.6,mini?1.3:2.25,'#fffbdc');
      ctx.restore();index++;
    }
  }
}
function snowflakes(ctx,half,time,size=1,density=1,speed=1) {
  const rand=seeded(32);
  for(let i=0;i<Math.round(110*density);i++){
    const x=(rand()*2-1)*half+Math.sin(time*.51+i)*12;
    const y=(rand()*830+time*speed*(12+rand()*31))%830-15;
    ctx.globalAlpha=.3+rand()*.57;circle(ctx,x,y,(rand()*2.5+.7)*size,'#fff');
  }
  ctx.globalAlpha=1;
}
function paintThumbnail(canvas,category,type){
  const ctx=canvas.getContext('2d');
  const wide=category==='background';canvas.width=wide?320:180;canvas.height=180;
  ctx.translate(canvas.width/2,90);ctx.scale(2.35,2.35);
  if(type==='none')ornament(ctx,type);
  else if(category==='tree'){
    ctx.scale(.11,.11);ctx.translate(0,-392);drawFir(ctx,type);
  }else if(category==='lights')lightTrail(ctx,type,true,1,1,true);
  else if(wide){ctx.scale(.096,.096);ctx.translate(0,-400);backdrop(ctx,type,720);}
  else ornament(ctx,type);
}
